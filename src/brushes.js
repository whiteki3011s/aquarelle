/**
 * Aquarelle — Brushes & Stroke Interpolation Module
 *
 * Defines all watercolor brushes and studio tools, plus smooth
 * pressure-sensitive Catmull-Rom / distance-spaced dab emission.
 */
(function (global) {
  'use strict';

  const Aquarelle = (global.Aquarelle = global.Aquarelle || {});

  const TOOLS = [
    {
      id: 'round',
      name: 'Round',
      group: 'brushes',
      shortcut: '1',
      description: 'Versatile pointed round with pressure-sensitive taper',
      toolMode: 0,
      brushShape: 0,
      sizeScale: 1.0,
      waterBias: 0.0,
      loadBias: 0.0,
      hardness: 0.58,
      spacing: 0.22,
      taperMin: 0.18,
    },
    {
      id: 'flat',
      name: 'Flat Wash',
      group: 'brushes',
      shortcut: '2',
      description: 'Wide chisel bristles for crisp edges & graded washes',
      toolMode: 0,
      brushShape: 1,
      sizeScale: 1.45,
      waterBias: 0.1,
      loadBias: 0.0,
      hardness: 0.72,
      spacing: 0.16,
      taperMin: 0.55,
    },
    {
      id: 'mop',
      name: 'Large Mop',
      group: 'brushes',
      shortcut: '3',
      description: 'Plush high-capacity wash brush for expansive soft skies',
      toolMode: 0,
      brushShape: 0,
      sizeScale: 2.35,
      waterBias: 0.28,
      loadBias: -0.05,
      hardness: 0.26,
      spacing: 0.24,
      taperMin: 0.42,
    },
    {
      id: 'fan',
      name: 'Fan',
      group: 'brushes',
      shortcut: '4',
      description: 'Spread bristle tines for foliage, grass, and texture',
      toolMode: 0,
      brushShape: 2,
      sizeScale: 1.65,
      waterBias: -0.1,
      loadBias: 0.05,
      hardness: 0.7,
      spacing: 0.22,
      taperMin: 0.65,
    },
    {
      id: 'rigger',
      name: 'Rigger',
      group: 'brushes',
      shortcut: '5',
      description: 'Ultra-fine long liner for delicate branches & rigging',
      toolMode: 0,
      brushShape: 0,
      sizeScale: 0.34,
      waterBias: -0.05,
      loadBias: 0.2,
      hardness: 0.82,
      spacing: 0.14,
      taperMin: 0.28,
    },
    {
      id: 'dry',
      name: 'Dry Brush',
      group: 'brushes',
      shortcut: '6',
      description: 'Broken skipping strokes catching on paper grain peaks',
      toolMode: 0,
      brushShape: 3,
      sizeScale: 1.25,
      waterBias: -0.55,
      loadBias: 0.15,
      hardness: 0.72,
      spacing: 0.28,
      taperMin: 0.55,
    },
    {
      id: 'splatter',
      name: 'Splatter',
      group: 'brushes',
      shortcut: '7',
      description: 'Organic droplet spray that blooms softly on wet paper',
      toolMode: 0,
      brushShape: 4,
      sizeScale: 2.1,
      waterBias: 0.15,
      loadBias: 0.1,
      hardness: 0.85,
      spacing: 0.55,
      taperMin: 0.65,
    },
    {
      id: 'water',
      name: 'Water Brush',
      group: 'water',
      shortcut: 'W',
      description: 'Clean water only — pre-wet paper, soften edges & trigger blooms',
      toolMode: 1,
      brushShape: 0,
      sizeScale: 1.4,
      waterBias: 0.32,
      loadBias: 0.0,
      hardness: 0.35,
      spacing: 0.22,
      taperMin: 0.45,
    },
    {
      id: 'lift',
      name: 'Lift / Eraser',
      group: 'special',
      shortcut: 'E',
      description: 'Damp tissue & thirsty brush — lifts pigment back toward paper',
      toolMode: 2,
      brushShape: 0,
      sizeScale: 1.1,
      waterBias: 0.0,
      loadBias: 0.0,
      hardness: 0.45,
      spacing: 0.2,
      taperMin: 0.35,
    },
    {
      id: 'salt',
      name: 'Salt',
      group: 'special',
      shortcut: 'S',
      description: 'Sprinkle crystal grains onto wet paint for starburst blooms',
      toolMode: 3,
      brushShape: 0,
      sizeScale: 1.6,
      waterBias: 0.0,
      loadBias: 0.0,
      hardness: 0.6,
      spacing: 0.35,
      taperMin: 0.7,
    },
    {
      id: 'mask',
      name: 'Masking Fluid',
      group: 'special',
      shortcut: 'M',
      description: 'Protect crisp white paper areas (Alt-drag to trim mask)',
      toolMode: 4,
      brushShape: 0,
      sizeScale: 0.85,
      waterBias: 0.0,
      loadBias: 0.0,
      hardness: 0.86,
      spacing: 0.16,
      taperMin: 0.35,
    },
    {
      id: 'smudge',
      name: 'Finger / Smudge',
      group: 'special',
      shortcut: 'F',
      description: 'Gently blend and drag wet pigment across the sheet',
      toolMode: 5,
      brushShape: 0,
      sizeScale: 1.25,
      waterBias: 0.0,
      loadBias: 0.0,
      hardness: 0.4,
      spacing: 0.18,
      taperMin: 0.45,
    },
    {
      id: 'bows',
      name: 'Ribbon Bows',
      group: 'cute',
      cuteOnly: true,
      shortcut: 'B',
      description: 'Leaves delicate painted watercolor ribbon bows along your stroke',
      toolMode: 0,
      brushShape: 5,
      sizeScale: 1.75,
      waterBias: -0.05,
      loadBias: 0.12,
      hardness: 0.8,
      spacing: 1.55,
      taperMin: 0.65,
    },
    {
      id: 'butterfly',
      name: 'Butterflies',
      group: 'cute',
      cuteOnly: true,
      shortcut: 'U',
      description: 'Stamps soft watercolor butterflies fluttering across the paper',
      toolMode: 0,
      brushShape: 6,
      sizeScale: 1.85,
      waterBias: -0.05,
      loadBias: 0.12,
      hardness: 0.8,
      spacing: 1.65,
      taperMin: 0.65,
    },
  ];

  const TOOL_BY_ID = Object.fromEntries(TOOLS.map((t) => [t.id, t]));

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  class StrokeController {
    constructor(simulation, getSettings) {
      this.sim = simulation;
      this.getSettings = getSettings;
      this.active = false;
      this.lastPt = null;
      this.lastAngle = 0;
      this.accumDist = 0;
      this.smoothPressure = 0.5;
      this.stampIndex = 0;
    }

    begin(normX, normY, pressure, pointerType, altKey) {
      this.sim.pushUndo();
      this.active = true;
      this.stampIndex = 0;
      const p = this._resolvePressure(pressure, pointerType, 0);
      this.smoothPressure = p;
      this.lastPt = { x: normX, y: normY, p };
      this.accumDist = 0;

      const settings = this.getSettings();
      const tool = TOOL_BY_ID[settings.toolId] || TOOLS[0];
      const initAngle = tool.brushShape === 5 ? 0.08 : tool.brushShape === 6 ? 0.15 : this.lastAngle;
      // Emit initial dab
      this._emitDab(
        normX,
        normY,
        normX,
        normY,
        p,
        initAngle,
        altKey,
        tool.brushShape >= 5 ? 0.92 : 0.65
      );
    }

    move(normX, normY, pressure, pointerType, altKey) {
      if (!this.active || !this.lastPt) return;
      const dx = normX - this.lastPt.x;
      const dy = normY - this.lastPt.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.0005) return;

      const angle = Math.atan2(dy, dx * (this.sim.width / this.sim.height));
      this.lastAngle = angle;

      const targetP = this._resolvePressure(pressure, pointerType, dist);
      const settings = this.getSettings();
      const tool = TOOL_BY_ID[settings.toolId] || TOOLS[0];

      const baseRadius = (settings.size / this.sim.height) * 0.5 * tool.sizeScale;
      const spacingDist = Math.max(0.0018, baseRadius * tool.spacing);

      if (tool.brushShape >= 5) {
        // Stamp brushes (bows / butterflies) wait until full spacing distance before placing next motif
        this.accumDist += dist;
        if (this.accumDist < spacingDist) {
          this.lastPt = { x: normX, y: normY, p: targetP };
          this.smoothPressure = targetP;
          return;
        }
        this.accumDist = 0;
        this.stampIndex++;
        const stampAngle =
          tool.brushShape === 5
            ? Math.sin(this.stampIndex * 1.7) * 0.24
            : angle + Math.PI * 0.5;
        this._emitDab(normX, normY, normX, normY, targetP, stampAngle, altKey, 0.92);
        this.smoothPressure = targetP;
        this.lastPt = { x: normX, y: normY, p: targetP };
        return;
      }

      const steps = Math.max(1, Math.min(48, Math.ceil(dist / spacingDist)));
      let prevX = this.lastPt.x;
      let prevY = this.lastPt.y;
      const startP = this.smoothPressure;
      // Constant per-spacing deposit keeps glaze transparency uniform at any stroke speed
      const stepDensity = Math.min(1.0, tool.spacing * 2.4);

      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const ix = this.lastPt.x + dx * t;
        const iy = this.lastPt.y + dy * t;
        const ip = startP + (targetP - startP) * t;
        this._emitDab(ix, iy, prevX, prevY, ip, angle, altKey, stepDensity);
        prevX = ix;
        prevY = iy;
      }

      this.smoothPressure = targetP;
      this.lastPt = { x: normX, y: normY, p: targetP };
    }

    end() {
      this.active = false;
      this.lastPt = null;
    }

    _resolvePressure(rawPressure, pointerType, stepDist) {
      if (pointerType === 'pen' && rawPressure > 0) {
        return clamp(rawPressure, 0.04, 1.0);
      }
      if (pointerType === 'touch' && rawPressure > 0 && rawPressure !== 0.5) {
        return clamp(rawPressure, 0.08, 1.0);
      }
      // Subtle organic velocity taper when using mouse/trackpad
      const speedNorm = clamp(stepDist * 35, 0, 1);
      return clamp(0.76 - speedNorm * 0.28, 0.32, 0.85);
    }

    _emitDab(x, y, prevX, prevY, pressure, angle, altKey, stepDensity) {
      const s = this.getSettings();
      const tool = TOOL_BY_ID[s.toolId] || TOOLS[0];
      const sens = s.pressureSensitivity;

      const sizeMult = (1 - sens) + sens * (tool.taperMin + (1 - tool.taperMin) * pressure);
      const loadMult = (1 - sens * 0.65) + sens * 0.65 * (0.25 + 0.85 * pressure);

      const radius = clamp((s.size / this.sim.height) * 0.5 * tool.sizeScale * sizeMult, 0.0018, 0.26);
      const water = clamp(s.water + tool.waterBias, 0.02, 1.0);
      const load = clamp((s.load + tool.loadBias) * loadMult * stepDensity, 0.02, 1.4);

      this.sim.stampDab({
        x,
        y,
        prevX,
        prevY,
        radius,
        angle,
        hardness: tool.hardness,
        flow: s.flow,
        water,
        load,
        granulation: s.color.granulation ?? 0.35,
        toolMode: tool.toolMode,
        brushShape: tool.brushShape,
        K: s.color.K,
        S: s.color.S,
        maskErase: altKey || s.maskErase,
      });
    }
  }

  Aquarelle.Brushes = {
    TOOLS,
    BY_ID: TOOL_BY_ID,
    StrokeController,
  };
})(window);
