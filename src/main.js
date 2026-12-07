/**
 * Aquarelle — Application Entry & Main Studio Loop
 *
 * Orchestrates simulation initialization (WebGL2 with Canvas 2D fallback),
 * pointer/stylus/touch/pinch-zoom input, keyboard shortcuts, and 60fps loop.
 */
(function (global) {
  'use strict';

  const Aquarelle = (global.Aquarelle = global.Aquarelle || {});

  function initStudio() {
    const Pigments = Aquarelle.Pigments;
    const Brushes = Aquarelle.Brushes;

    const canvas = document.getElementById('paintCanvas');
    const stage = document.getElementById('canvasStage');
    const paperTransform = document.getElementById('paperTransform');
    const brushCursor = document.getElementById('brushCursor');
    const loadingScreen = document.getElementById('loadingScreen');
    const loaderStatus = document.getElementById('loaderStatus');

    const Paper = Aquarelle.Paper;
    const defaultPage = Paper.PAGE_SIZE_BY_ID['landscape'];

    // Scale internal simulation buffer & undo memory cleanly for low-end devices
    const mem = navigator.deviceMemory || 4;
    const cores = navigator.hardwareConcurrency || 4;
    const isLowEnd = mem <= 3 || cores <= 4;
    const simResScale = isLowEnd ? 0.72 : 1.0;
    const simOpts = {
      maxUndo: isLowEnd ? 7 : 12,
      simScale: isLowEnd ? 0.36 : 0.5,
    };

    function scaledDims(sz) {
      return {
        width: Math.round(sz.width * simResScale),
        height: Math.round(sz.height * simResScale),
      };
    }

    const initDims = scaledDims(defaultPage);
    let sim;
    let isWebGL = false;
    try {
      sim = new Aquarelle.WebGLSimulation(canvas, initDims.width, initDims.height, simOpts);
      isWebGL = true;
    } catch (err) {
      console.warn('WebGL2 simulation unavailable, falling back to Canvas 2D:', err);
      sim = new Aquarelle.Canvas2DSimulation(canvas, initDims.width, initDims.height, simOpts);
      isWebGL = false;
    }

    // Studio state
    const state = {
      toolId: 'round',
      paperPreset: 'cold-press',
      pageSizeId: defaultPage.id,
      templateId: 'blank',
      currentDrawingId: null,
      size: 32,
      water: 0.55,
      load: 0.68,
      flow: 0.62,
      pressureSensitivity: 0.75,
      maskErase: false,

      colorSource: 'pigment', // 'pigment' | 'mix' | 'custom'
      activePigmentId: 'ultramarine',
      mixEntries: [], // [{ pigment, weight }]
      mixWater: 0.25,
      customColor: Pigments.hexToKm('#5e7f6e'),
      activeColor: Pigments.BY_ID['ultramarine'],

      zoom: 1,
      panX: 0,
      panY: 0,
      spacePanning: false,
    };

    function recomputeActiveColor() {
      if (state.colorSource === 'mix' && state.mixEntries.length > 0) {
        const mixed = Pigments.mixPigments(state.mixEntries, state.mixWater);
        const names = state.mixEntries.map((e) => e.pigment.name.split(' ')[0]);
        state.activeColor = {
          id: 'mix-well',
          name: names.length > 2 ? `${names[0]} + ${names.length - 1} more` : names.join(' + '),
          code: `${Math.round(state.mixWater * 100)}% water`,
          K: mixed.K,
          S: mixed.S,
          granulation: mixed.granulation,
          staining: mixed.staining,
        };
      } else if (state.colorSource === 'custom') {
        state.activeColor = state.customColor;
      } else {
        state.colorSource = 'pigment';
        state.activeColor = Pigments.BY_ID[state.activePigmentId] || Pigments.LIST[0];
      }
    }

    function applyTransform() {
      paperTransform.style.transform = `translate3d(${state.panX}px, ${state.panY}px, 0) scale(${state.zoom})`;
      stage.classList.toggle('is-panning', state.toolId === 'pan' || state.spacePanning);
    }

    function fitCanvasToStage() {
      const cs = getComputedStyle(stage);
      const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
      const margin = window.innerWidth <= 680 ? 8 : 28;
      const availW = Math.max(120, stage.clientWidth - padX - margin);
      const availH = Math.max(120, stage.clientHeight - padY - margin);
      const scale = Math.min(availW / sim.width, availH / sim.height);
      canvas.style.width = `${Math.floor(sim.width * scale)}px`;
      canvas.style.height = `${Math.floor(sim.height * scale)}px`;
    }

    let saveTimer = null;
    const Storage = Aquarelle.Storage;

    async function persistCurrentDrawing(force = false) {
      if (!Storage) return null;
      if (!force && !sim.hasPaint) return null;
      const tpl = Aquarelle.Templates && Aquarelle.Templates.BY_ID[state.templateId];
      const baseName = tpl ? tpl.name : 'Watercolor Sheet';
      if (!state.currentDrawingId) {
        state.currentDrawingId = `drw-${Date.now().toString(36)}`;
      }
      const entry = await Storage.saveDrawing(sim, {
        id: state.currentDrawingId,
        name: baseName,
        templateId: state.templateId,
        paperPreset: state.paperPreset,
        pageSizeId: state.pageSizeId,
      });
      ui.renderSavedGallery(Storage.readGalleryIndex());
      return entry;
    }

    function scheduleAutoSave() {
      if (!Storage || !sim.hasPaint) return;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        persistCurrentDrawing(false);
      }, 900);
    }

    async function loadSavedDrawingByEntry(entry) {
      if (!Storage || !entry) return false;
      const sz = Paper.PAGE_SIZE_BY_ID[entry.pageSizeId] || defaultPage;
      state.pageSizeId = sz.id;
      state.paperPreset = entry.paperPreset || 'cold-press';
      state.templateId = entry.templateId || 'blank';
      state.currentDrawingId = entry.id;

      const dims = scaledDims(sz);
      sim.resize(dims.width, dims.height);
      sim.setPaperPreset(state.paperPreset);
      sim.setTemplate(state.templateId);

      const payload = await Storage.loadDrawingPayload(entry.id);
      if (payload) {
        await sim.importLayerData(payload);
      }
      Storage.setActiveDrawingId(entry.id);
      state.zoom = 1;
      state.panX = 0;
      state.panY = 0;
      fitCanvasToStage();
      applyTransform();
      ui.sync();
      syncRuntime();
      return true;
    }

    const ui = Aquarelle.UI.createUI(state, {
      onSelectTool(id) {
        state.toolId = id;
        applyTransform();
        ui.sync();
      },
      onSelectPaper(presetId) {
        state.paperPreset = presetId;
        sim.setPaperPreset(presetId);
        ui.sync();
        scheduleAutoSave();
      },
      onSelectPageSize(sizeId) {
        const sz = Paper.PAGE_SIZE_BY_ID[sizeId];
        if (!sz) return;
        state.pageSizeId = sz.id;
        const dims = scaledDims(sz);
        sim.resize(dims.width, dims.height);
        state.zoom = 1;
        state.panX = 0;
        state.panY = 0;
        fitCanvasToStage();
        applyTransform();
        ui.sync();
        syncRuntime();
        scheduleAutoSave();
      },
      async onSelectTemplate(templateId) {
        // Auto-save any existing painted work before opening a new sheet
        if (sim.hasPaint) {
          clearTimeout(saveTimer);
          await persistCurrentDrawing(true);
        }
        state.currentDrawingId = null;
        if (Storage) Storage.setActiveDrawingId(null);
        state.templateId = templateId;
        sim.clearAll(false);
        sim.setTemplate(templateId);
        state.zoom = 1;
        state.panX = 0;
        state.panY = 0;
        fitCanvasToStage();
        applyTransform();
        ui.sync();
        syncRuntime();
      },
      async onSaveDrawing() {
        clearTimeout(saveTimer);
        await persistCurrentDrawing(true);
      },
      async onOpenSavedDrawing(entry) {
        if (sim.hasPaint && state.currentDrawingId !== entry.id) {
          clearTimeout(saveTimer);
          await persistCurrentDrawing(true);
        }
        await loadSavedDrawingByEntry(entry);
        ui.closeMenu();
        ui.announce(`Opened saved drawing ${entry.name}`);
      },
      async onDeleteSavedDrawing(id) {
        if (!Storage) return;
        const nextList = await Storage.deleteDrawing(id);
        if (state.currentDrawingId === id) {
          state.currentDrawingId = null;
        }
        ui.renderSavedGallery(nextList);
        ui.setResumeVisible(Boolean(state.currentDrawingId || sim.hasPaint));
      },
      onRefreshSavedGallery() {
        if (Storage) {
          ui.renderSavedGallery(Storage.readGalleryIndex());
        }
      },
      onEnterStudio() {
        requestAnimationFrame(() => {
          fitCanvasToStage();
          sim.render(true);
        });
      },
      onSelectPigment(pigId) {
        state.activePigmentId = pigId;
        state.colorSource = 'pigment';
        // If user was on a non-paint utility like pan, switch gently back to round brush
        if (state.toolId === 'pan') state.toolId = 'round';
        recomputeActiveColor();
        ui.sync();
      },
      onAddToMix(pigment) {
        const existing = state.mixEntries.find((e) => e.pigment.id === pigment.id);
        if (existing) {
          existing.weight = Math.min(12, existing.weight + 1);
        } else {
          state.mixEntries.push({ pigment, weight: 1 });
        }
        state.colorSource = 'mix';
        recomputeActiveColor();
        if (Storage) Storage.saveMixingWell(state.mixEntries, state.mixWater);
        ui.sync();
      },
      onAdjustMixDrop(index, delta) {
        const entry = state.mixEntries[index];
        if (!entry) return;
        entry.weight += delta;
        if (entry.weight <= 0) {
          state.mixEntries.splice(index, 1);
        }
        if (state.mixEntries.length === 0 && state.colorSource === 'mix') {
          state.colorSource = 'pigment';
        }
        recomputeActiveColor();
        if (Storage) Storage.saveMixingWell(state.mixEntries, state.mixWater);
        ui.sync();
      },
      onClearMix() {
        state.mixEntries = [];
        if (state.colorSource === 'mix') {
          state.colorSource = 'pigment';
        }
        recomputeActiveColor();
        if (Storage) Storage.saveMixingWell(state.mixEntries, state.mixWater);
        ui.sync();
      },
      onSelectMix() {
        state.colorSource = 'mix';
        if (state.toolId === 'pan') state.toolId = 'round';
        recomputeActiveColor();
        ui.sync();
      },
      onChangeMixWater(val) {
        state.mixWater = val;
        if (Storage) Storage.saveMixingWell(state.mixEntries, state.mixWater);
        if (state.mixEntries.length > 0) {
          state.colorSource = 'mix';
          recomputeActiveColor();
          ui.sync();
        }
      },
      onSelectCustomHex(hex) {
        state.customColor = Pigments.hexToKm(hex);
        state.colorSource = 'custom';
        if (state.toolId === 'pan') state.toolId = 'round';
        recomputeActiveColor();
        ui.sync();
      },
      onChangeSetting(key, val) {
        state[key] = val;
      },
      onUndo() {
        const ok = sim.undo();
        if (ok) {
          syncRuntime();
          scheduleAutoSave();
        }
        return ok;
      },
      onRedo() {
        const ok = sim.redo();
        if (ok) {
          syncRuntime();
          scheduleAutoSave();
        }
        return ok;
      },
      onDryInstantly() {
        sim.dryInstantly(true);
        syncRuntime();
        scheduleAutoSave();
      },
      onPeelMask() {
        sim.peelMask(true);
        syncRuntime();
        scheduleAutoSave();
      },
      onClearCanvas() {
        sim.clearAll(true);
        syncRuntime();
      },
      onZoomStep(delta) {
        const factor = delta > 0 ? 1.28 : 1 / 1.28;
        setZoom(state.zoom * factor);
      },
      onResetView() {
        state.zoom = 1;
        state.panX = 0;
        state.panY = 0;
        applyTransform();
        syncRuntime();
      },
      onExportPNG() {
        const dataUrl = sim.exportPNG();
        const a = document.createElement('a');
        const ts = new Date().toISOString().slice(0, 10);
        a.download = `aquarelle-${ts}.png`;
        a.href = dataUrl;
        document.body.appendChild(a);
        a.click();
        a.remove();
      },
    });

    function setZoom(nextZoom, anchorClientX, anchorClientY) {
      const clamped = Math.max(0.5, Math.min(6.0, nextZoom));
      if (anchorClientX !== undefined && anchorClientY !== undefined) {
        const rect = stage.getBoundingClientRect();
        const cx = anchorClientX - (rect.left + rect.width * 0.5);
        const cy = anchorClientY - (rect.top + rect.height * 0.5);
        const ratio = clamped / state.zoom;
        state.panX = cx - (cx - state.panX) * ratio;
        state.panY = cy - (cy - state.panY) * ratio;
      }
      state.zoom = clamped;
      applyTransform();
      syncRuntime();
    }

    function syncRuntime() {
      ui.updateRuntimeFlags({
        canUndo: sim.canUndo(),
        canRedo: sim.canRedo(),
        isWet: sim.wetFramesRemaining > 0,
        hasMask: sim.hasMask,
        zoom: state.zoom,
      });
    }

    recomputeActiveColor();
    ui.sync();
    syncRuntime();
    applyTransform();

    // ---------------------------------------------------------------------
    // Stroke & Pointer Input (Stylus Pressure + Touch Pinch-Zoom + Palm Rejection)
    // ---------------------------------------------------------------------
    const strokeCtrl = new Brushes.StrokeController(sim, () => ({
      toolId: state.toolId,
      size: state.size * simResScale,
      water: state.water,
      load: state.load,
      flow: state.flow,
      pressureSensitivity: state.pressureSensitivity,
      maskErase: state.maskErase,
      color: state.activeColor,
    }));

    const activePointers = new Map();
    let activeStrokePointerId = null;
    let activePenDown = false;
    let panDrag = null;
    let pinchState = null;
    let pendingTouch = null;

    const strokeSparkleColors = ['#e47ba4', '#f3a6c5', '#f0bf86', '#dc6a96'];

    function spawnStrokeSparkles(clientX, clientY) {
      if (document.documentElement.dataset.theme !== 'cute') return;
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return;
      }

      const burst = document.createElement('div');
      burst.className = 'cute-stroke-sparkles';
      burst.setAttribute('aria-hidden', 'true');
      burst.style.left = `${clientX}px`;
      burst.style.top = `${clientY}px`;

      const baseAngle = Math.random() * Math.PI * 2;
      const count = 4;
      for (let i = 0; i < count; i++) {
        const ang = baseAngle + (i * Math.PI * 2) / count + (Math.random() - 0.5) * 0.45;
        const dist = 16 + Math.random() * 14;
        const sp = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        sp.setAttribute('class', 'css-sp');
        sp.setAttribute('viewBox', '0 0 24 24');
        sp.setAttribute('fill', strokeSparkleColors[i % strokeSparkleColors.length]);
        sp.style.setProperty('--sx', `${(Math.cos(ang) * dist).toFixed(1)}px`);
        sp.style.setProperty('--sy', `${(Math.sin(ang) * dist).toFixed(1)}px`);
        sp.style.setProperty('--sr', `${Math.round((Math.random() - 0.5) * 70)}deg`);
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', 'M12 2 14.3 9.7 22 12l-7.7 2.3L12 22l-2.3-7.7L2 12l7.7-2.3Z');
        sp.appendChild(path);
        burst.appendChild(sp);
      }

      document.body.appendChild(burst);
      setTimeout(() => burst.remove(), 550);
    }

    function cancelPendingTouch() {
      if (!pendingTouch) return;
      clearTimeout(pendingTouch.timer);
      pendingTouch = null;
    }

    function commitPendingTouch() {
      if (!pendingTouch) return;
      const p = pendingTouch;
      clearTimeout(p.timer);
      pendingTouch = null;
      activeStrokePointerId = p.pointerId;
      const pt = clientToNorm(p.clientX, p.clientY);
      strokeCtrl.begin(pt.x, pt.y, p.pressure, 'touch', p.altKey);
      spawnStrokeSparkles(p.clientX, p.clientY);
      sim.render(true);
      syncRuntime();
    }

    function clientToNorm(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left) / rect.width,
        y: (clientY - rect.top) / rect.height,
      };
    }

    function updateCursor(e) {
      if (e.pointerType === 'touch' || state.toolId === 'pan' || state.spacePanning) {
        brushCursor.classList.remove('visible');
        return;
      }
      const tool = Brushes.BY_ID[state.toolId];
      if (!tool) {
        brushCursor.classList.remove('visible');
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const displayScale = rect.height / sim.height;
      const dia = Math.max(6, state.size * simResScale * tool.sizeScale * displayScale);
      brushCursor.style.width = `${dia}px`;
      brushCursor.style.height = `${dia}px`;
      brushCursor.style.left = `${e.clientX}px`;
      brushCursor.style.top = `${e.clientY}px`;
      brushCursor.classList.add('visible');
    }

    stage.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.button !== 1 && e.pointerType === 'mouse') return;

      // Reject palm touch while stylus pen is active
      if (e.pointerType === 'touch' && activePenDown) return;

      ui.closeOverlaysOnCompact();

      activePointers.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
        type: e.pointerType,
      });

      try {
        stage.setPointerCapture(e.pointerId);
      } catch (_) {}

      // Two-finger pinch-zoom & pan on touch
      if (activePointers.size >= 2) {
        cancelPendingTouch();
        if (strokeCtrl.active) {
          strokeCtrl.end();
          activeStrokePointerId = null;
        }
        const pts = Array.from(activePointers.values());
        const dx = pts[1].x - pts[0].x;
        const dy = pts[1].y - pts[0].y;
        const rect = stage.getBoundingClientRect();
        const cx0 = rect.left + rect.width * 0.5;
        const cy0 = rect.top + rect.height * 0.5;
        const midX = (pts[0].x + pts[1].x) * 0.5;
        const midY = (pts[0].y + pts[1].y) * 0.5;
        pinchState = {
          dist: Math.max(10, Math.hypot(dx, dy)),
          startZoom: state.zoom,
          cx0,
          cy0,
          localX: (midX - cx0 - state.panX) / state.zoom,
          localY: (midY - cy0 - state.panY) / state.zoom,
        };
        return;
      }

      // Pan mode (Hand tool, Spacebar, or middle mouse button)
      if (state.toolId === 'pan' || state.spacePanning || e.button === 1) {
        panDrag = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          originPanX: state.panX,
          originPanY: state.panY,
        };
        return;
      }

      // Buffer first touch briefly so 2-finger pinch gestures never leave stray dots
      if (e.pointerType === 'touch') {
        cancelPendingTouch();
        pendingTouch = {
          pointerId: e.pointerId,
          clientX: e.clientX,
          clientY: e.clientY,
          pressure: e.pressure,
          altKey: e.altKey,
          timer: setTimeout(commitPendingTouch, 65),
        };
        return;
      }

      if (e.pointerType === 'pen') activePenDown = true;
      activeStrokePointerId = e.pointerId;
      const pt = clientToNorm(e.clientX, e.clientY);
      strokeCtrl.begin(pt.x, pt.y, e.pressure, e.pointerType, e.altKey);
      spawnStrokeSparkles(e.clientX, e.clientY);
      sim.render(true);
      syncRuntime();
      updateCursor(e);
    });

    stage.addEventListener('pointermove', (e) => {
      updateCursor(e);

      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, {
          x: e.clientX,
          y: e.clientY,
          type: e.pointerType,
        });
      }

      // Handle 2-finger anchored pinch & pan
      if (pinchState && activePointers.size >= 2) {
        const pts = Array.from(activePointers.values());
        const dx = pts[1].x - pts[0].x;
        const dy = pts[1].y - pts[0].y;
        const dist = Math.max(10, Math.hypot(dx, dy));
        const midX = (pts[0].x + pts[1].x) * 0.5;
        const midY = (pts[0].y + pts[1].y) * 0.5;

        const nextZoom = Math.max(0.5, Math.min(6.0, pinchState.startZoom * (dist / pinchState.dist)));
        state.zoom = nextZoom;
        state.panX = (midX - pinchState.cx0) - pinchState.localX * nextZoom;
        state.panY = (midY - pinchState.cy0) - pinchState.localY * nextZoom;
        applyTransform();
        syncRuntime();
        return;
      }

      if (panDrag && panDrag.pointerId === e.pointerId) {
        state.panX = panDrag.originPanX + (e.clientX - panDrag.startX);
        state.panY = panDrag.originPanY + (e.clientY - panDrag.startY);
        applyTransform();
        return;
      }

      if (pendingTouch && pendingTouch.pointerId === e.pointerId) {
        if (Math.hypot(e.clientX - pendingTouch.clientX, e.clientY - pendingTouch.clientY) > 5) {
          commitPendingTouch();
        } else {
          return;
        }
      }

      if (!strokeCtrl.active || e.pointerId !== activeStrokePointerId) return;

      const events = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : null;
      const batch = events && events.length > 0 ? events : [e];
      for (const ev of batch) {
        const pt = clientToNorm(ev.clientX, ev.clientY);
        strokeCtrl.move(pt.x, pt.y, ev.pressure, e.pointerType, ev.altKey);
      }
      sim.render(true);
    });

    function handlePointerEnd(e) {
      if (pendingTouch && pendingTouch.pointerId === e.pointerId) {
        if (e.type === 'pointerup') {
          commitPendingTouch();
        } else {
          cancelPendingTouch();
        }
      }
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) {
        pinchState = null;
      }
      if (panDrag && panDrag.pointerId === e.pointerId) {
        panDrag = null;
      }
      if (e.pointerType === 'pen') {
        activePenDown = false;
      }
      if (e.pointerId === activeStrokePointerId) {
        strokeCtrl.end();
        activeStrokePointerId = null;
        syncRuntime();
        scheduleAutoSave();
      }
    }

    stage.addEventListener('pointerup', handlePointerEnd);
    stage.addEventListener('pointercancel', handlePointerEnd);
    stage.addEventListener('pointerleave', () => {
      brushCursor.classList.remove('visible');
    });

    // Mouse wheel / trackpad zoom & pan
    stage.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
          const factor = e.ctrlKey ? -e.deltaY * 0.01 : -e.deltaY * 0.0018;
          setZoom(state.zoom * (1 + factor), e.clientX, e.clientY);
        } else {
          state.panX -= e.deltaX;
          state.panY -= e.deltaY;
          applyTransform();
        }
      },
      { passive: false }
    );

    // ---------------------------------------------------------------------
    // Keyboard Shortcuts
    // ---------------------------------------------------------------------
    const shortcutMap = {};
    for (const t of Brushes.TOOLS) {
      shortcutMap[t.shortcut.toLowerCase()] = t.id;
    }
    shortcutMap['h'] = 'pan';

    const resumeBtnEl = document.getElementById('btnResumeStudio');

    window.addEventListener('keydown', (e) => {
      if (!document.body.classList.contains('in-studio')) {
        if (e.key === 'Escape' && resumeBtnEl && !resumeBtnEl.hidden) {
          ui.closeMenu();
        }
        return;
      }
      if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;

      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          sim.redo();
        } else {
          sim.undo();
        }
        syncRuntime();
        scheduleAutoSave();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        sim.redo();
        syncRuntime();
        scheduleAutoSave();
        return;
      }

      if (e.code === 'Space' && !e.repeat) {
        if (e.target.tagName !== 'BUTTON') {
          e.preventDefault();
          state.spacePanning = true;
          applyTransform();
        }
        return;
      }

      const k = e.key.toLowerCase();
      if (!mod && k in shortcutMap) {
        const targetId = shortcutMap[k];
        const targetTool = Brushes.BY_ID[targetId];
        if (targetTool && targetTool.cuteOnly && document.documentElement.dataset.theme !== 'cute') {
          return;
        }
        state.toolId = targetId;
        applyTransform();
        ui.sync();
      } else if (!mod && k === 'd') {
        sim.dryInstantly(true);
        syncRuntime();
        scheduleAutoSave();
      } else if (!mod && k === '[') {
        state.size = Math.max(2, state.size - 2);
        ui.sync();
      } else if (!mod && k === ']') {
        state.size = Math.min(120, state.size + 2);
        ui.sync();
      } else if (!mod && (k === '=' || k === '+')) {
        setZoom(state.zoom * 1.28);
      } else if (!mod && k === '-') {
        setZoom(state.zoom / 1.28);
      } else if (!mod && k === '0') {
        state.zoom = 1;
        state.panX = 0;
        state.panY = 0;
        applyTransform();
        syncRuntime();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') {
        state.spacePanning = false;
        applyTransform();
      }
    });

    // ---------------------------------------------------------------------
    // 60fps Watercolor Simulation Loop
    // ---------------------------------------------------------------------
    let lastTime = performance.now();
    let frameCount = 0;
    const stepInterval = isLowEnd ? 2 : 1;

    function tick(now) {
      frameCount++;
      if (sim.wetFramesRemaining > 0 && frameCount % stepInterval === 0) {
        const dt = Math.min(0.08, Math.max(0.004, (now - lastTime) / 1000));
        lastTime = now;
        // Gradual drying over ~5–8 seconds depending on water pool depth
        const evapRate = isWebGL ? 0.115 * dt : 0.22 * dt;
        const active = sim.step(state.flow, evapRate);
        if (active) {
          sim.render(true);
        }
        if (frameCount % 10 === 0 || sim.wetFramesRemaining === 0) {
          syncRuntime();
        }
      } else if (sim.wetFramesRemaining <= 0) {
        lastTime = now;
      }

      requestAnimationFrame(tick);
    }

    window.addEventListener('resize', fitCanvasToStage);
    fitCanvasToStage();
    sim.render(true);
    requestAnimationFrame(tick);

    // Restore mixing well and any previously saved drawings from local storage
    const restorePromise = (async () => {
      if (!Storage) return;
      const savedMix = Storage.loadMixingWell();
      if (savedMix && Array.isArray(savedMix.entries)) {
        state.mixWater = typeof savedMix.water === 'number' ? savedMix.water : 0.25;
        state.mixEntries = savedMix.entries
          .map((it) => ({ pigment: Pigments.BY_ID[it.id], weight: it.weight }))
          .filter((it) => it.pigment && it.weight > 0);
        const mixSlider = document.getElementById('sliderMixWater');
        const mixVal = document.getElementById('valMixWater');
        if (mixSlider && mixVal) {
          const pct = Math.round(state.mixWater * 100);
          mixSlider.value = String(pct);
          mixSlider.style.setProperty('--control-value', String(pct));
          mixVal.textContent = `${pct}%`;
        }
        recomputeActiveColor();
        ui.sync();
      }

      const gallery = Storage.readGalleryIndex();
      ui.renderSavedGallery(gallery);
      const activeId = Storage.getActiveDrawingId();
      const activeEntry = activeId ? gallery.find((g) => g.id === activeId) : gallery[0];
      if (activeEntry) {
        await loadSavedDrawingByEntry(activeEntry);
        ui.setResumeVisible(true);
      }
    })();

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && sim.hasPaint) {
        clearTimeout(saveTimer);
        persistCurrentDrawing(false);
      }
    });
    window.addEventListener('pagehide', () => {
      if (sim.hasPaint) {
        clearTimeout(saveTimer);
        persistCurrentDrawing(false);
      }
    });

    // Reveal studio once shaders, paper texture, saved state, and title animation are ready
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const minRevealMs = reducedMotion ? 120 : 1200;
    const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    Promise.all([
      fontsReady,
      restorePromise,
      new Promise((resolve) => setTimeout(resolve, minRevealMs)),
    ]).then(() => {
      if (loaderStatus) loaderStatus.textContent = 'Ready';
      if (loadingScreen) {
        loadingScreen.classList.add('is-ready');
        loadingScreen.setAttribute('aria-busy', 'false');
      }
      fitCanvasToStage();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initStudio);
  } else {
    initStudio();
  }
})(window);
