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
      },
      onSelectTemplate(templateId) {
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
        ui.sync();
      },
      onClearMix() {
        state.mixEntries = [];
        if (state.colorSource === 'mix') {
          state.colorSource = 'pigment';
        }
        recomputeActiveColor();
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
        if (ok) syncRuntime();
        return ok;
      },
      onRedo() {
        const ok = sim.redo();
        if (ok) syncRuntime();
        return ok;
      },
      onDryInstantly() {
        sim.dryInstantly(true);
        syncRuntime();
      },
      onPeelMask() {
        sim.peelMask(true);
        syncRuntime();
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
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        sim.redo();
        syncRuntime();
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

    // Reveal studio once shaders, paper texture, and title animation are ready
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const minRevealMs = reducedMotion ? 120 : 1200;
    const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    Promise.all([
      fontsReady,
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
