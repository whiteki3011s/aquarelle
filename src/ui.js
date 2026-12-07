/**
 * Aquarelle — UI Controller Module
 *
 * Manages toolbar rendering, keyboard roving-tabindex fallback,
 * native slider progress synchronization, physical pigment tray,
 * ceramic mixing well, free color picker, and responsive inspector.
 */
(function (global) {
  'use strict';

  const Aquarelle = (global.Aquarelle = global.Aquarelle || {});

  const TOOL_ICONS = {
    round:
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M18.5 3.5a2.1 2.1 0 0 1 2 2L10 16l-3.5.5.5-3.5L18.5 3.5Z"/><path d="M6.5 16.5C4.8 16.8 3.5 18.2 3.5 20c2.2 0 4-1 4.5-2.5"/></svg>',
    flat:
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h14v5H5z"/><path d="M7 9v3.5a2 2 0 0 0 2 2h1v5.5a2 2 0 0 0 4 0V14.5h1a2 2 0 0 0 2-2V9"/></svg>',
    mop:
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c-3 3.5-5 6.3-5 9.2a5 5 0 0 0 10 0C17 9.3 15 6.5 12 3Z"/><path d="M10 17v4M14 17v4"/></svg>',
    fan:
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11c2.5-4.5 13.5-4.5 16 0l-5.5 4h-5L4 11Z"/><path d="M8 8.5 10.5 15M12 7.5V15M16 8.5 13.5 15M12 15v6"/></svg>',
    rigger:
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 4 9 15"/><path d="M9 15c-1.8.8-3.8 2.8-5 5 2.5-.6 4.4-2.2 5-5Z"/></svg>',
    dry:
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 7h12M6 12h14M4 17h9M18 7h2M16 17h4"/></svg>',
    splatter:
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><circle cx="11" cy="11" r="2.8"/><circle cx="17" cy="7" r="1.5"/><circle cx="6.5" cy="6.5" r="1.2"/><circle cx="18" cy="15.5" r="1.8"/><circle cx="6" cy="16.5" r="1.4"/><circle cx="12.5" cy="18.5" r="1.1"/></svg>',
    water:
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M12 3.5C8.5 8.2 6 11.4 6 14.8a6 6 0 0 0 12 0c0-3.4-2.5-6.6-6-11.3Z"/></svg>',
    lift:
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m7 20 11-11a2.8 2.8 0 0 0-4-4L3 16v4h4Z"/><path d="M13 20h8"/></svg>',
    salt:
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M12 4v16M4 12h16M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
    mask:
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="12" cy="12" r="3.5"/></svg>',
    smudge:
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v9a2 2 0 0 0 4 0V9a2 2 0 0 1 4 0v5a7 7 0 0 1-14 0v-3a2 2 0 0 1 4 0"/></svg>',
    bows:
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10.5 10C6.5 5 2.5 6.8 3.2 11c.5 3 4.5 2.5 7.3.6M13.5 10c4-5 8-3.2 7.3 1-.5 3-4.5 2.5-7.3.6M10.5 12l-3.5 7.5M13.5 12l3.5 7.5"/><circle cx="12" cy="11" r="1.7"/></svg>',
    butterfly:
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6.5v11.5"/><path d="M11 10.5C6.5 4.5 2.5 6.2 3.2 11c.4 2.8 4.4 2.5 7.8.6M13 10.5c4.5-6 8.5-4.3 7.8.5-.4 2.8-4.4 2.5-7.8.6"/><path d="M11 13c-4 1.6-5 5.2-1.8 6 1.8.4 2.4-1.5 1.8-4.5M13 13c4 1.6 5 5.2 1.8 6-1.8.4-2.4-1.5-1.8-4.5"/></svg>',
    pan:
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M18 11V6a1.5 1.5 0 0 0-3 0v4M15 9V4.5a1.5 1.5 0 0 0-3 0V9M12 9V5.5a1.5 1.5 0 0 0-3 0V11M9 11V8.5a1.5 1.5 0 0 0-3 0v5a6 6 0 0 0 12 0V11a1.5 1.5 0 0 0-3 0"/></svg>',
  };

  function installFocusGroupFallback(toolbarEl) {
    if ('focusGroup' in HTMLElement.prototype) return;
    const items = Array.from(toolbarEl.querySelectorAll('button'));
    if (!items.length) return;

    items.forEach((b, i) => {
      b.tabIndex = i === 0 ? 0 : -1;
    });

    toolbarEl.addEventListener('focusin', (e) => {
      const idx = items.indexOf(e.target);
      if (idx !== -1) {
        items.forEach((b, i) => {
          b.tabIndex = i === idx ? 0 : -1;
        });
      }
    });

    toolbarEl.addEventListener('keydown', (e) => {
      const idx = items.indexOf(document.activeElement);
      if (idx === -1) return;
      const vertical = toolbarEl.getAttribute('aria-orientation') === 'vertical';
      const rtl = getComputedStyle(toolbarEl).direction === 'rtl';
      const stepMap = vertical
        ? { ArrowDown: 1, ArrowUp: -1 }
        : { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 };

      let next = null;
      if (e.key in stepMap) {
        next = (idx + stepMap[e.key] + items.length) % items.length;
      } else if (e.key === 'Home') {
        next = 0;
      } else if (e.key === 'End') {
        next = items.length - 1;
      }

      if (next !== null) {
        e.preventDefault();
        items[next].focus();
      }
    });
  }

  function syncSliderVisual(slider) {
    slider.style.setProperty('--attr-min', slider.min || '0');
    slider.style.setProperty('--attr-max', slider.max || '100');
    slider.style.setProperty('--control-value', slider.value);
  }

  function createUI(state, callbacks) {
    const Pigments = Aquarelle.Pigments;
    const Brushes = Aquarelle.Brushes;

    const statusLive = document.getElementById('statusLive');
    function announce(msg) {
      if (statusLive) statusLive.textContent = msg;
    }

    // ---------------------------------------------------------------------
    // 1. Left Tool Rail
    // ---------------------------------------------------------------------
    const toolToolbar = document.getElementById('toolToolbar');
    const groups = [
      { id: 'brushes', label: 'Brushes', items: Brushes.TOOLS.filter((t) => t.group === 'brushes') },
      { id: 'water', label: 'Water', items: Brushes.TOOLS.filter((t) => t.group === 'water') },
      { id: 'special', label: 'Special tools', items: Brushes.TOOLS.filter((t) => t.group === 'special') },
      { id: 'cute', label: 'Cute stamps', cuteOnly: true, items: Brushes.TOOLS.filter((t) => t.group === 'cute') },
      {
        id: 'nav',
        label: 'Navigation',
        items: [
          {
            id: 'pan',
            name: 'Hand / Pan',
            group: 'nav',
            shortcut: 'H',
            description: 'Pan around the watercolor sheet (or hold Space while dragging)',
          },
        ],
      },
    ];

    const toolButtons = new Map();

    groups.forEach((grp, gIdx) => {
      if (gIdx > 0) {
        const sep = document.createElement('span');
        sep.setAttribute('role', 'separator');
        sep.setAttribute('aria-orientation', 'horizontal');
        sep.className = grp.cuteOnly ? 'tool-sep cute-only-sep' : 'tool-sep';
        toolToolbar.appendChild(sep);
      }

      const grpEl = document.createElement('div');
      grpEl.setAttribute('role', 'group');
      grpEl.setAttribute('aria-label', grp.label);
      grpEl.className = grp.cuteOnly ? 'tool-group cute-only-group' : 'tool-group';

      for (const tool of grp.items) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tool-btn';
        btn.dataset.toolId = tool.id;
        btn.setAttribute('aria-pressed', tool.id === state.toolId ? 'true' : 'false');
        btn.setAttribute('aria-label', `${tool.name} (${tool.shortcut})`);
        btn.title = `${tool.name} (${tool.shortcut}) — ${tool.description}`;
        btn.innerHTML = TOOL_ICONS[tool.id] || '';
        btn.addEventListener('click', () => {
          callbacks.onSelectTool(tool.id);
        });
        grpEl.appendChild(btn);
        toolButtons.set(tool.id, btn);
      }

      toolToolbar.appendChild(grpEl);
    });

    toolToolbar.setAttribute('aria-orientation', 'vertical');
    installFocusGroupFallback(toolToolbar);
    installFocusGroupFallback(document.querySelector('.topbar-actions'));

    // ---------------------------------------------------------------------
    // 2. Physical Pigment Pans & Ceramic Mixing Well
    // ---------------------------------------------------------------------
    const pansEl = document.getElementById('pigmentPans');
    const panButtons = new Map();

    for (const pig of Pigments.LIST) {
      const wash = Pigments.kmToSrgb(pig.K, pig.S, 0.42).hex;
      const mid = Pigments.kmToSrgb(pig.K, pig.S, 0.95).hex;
      const deep = Pigments.kmToSrgb(pig.K, pig.S, 1.85).hex;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = pig.cuteOnly ? 'pan-btn cute-only-pan' : 'pan-btn';
      btn.dataset.pigmentId = pig.id;
      btn.setAttribute('aria-pressed', pig.id === state.activePigmentId ? 'true' : 'false');
      btn.title = `${pig.name} (${pig.code}) · Shift+Click to drop into Mixing Well`;

      const well = document.createElement('span');
      well.className = 'pan-well';
      well.style.background = `linear-gradient(135deg, ${deep} 0%, ${mid} 55%, ${wash} 100%)`;

      const label = document.createElement('span');
      label.className = 'pan-name';
      label.textContent = pig.name;

      btn.append(well, label);
      btn.addEventListener('click', (e) => {
        if (e.shiftKey) {
          callbacks.onAddToMix(pig);
          announce(`Added drop of ${pig.name} to mixing well`);
        } else {
          callbacks.onSelectPigment(pig.id);
        }
      });

      pansEl.appendChild(btn);
      panButtons.set(pig.id, btn);
    }

    // Mixing Well controls
    const btnUseMix = document.getElementById('btnUseMix');
    const btnAddToMix = document.getElementById('btnAddToMix');
    const btnToggleMixer = document.getElementById('btnToggleMixer');
    const btnCloseMixer = document.getElementById('btnCloseMixer');
    const btnClearMix = document.getElementById('btnClearMix');
    const mixerDrawer = document.getElementById('mixerDrawer');
    const mixPuddlePreview = document.getElementById('mixPuddlePreview');
    const mixerLargePuddle = document.getElementById('mixerLargePuddle');
    const mixCountBadge = document.getElementById('mixCountBadge');
    const mixerIngredients = document.getElementById('mixerIngredients');
    const sliderMixWater = document.getElementById('sliderMixWater');
    const valMixWater = document.getElementById('valMixWater');

    const freeColorPicker = document.getElementById('freeColorPicker');
    const freePickerSwatch = document.getElementById('freePickerSwatch');
    const pickerWell = freeColorPicker.closest('.picker-well');

    // Cute Mode "Surprise me" 3-Pigment Palette Moods
    const SURPRISE_PALETTES = [
      { name: 'Sleepy Lavender Morning', pigments: ['lavender', 'blush-pink', 'baby-blue'] },
      { name: 'Strawberry Matcha Picnic', pigments: ['blush-pink', 'mint', 'butter'] },
      { name: 'Peach Blossom Tea', pigments: ['peach', 'blush-pink', 'butter'] },
      { name: 'Seafoam Cloud Drift', pigments: ['mint', 'baby-blue', 'cerulean'] },
      { name: 'Honeyed Marigold Noon', pigments: ['butter', 'yellow-ochre', 'peach'] },
      { name: 'Blueberry Milkshake Sky', pigments: ['baby-blue', 'lavender', 'ultramarine'] },
      { name: 'Cottage Herb Garden', pigments: ['sap-green', 'mint', 'yellow-ochre'] },
      { name: 'Apricot Dusk Ribbon', pigments: ['peach', 'quinacridone-rose', 'lavender'] },
      { name: 'Pressed Violet Letter', pigments: ['lavender', 'cobalt-blue', 'blush-pink'] },
      { name: 'Rainy Teacup Window', pigments: ['paynes-grey', 'baby-blue', 'lavender'] },
      { name: 'Lemon Drop Meadow', pigments: ['butter', 'lemon-yellow', 'mint'] },
      { name: 'Rosy Shell Shore', pigments: ['blush-pink', 'peach', 'baby-blue'] },
    ];

    const btnSurprisePalette = document.getElementById('btnSurprisePalette');
    const surpriseCard = document.getElementById('surpriseCard');
    const surpriseNameEl = document.getElementById('surpriseName');
    const surpriseSwatchesEl = document.getElementById('surpriseSwatches');
    const btnRerollSurprise = document.getElementById('btnRerollSurprise');
    const btnCloseSurprise = document.getElementById('btnCloseSurprise');
    let activeSurprise = null;

    function clearSurpriseHighlight() {
      for (const btn of panButtons.values()) {
        btn.classList.remove('is-suggested');
      }
    }

    function hideSurpriseCard() {
      activeSurprise = null;
      if (surpriseCard) surpriseCard.hidden = true;
      clearSurpriseHighlight();
    }

    function renderSurpriseCard() {
      if (!surpriseCard || !surpriseSwatchesEl || !activeSurprise) return;
      surpriseNameEl.textContent = activeSurprise.name;
      surpriseSwatchesEl.innerHTML = '';
      clearSurpriseHighlight();

      activeSurprise.pigments.forEach((pigId) => {
        const pig = Pigments.BY_ID[pigId];
        if (!pig) return;
        const panBtn = panButtons.get(pigId);
        if (panBtn) panBtn.classList.add('is-suggested');

        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'surprise-chip';
        chip.dataset.pigmentId = pigId;
        const isCurrent = state.colorSource === 'pigment' && state.activePigmentId === pigId;
        chip.setAttribute('aria-pressed', isCurrent ? 'true' : 'false');

        const dot = document.createElement('span');
        dot.className = 'surprise-chip-dot';
        const wash = Pigments.kmToSrgb(pig.K, pig.S, 0.48).hex;
        const deep = Pigments.kmToSrgb(pig.K, pig.S, 1.3).hex;
        dot.style.background = `radial-gradient(circle at 35% 35%, ${wash}, ${deep})`;

        const label = document.createElement('span');
        label.className = 'surprise-chip-name';
        label.textContent = pig.name;

        chip.append(dot, label);
        chip.addEventListener('click', () => {
          callbacks.onSelectPigment(pigId);
          announce(`Selected ${pig.name} from ${activeSurprise.name}`);
        });
        surpriseSwatchesEl.appendChild(chip);
      });
    }

    function pickSurprisePalette() {
      const pool = activeSurprise
        ? SURPRISE_PALETTES.filter((p) => p.name !== activeSurprise.name)
        : SURPRISE_PALETTES;
      const picked = pool[Math.floor(Math.random() * pool.length)] || SURPRISE_PALETTES[0];
      activeSurprise = picked;
      if (mixerDrawer && !mixerDrawer.hidden) {
        setMixerOpen(false);
      }
      surpriseCard.hidden = false;
      callbacks.onSelectPigment(picked.pigments[0]);
      renderSurpriseCard();
      announce(`Palette mood: ${picked.name}`);
    }

    if (btnSurprisePalette) {
      btnSurprisePalette.addEventListener('click', pickSurprisePalette);
    }
    if (btnRerollSurprise) {
      btnRerollSurprise.addEventListener('click', pickSurprisePalette);
    }
    if (btnCloseSurprise) {
      btnCloseSurprise.addEventListener('click', hideSurpriseCard);
    }

    function setMixerOpen(open) {
      if (open && surpriseCard && !surpriseCard.hidden) {
        hideSurpriseCard();
      }
      mixerDrawer.hidden = !open;
      btnToggleMixer.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    btnToggleMixer.addEventListener('click', () => {
      setMixerOpen(mixerDrawer.hidden);
    });
    btnCloseMixer.addEventListener('click', () => setMixerOpen(false));

    btnUseMix.addEventListener('click', () => {
      if (state.mixEntries.length === 0) {
        setMixerOpen(true);
        announce('Mixing well is empty — drop pigments to mix');
        return;
      }
      callbacks.onSelectMix();
    });

    btnAddToMix.addEventListener('click', () => {
      const pig = state.colorSource === 'custom'
        ? state.customColor
        : Pigments.BY_ID[state.activePigmentId] || Pigments.LIST[0];
      callbacks.onAddToMix(pig);
      setMixerOpen(true);
      announce(`Added drop of ${pig.name} to mixing well`);
    });

    btnClearMix.addEventListener('click', () => {
      callbacks.onClearMix();
      announce('Mixing well rinsed');
    });

    syncSliderVisual(sliderMixWater);
    sliderMixWater.addEventListener('input', () => {
      syncSliderVisual(sliderMixWater);
      valMixWater.textContent = `${sliderMixWater.value}%`;
      callbacks.onChangeMixWater(Number(sliderMixWater.value) / 100);
    });

    freeColorPicker.addEventListener('input', () => {
      freePickerSwatch.style.background = freeColorPicker.value;
      callbacks.onSelectCustomHex(freeColorPicker.value);
    });

    // ---------------------------------------------------------------------
    // 3. Properties Panel & Sliders
    // ---------------------------------------------------------------------
    const propsPanel = document.getElementById('propsPanel');
    const btnToggleProps = document.getElementById('btnToggleProps');
    const btnCloseProps = document.getElementById('btnCloseProps');

    function setPropsOpen(open) {
      propsPanel.classList.toggle('is-collapsed', !open);
      btnToggleProps.setAttribute('aria-pressed', open ? 'true' : 'false');
      btnToggleProps.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    // Collapse properties drawer automatically when screen width is <= 1040px
    let lastWasCompact = window.innerWidth <= 1040;
    if (lastWasCompact) {
      setPropsOpen(false);
    }
    window.addEventListener('resize', () => {
      const compact = window.innerWidth <= 1040;
      if (compact !== lastWasCompact) {
        lastWasCompact = compact;
        setPropsOpen(!compact);
      }
    });

    function closeOverlaysOnCompact() {
      if (window.innerWidth <= 1040) {
        if (!propsPanel.classList.contains('is-collapsed')) {
          setPropsOpen(false);
        }
        if (!mixerDrawer.hidden) {
          setMixerOpen(false);
        }
      }
    }

    btnToggleProps.addEventListener('click', () => {
      setPropsOpen(propsPanel.classList.contains('is-collapsed'));
    });
    btnCloseProps.addEventListener('click', () => setPropsOpen(false));

    const sliderDefs = [
      { id: 'sliderSize', out: 'valSize', key: 'size', fmt: (v) => `${v} px`, map: (v) => Number(v) },
      { id: 'sliderWater', out: 'valWater', key: 'water', fmt: (v) => `${v}%`, map: (v) => Number(v) / 100 },
      { id: 'sliderLoad', out: 'valLoad', key: 'load', fmt: (v) => `${v}%`, map: (v) => Number(v) / 100 },
      { id: 'sliderFlow', out: 'valFlow', key: 'flow', fmt: (v) => `${v}%`, map: (v) => Number(v) / 100 },
      { id: 'sliderPressure', out: 'valPressure', key: 'pressureSensitivity', fmt: (v) => `${v}%`, map: (v) => Number(v) / 100 },
    ];

    const sliderEls = {};
    for (const def of sliderDefs) {
      const el = document.getElementById(def.id);
      const out = document.getElementById(def.out);
      sliderEls[def.key] = { el, out, def };
      syncSliderVisual(el);
      el.addEventListener('input', () => {
        syncSliderVisual(el);
        out.textContent = def.fmt(el.value);
        callbacks.onChangeSetting(def.key, def.map(el.value));
      });
    }

    const chkMaskErase = document.getElementById('chkMaskErase');
    chkMaskErase.addEventListener('change', () => {
      callbacks.onChangeSetting('maskErase', chkMaskErase.checked);
    });

    // ---------------------------------------------------------------------
    // 4. Top Bar Controls
    // ---------------------------------------------------------------------
    const paperButtons = Array.from(document.querySelectorAll('[data-paper]'));
    paperButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        callbacks.onSelectPaper(btn.dataset.paper);
        announce(`Paper texture set to ${btn.textContent}`);
      });
    });

    const pageSizeSelects = Array.from(document.querySelectorAll('[data-page-size]'));
    pageSizeSelects.forEach((sel) => {
      sel.innerHTML = '';
      for (const sz of Aquarelle.Paper.PAGE_SIZES) {
        const opt = document.createElement('option');
        opt.value = sz.id;
        opt.textContent = sz.label;
        sel.appendChild(opt);
      }
      sel.value = state.pageSizeId;
      sel.addEventListener('change', () => {
        callbacks.onSelectPageSize(sel.value);
        const found = Aquarelle.Paper.PAGE_SIZE_BY_ID[sel.value];
        if (found) announce(`Page size set to ${found.label}`);
      });
    });

    const btnSheets = document.getElementById('btnSheets');
    const btnBrandHome = document.getElementById('btnBrandHome');
    const btnStartBlank = document.getElementById('btnStartBlank');
    const btnResumeStudio = document.getElementById('btnResumeStudio');
    const menuCategories = document.getElementById('menuCategories');
    const themeButtons = Array.from(document.querySelectorAll('[data-theme-choice]'));
    const templateGrid = document.getElementById('templateGrid');
    const savedSection = document.getElementById('savedSection');
    const savedGrid = document.getElementById('savedGrid');
    const templateCards = new Map();
    let activeCategory = 'all';

    const themeTransition = document.getElementById('themeTransition');
    let themeAnimTimer = null;

    function playThemeAnimation(nextMode, sourceBtn) {
      if (!themeTransition) return;
      const reduced =
        window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced) return;

      if (sourceBtn) {
        const r = sourceBtn.getBoundingClientRect();
        const tx = (((r.left + r.width * 0.5) / window.innerWidth) * 100).toFixed(1);
        const ty = (((r.top + r.height * 0.5) / window.innerHeight) * 100).toFixed(1);
        themeTransition.style.setProperty('--tx', `${tx}%`);
        themeTransition.style.setProperty('--ty', `${ty}%`);
      }

      clearTimeout(themeAnimTimer);
      themeTransition.classList.remove('is-animating', 'to-cute', 'to-normal');
      // Force reflow so rapid consecutive toggles restart animation cleanly
      void themeTransition.offsetWidth;
      themeTransition.classList.add(nextMode === 'cute' ? 'to-cute' : 'to-normal', 'is-animating');
      themeAnimTimer = setTimeout(() => {
        themeTransition.classList.remove('is-animating', 'to-cute', 'to-normal');
      }, 860);
    }

    function applyTheme(mode, animate = false, sourceBtn = null) {
      const prev = document.documentElement.dataset.theme || 'normal';
      const next = mode === 'cute' ? 'cute' : 'normal';
      if (animate && prev !== next) {
        playThemeAnimation(next, sourceBtn);
      }
      document.documentElement.dataset.theme = next;
      if (next !== 'cute') {
        if (state.toolId === 'bows' || state.toolId === 'butterfly') {
          callbacks.onSelectTool('round');
        }
        const activePig = Pigments.BY_ID[state.activePigmentId];
        if (state.colorSource === 'pigment' && activePig && activePig.cuteOnly) {
          callbacks.onSelectPigment('ultramarine');
        }
        if (typeof hideSurpriseCard === 'function') {
          hideSurpriseCard();
        }
      } else if (pansEl && prev !== 'cute') {
        pansEl.scrollLeft = 0;
      }
      themeButtons.forEach((btn) => {
        btn.setAttribute('aria-pressed', btn.dataset.themeChoice === next ? 'true' : 'false');
      });
    }

    applyTheme('normal', false);
    themeButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        applyTheme(btn.dataset.themeChoice, true, btn);
        announce(`Switched to ${btn.dataset.themeChoice === 'cute' ? 'Cute' : 'Normal'} mode`);
      });
    });

    function renderSavedGallery(entries) {
      if (!savedSection || !savedGrid) return;
      if (!entries || entries.length === 0) {
        savedSection.hidden = true;
        savedGrid.innerHTML = '';
        return;
      }
      savedSection.hidden = false;
      savedGrid.innerHTML = '';
      for (const item of entries) {
        const card = document.createElement('div');
        card.className = 'saved-card';
        card.setAttribute('role', 'listitem');

        const openBtn = document.createElement('button');
        openBtn.type = 'button';
        openBtn.className = 'saved-open-btn';

        const img = document.createElement('img');
        img.className = 'saved-thumb';
        img.alt = item.name || 'Saved drawing';
        if (
          typeof item.thumbDataUrl === 'string' &&
          /^data:image\/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(item.thumbDataUrl)
        ) {
          img.src = item.thumbDataUrl;
        }

        const meta = document.createElement('div');
        meta.className = 'template-meta';
        const name = document.createElement('span');
        name.className = 'template-name';
        name.textContent = item.name || 'Untitled';
        const sub = document.createElement('span');
        sub.className = 'template-sub';
        const dt = new Date(item.updatedAt || Date.now());
        sub.textContent = dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        meta.append(name, sub);

        openBtn.append(img, meta);
        openBtn.addEventListener('click', () => {
          callbacks.onOpenSavedDrawing(item);
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'saved-del-btn';
        delBtn.setAttribute('aria-label', `Delete ${item.name || 'saved drawing'}`);
        delBtn.title = 'Delete saved drawing';
        delBtn.textContent = '×';
        delBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          callbacks.onDeleteSavedDrawing(item.id);
        });

        card.append(openBtn, delBtn);
        savedGrid.appendChild(card);
      }
    }

    function openMenu(allowResume = true) {
      btnResumeStudio.hidden = !allowResume;
      if (callbacks.onRefreshSavedGallery) callbacks.onRefreshSavedGallery();
      document.body.classList.remove('in-studio');
      window.scrollTo({ top: 0, behavior: 'auto' });
    }

    function closeMenu() {
      document.body.classList.add('in-studio');
      if (callbacks.onEnterStudio) callbacks.onEnterStudio();
    }

    function filterTemplates(catId) {
      activeCategory = catId;
      for (const [id, card] of templateCards.entries()) {
        const tpl = Aquarelle.Templates.BY_ID[id];
        const show = catId === 'all' || tpl.id === 'blank' || tpl.category === catId;
        card.hidden = !show;
      }
      if (menuCategories) {
        Array.from(menuCategories.querySelectorAll('.cat-btn')).forEach((b) => {
          b.setAttribute('aria-pressed', b.dataset.category === catId ? 'true' : 'false');
        });
      }
    }

    if (Aquarelle.Templates && menuCategories) {
      for (const cat of Aquarelle.Templates.CATEGORIES) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'cat-btn';
        b.dataset.category = cat.id;
        b.textContent = cat.label;
        b.setAttribute('aria-pressed', cat.id === activeCategory ? 'true' : 'false');
        b.addEventListener('click', () => filterTemplates(cat.id));
        menuCategories.appendChild(b);
      }
    }

    if (Aquarelle.Templates && templateGrid) {
      for (const tpl of Aquarelle.Templates.LIST) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'template-card';
        card.setAttribute('role', 'listitem');
        card.dataset.templateId = tpl.id;
        card.setAttribute('aria-pressed', tpl.id === state.templateId ? 'true' : 'false');

        const thumbWrap = document.createElement('div');
        thumbWrap.className = 'template-thumb-wrap';

        const thumb = document.createElement('canvas');
        thumb.className = 'template-thumb';
        thumb.width = 320;
        thumb.height = 240;
        const tctx = thumb.getContext('2d');
        if (tpl.id === 'blank') {
          // Delicate paper weave lines on blank card preview
          tctx.strokeStyle = 'rgba(130, 118, 102, 0.14)';
          tctx.lineWidth = 1;
          for (let y = 26; y < 240; y += 28) {
            tctx.beginPath();
            tctx.moveTo(22, y);
            tctx.lineTo(298, y);
            tctx.stroke();
          }
        } else {
          Aquarelle.Templates.drawTemplate(tctx, tpl.id, 320, 240, '#3a342f');
        }

        const tag = document.createElement('span');
        tag.className = 'template-tag';
        tag.textContent = tpl.tag;

        thumbWrap.append(thumb, tag);

        const meta = document.createElement('div');
        meta.className = 'template-meta';
        const name = document.createElement('span');
        name.className = 'template-name';
        name.textContent = tpl.name;
        const sub = document.createElement('span');
        sub.className = 'template-sub';
        sub.textContent = tpl.subtitle;
        meta.append(name, sub);

        card.append(thumbWrap, meta);
        card.addEventListener('click', () => {
          callbacks.onSelectTemplate(tpl.id);
          closeMenu();
          announce(`Opened ${tpl.name}`);
        });
        templateGrid.appendChild(card);
        templateCards.set(tpl.id, card);
      }
    }

    btnSheets.addEventListener('click', () => openMenu(true));
    if (btnBrandHome) btnBrandHome.addEventListener('click', () => openMenu(true));
    if (btnStartBlank) {
      btnStartBlank.addEventListener('click', () => {
        callbacks.onSelectTemplate('blank');
        closeMenu();
        announce('Opened blank watercolor sheet');
      });
    }
    btnResumeStudio.addEventListener('click', () => closeMenu());

    const btnUndo = document.getElementById('btnUndo');
    const btnRedo = document.getElementById('btnRedo');
    const btnDry = document.getElementById('btnDry');
    const btnPeelMask = document.getElementById('btnPeelMask');
    const btnClear = document.getElementById('btnClear');
    const btnZoomOut = document.getElementById('btnZoomOut');
    const btnZoomReset = document.getElementById('btnZoomReset');
    const btnZoomIn = document.getElementById('btnZoomIn');
    const btnSaveDrawing = document.getElementById('btnSaveDrawing');
    const saveBtnLabel = document.getElementById('saveBtnLabel');
    const btnExport = document.getElementById('btnExport');
    const wetIndicator = document.getElementById('wetIndicator');

    if (btnSaveDrawing) {
      btnSaveDrawing.addEventListener('click', async () => {
        if (callbacks.onSaveDrawing) {
          await callbacks.onSaveDrawing();
          if (saveBtnLabel) {
            saveBtnLabel.textContent = 'Saved';
            setTimeout(() => {
              saveBtnLabel.textContent = 'Save';
            }, 1400);
          }
          announce('Drawing saved locally');
        }
      });
    }

    btnUndo.addEventListener('click', () => {
      if (btnUndo.getAttribute('aria-disabled') === 'true') return;
      if (callbacks.onUndo()) announce('Undid last stroke');
    });
    btnRedo.addEventListener('click', () => {
      if (btnRedo.getAttribute('aria-disabled') === 'true') return;
      if (callbacks.onRedo()) announce('Redid stroke');
    });
    btnDry.addEventListener('click', () => {
      callbacks.onDryInstantly();
      announce('Paper dried instantly');
    });
    btnPeelMask.addEventListener('click', () => {
      callbacks.onPeelMask();
      announce('Masking fluid peeled off');
    });
    btnClear.addEventListener('click', () => {
      callbacks.onClearCanvas();
      announce('Canvas cleared');
    });
    btnZoomOut.addEventListener('click', () => callbacks.onZoomStep(-0.18));
    btnZoomIn.addEventListener('click', () => callbacks.onZoomStep(0.18));
    btnZoomReset.addEventListener('click', () => callbacks.onResetView());
    btnExport.addEventListener('click', () => {
      callbacks.onExportPNG();
      announce('Artwork exported as PNG');
    });

    let lastToolId = state.toolId;

    function spawnCuteBrushBurst(btn) {
      if (!btn || document.documentElement.dataset.theme !== 'cute') return;
      const reduced =
        window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced) return;

      const r = btn.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return;

      const burst = document.createElement('div');
      burst.className = 'cute-brush-burst';
      burst.setAttribute('aria-hidden', 'true');
      burst.style.left = `${r.left + r.width * 0.5}px`;
      burst.style.top = `${r.top + r.height * 0.5}px`;
      burst.innerHTML =
        '<span class="cbb-ring"></span>' +
        '<svg class="cbb-sp s1" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2 14.3 9.7 22 12l-7.7 2.3L12 22l-2.3-7.7L2 12l7.7-2.3Z"/></svg>' +
        '<svg class="cbb-sp s2" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2 14.3 9.7 22 12l-7.7 2.3L12 22l-2.3-7.7L2 12l7.7-2.3Z"/></svg>' +
        '<svg class="cbb-sp s3" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2 14.3 9.7 22 12l-7.7 2.3L12 22l-2.3-7.7L2 12l7.7-2.3Z"/></svg>' +
        '<svg class="cbb-bf" viewBox="0 0 36 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M18 10v14M17 15C10 7 3 9 4 17c1 5 9 4 13 1M19 15c7-8 14-6 13 2-1 5-9 4-13 1" fill="rgba(244,182,206,0.45)"/></svg>';

      document.body.appendChild(burst);
      setTimeout(() => burst.remove(), 620);
    }

    // ---------------------------------------------------------------------
    // Sync UI Method
    // ---------------------------------------------------------------------
    function sync() {
      // Tools
      for (const [id, btn] of toolButtons.entries()) {
        btn.setAttribute('aria-pressed', id === state.toolId ? 'true' : 'false');
      }
      if (state.toolId !== lastToolId) {
        lastToolId = state.toolId;
        spawnCuteBrushBurst(toolButtons.get(state.toolId));
      }

      const activeTool =
        Brushes.BY_ID[state.toolId] ||
        { name: 'Hand / Pan', group: 'nav', description: 'Drag to pan around the sheet' };

      document.getElementById('propGroupLabel').textContent =
        activeTool.group === 'brushes'
          ? 'Brush'
          : activeTool.group === 'water'
          ? 'Water'
          : activeTool.group === 'cute'
          ? 'Cute Stamp Brush'
          : activeTool.group === 'special'
          ? 'Special Tool'
          : 'View';
      document.getElementById('propToolName').textContent = activeTool.name;
      document.getElementById('propToolDesc').textContent = activeTool.description;
      document.getElementById('maskModeRow').hidden = state.toolId !== 'mask';

      // Paper preset & page size controls
      paperButtons.forEach((btn) => {
        btn.setAttribute('aria-pressed', btn.dataset.paper === state.paperPreset ? 'true' : 'false');
      });
      pageSizeSelects.forEach((sel) => {
        if (sel.value !== state.pageSizeId) {
          sel.value = state.pageSizeId;
        }
      });
      for (const [id, card] of templateCards.entries()) {
        card.setAttribute('aria-pressed', id === state.templateId ? 'true' : 'false');
      }

      // Pigment pans & color source
      for (const [id, btn] of panButtons.entries()) {
        const active = state.colorSource === 'pigment' && id === state.activePigmentId;
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      }
      btnUseMix.setAttribute('aria-pressed', state.colorSource === 'mix' ? 'true' : 'false');
      pickerWell.classList.toggle('is-active', state.colorSource === 'custom');

      // Active color readout
      const color = state.activeColor;
      const swatchPreview = Pigments.kmToSrgb(color.K, color.S, 0.95).hex;
      const washPreview = Pigments.kmToSrgb(color.K, color.S, 0.42).hex;
      const cupTint = Pigments.kmToSrgb(color.K, color.S, 0.62);
      document.documentElement.style.setProperty(
        '--cute-pigment-rgb',
        `${cupTint.r}, ${cupTint.g}, ${cupTint.b}`
      );
      if (activeSurprise && surpriseCard && !surpriseCard.hidden) {
        Array.from(surpriseSwatchesEl.querySelectorAll('.surprise-chip')).forEach((chip) => {
          const pressed =
            state.colorSource === 'pigment' && chip.dataset.pigmentId === state.activePigmentId;
          chip.setAttribute('aria-pressed', pressed ? 'true' : 'false');
        });
      }
      const swatchEl = document.getElementById('activeSwatchPreview');
      swatchEl.style.background = `radial-gradient(circle at 35% 35%, ${washPreview}, ${swatchPreview})`;
      document.getElementById('activePigmentName').textContent = color.name;

      const granText =
        (color.granulation ?? 0.3) > 0.6
          ? 'Granulating'
          : (color.granulation ?? 0.3) < 0.2
          ? 'Transparent staining'
          : 'Balanced';
      document.getElementById('activePigmentCode').textContent = color.code
        ? `${color.code} · ${granText}`
        : granText;

      // Mixing well visuals
      mixCountBadge.textContent = String(state.mixEntries.length);
      if (state.mixEntries.length === 0) {
        mixPuddlePreview.style.background = '#f5f2eb';
        mixerLargePuddle.style.background = '#f5f2eb';
        mixerIngredients.innerHTML =
          '<p class="mixer-empty">Click <strong>+ Drop</strong> or <strong>Shift+Click</strong> pigment pans to combine colors here.</p>';
      } else {
        const mixed = Pigments.mixPigments(state.mixEntries, state.mixWater);
        const midHex = mixed.preview.hex;
        const lightHex = Pigments.kmToSrgb(mixed.K, mixed.S, 0.45).hex;
        const bg = `radial-gradient(circle at 35% 32%, ${lightHex}, ${midHex})`;
        mixPuddlePreview.style.background = bg;
        mixerLargePuddle.style.background = bg;

        mixerIngredients.innerHTML = '';
        state.mixEntries.forEach((entry, index) => {
          const row = document.createElement('div');
          row.className = 'mix-item';

          const dot = document.createElement('span');
          dot.className = 'mix-item-dot';
          dot.style.background = Pigments.kmToSrgb(entry.pigment.K, entry.pigment.S, 0.95).hex;

          const name = document.createElement('span');
          name.textContent = entry.pigment.name;

          const ctrls = document.createElement('div');
          ctrls.className = 'mix-item-controls';

          const btnMinus = document.createElement('button');
          btnMinus.type = 'button';
          btnMinus.className = 'mix-step-btn';
          btnMinus.textContent = '−';
          btnMinus.setAttribute('aria-label', `Decrease ${entry.pigment.name} drops`);
          btnMinus.addEventListener('click', () => callbacks.onAdjustMixDrop(index, -1));

          const drops = document.createElement('span');
          drops.className = 'mix-drops';
          drops.textContent = `${entry.weight}×`;

          const btnPlus = document.createElement('button');
          btnPlus.type = 'button';
          btnPlus.className = 'mix-step-btn';
          btnPlus.textContent = '+';
          btnPlus.setAttribute('aria-label', `Increase ${entry.pigment.name} drops`);
          btnPlus.addEventListener('click', () => callbacks.onAdjustMixDrop(index, 1));

          ctrls.append(btnMinus, drops, btnPlus);
          row.append(dot, name, ctrls);
          mixerIngredients.appendChild(row);
        });
      }

      // Sync size slider if changed via keyboard shortcuts
      const sizeObj = sliderEls.size;
      if (Number(sizeObj.el.value) !== state.size) {
        sizeObj.el.value = String(state.size);
        syncSliderVisual(sizeObj.el);
        sizeObj.out.textContent = `${state.size} px`;
      }
    }

    function updateRuntimeFlags({ canUndo, canRedo, isWet, hasMask, zoom }) {
      btnUndo.setAttribute('aria-disabled', canUndo ? 'false' : 'true');
      btnRedo.setAttribute('aria-disabled', canRedo ? 'false' : 'true');
      wetIndicator.classList.toggle('is-wet', isWet);
      btnPeelMask.hidden = !hasMask;
      btnZoomReset.textContent = `${Math.round(zoom * 100)}%`;
    }

    return {
      sync,
      updateRuntimeFlags,
      announce,
      closeOverlaysOnCompact,
      openMenu,
      closeMenu,
      renderSavedGallery,
      setResumeVisible(visible) {
        if (btnResumeStudio) btnResumeStudio.hidden = !visible;
      },
    };
  }

  Aquarelle.UI = { createUI };
})(window);
