/**
 * Aquarelle — Canvas 2D CPU Fallback Simulation Engine
 *
 * Activated automatically when WebGL2 or required FBO capabilities are unavailable.
 * Implements the same 4-band Kubelka-Munk subtractive mixing, transparent glazing,
 * wetness map diffusion, coffee-ring darkening, granulation, paper grain,
 * masking fluid, salt, lifting, and smudge on a fast simulation grid.
 */
(function (global) {
  'use strict';

  const Aquarelle = (global.Aquarelle = global.Aquarelle || {});

  class Canvas2DSimulation {
    constructor(canvas, width, height) {
      this.canvas = canvas;
      this.width = width;
      this.height = height;
      this.canvas.width = width;
      this.canvas.height = height;

      this.ctx = canvas.getContext('2d', { willReadFrequently: false });
      if (!this.ctx) {
        throw new Error('Canvas 2D context unavailable');
      }

      // Sim at 0.5x resolution for smooth interactive frame rates on CPU
      this.simW = Math.round(width * 0.5);
      this.simH = Math.round(height * 0.5);
      const count = this.simW * this.simH;

      this.wetK = new Float32Array(count * 4);
      this.wetS = new Float32Array(count * 4);
      this.dryK = new Float32Array(count * 4);
      this.dryS = new Float32Array(count * 4);
      this.wetness = new Float32Array(count);
      this.mask = new Float32Array(count);
      this.salt = new Float32Array(count);
      this.gran = new Float32Array(count);

      // Scratch buffers for diffusion
      this._tmpWetK = new Float32Array(count * 4);
      this._tmpWetS = new Float32Array(count * 4);
      this._tmpWetness = new Float32Array(count);

      this.offscreen = document.createElement('canvas');
      this.offscreen.width = this.simW;
      this.offscreen.height = this.simH;
      this.offCtx = this.offscreen.getContext('2d');
      this.imgData = this.offCtx.createImageData(this.simW, this.simH);

      this.paperPreset = 'cold-press';
      this.templateId = 'blank';
      this.inkCanvas = null;
      this.setPaperPreset('cold-press');

      this.wetFramesRemaining = 0;
      this.hasMask = false;
      this.undoStack = [];
      this.redoStack = [];
      this.maxUndo = 10;
      this.seedCounter = 1;
    }

    setPaperPreset(presetId) {
      this.paperPreset = presetId;
      this.paperData = Aquarelle.Paper.generatePaperData(presetId, 512);
      this.paperMeta = this.paperData.preset;
      this.render();
    }

    setTemplate(templateId) {
      this.templateId = templateId || 'blank';
      if (this.templateId === 'blank' || !Aquarelle.Templates) {
        this.inkCanvas = null;
      } else {
        this.inkCanvas = Aquarelle.Templates.createInkCanvas(
          this.templateId,
          this.width,
          this.height
        );
      }
      this.render(true);
    }

    _samplePaper(x, y) {
      const size = this.paperData.size;
      const px = ((Math.round((x / this.simW) * this.width * (size / 440)) % size) + size) % size;
      const py = ((Math.round((y / this.simH) * this.height * (size / 440)) % size) + size) % size;
      return this.paperData.heights[py * size + px];
    }

    clearAll(recordUndo = true) {
      if (recordUndo) this.pushUndo();
      this.wetK.fill(0);
      this.wetS.fill(0);
      this.dryK.fill(0);
      this.dryS.fill(0);
      this.wetness.fill(0);
      this.mask.fill(0);
      this.salt.fill(0);
      this.gran.fill(0);
      this.wetFramesRemaining = 0;
      this.hasMask = false;
      this.render();
    }

    stampDab(params) {
      const sw = this.simW;
      const sh = this.simH;
      const aspect = this.width / this.height;
      const radPx = Math.max(2, params.radius * sh);
      const cx = params.x * sw;
      const cy = params.y * sh;
      const px = params.prevX * sw;
      const py = params.prevY * sh;

      const minX = Math.max(0, Math.floor(Math.min(cx, px) - radPx * 1.35));
      const maxX = Math.min(sw - 1, Math.ceil(Math.max(cx, px) + radPx * 1.35));
      const minY = Math.max(0, Math.floor(Math.min(cy, py) - radPx * 1.35));
      const maxY = Math.min(sh - 1, Math.ceil(Math.max(cy, py) + radPx * 1.35));

      const K = params.K || [0, 0, 0, 0];
      const S = params.S || [0, 0, 0, 0];
      const water = params.water ?? 0.5;
      const load = params.load ?? 0.7;
      const flow = params.flow ?? 0.6;
      const hardness = params.hardness ?? 0.55;
      const granVal = params.granulation ?? 0.35;
      const drySkip = this.paperMeta ? this.paperMeta.drySkipThreshold : 0.44;
      this.seedCounter = (this.seedCounter + 1.37) % 997;

      const segDx = cx - px;
      const segDy = cy - py;
      const segLenSq = segDx * segDx + segDy * segDy;

      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const idx = y * sw + x;
          const t =
            segLenSq > 1e-6
              ? Math.max(0, Math.min(1, ((x - px) * segDx + (y - py) * segDy) / segLenSq))
              : 0;
          const dx = x - (px + segDx * t);
          const dy = y - (py + segDy * t);
          const dist = Math.hypot(dx, dy) / radPx;
          if (dist > 1.25) continue;

          let dab = Math.max(0, Math.min(1, 1 - (dist - hardness * 0.55) / (1 - hardness * 0.55)));
          if (params.brushShape === 3) {
            const pH = this._samplePaper(x, y);
            if (pH < drySkip) dab *= 0.15;
          } else if (params.brushShape === 4) {
            const h = Math.sin(x * 12.9898 + y * 78.233 + this.seedCounter) * 43758.5453;
            if (h - Math.floor(h) < 0.72) dab = 0;
          }
          if (dab <= 0.002) continue;

          if (params.toolMode === 4) {
            if (params.maskErase) {
              this.mask[idx] = Math.max(0, this.mask[idx] - dab * 0.9);
            } else {
              this.mask[idx] = Math.max(this.mask[idx], dab > 0.25 ? 1 : dab * 3);
              this.hasMask = true;
            }
            continue;
          }

          const eff = dab * (1 - this.mask[idx]);
          if (eff <= 0.002) continue;

          const base4 = idx * 4;
          if (params.toolMode === 0) {
            const prevW = this.wetness[idx];
            const targetW = water * (0.35 + 0.65 * eff);
            this.wetness[idx] = Math.min(1, Math.max(prevW, targetW * 0.65) + eff * water * 0.38);
            const deposit = eff * load * (0.14 + 0.20 * flow);
            const blend = prevW > 0.35 ? 0.74 : 1.0;
            for (let c = 0; c < 4; c++) {
              this.wetK[base4 + c] += K[c] * deposit * blend;
              this.wetS[base4 + c] += S[c] * deposit * blend;
            }
            this.gran[idx] = granVal;
          } else if (params.toolMode === 1) {
            this.wetness[idx] = Math.min(1, this.wetness[idx] + eff * (0.28 + 0.55 * water));
            const react = eff * 0.04 * flow;
            for (let c = 0; c < 4; c++) {
              const dk = this.dryK[base4 + c] * react;
              const ds = this.dryS[base4 + c] * react;
              this.dryK[base4 + c] -= dk;
              this.dryS[base4 + c] -= ds;
              this.wetK[base4 + c] += dk;
              this.wetS[base4 + c] += ds;
            }
          } else if (params.toolMode === 2) {
            const lift = Math.min(0.85, eff * (0.25 + 0.35 * load));
            for (let c = 0; c < 4; c++) {
              this.wetK[base4 + c] *= 1 - lift;
              this.wetS[base4 + c] *= 1 - lift;
              this.dryK[base4 + c] *= 1 - lift * 0.55;
              this.dryS[base4 + c] *= 1 - lift * 0.55;
            }
            this.wetness[idx] = Math.max(this.wetness[idx] * (1 - lift * 0.5), eff * 0.14);
          } else if (params.toolMode === 3) {
            const h = Math.sin(x * 91.7 + y * 37.3 + this.seedCounter) * 19381.3;
            if (h - Math.floor(h) > 0.92 && this.wetness[idx] > 0.02) {
              this.salt[idx] = Math.min(1, this.salt[idx] + eff);
            }
          } else if (params.toolMode === 5 && segLenSq > 1e-4) {
            const sx = Math.max(0, Math.min(sw - 1, Math.round(x - segDx * 0.7)));
            const sy = Math.max(0, Math.min(sh - 1, Math.round(y - segDy * 0.7)));
            const sBase = (sy * sw + sx) * 4;
            const sm = eff * (0.35 + 0.4 * flow);
            for (let c = 0; c < 4; c++) {
              this.wetK[base4 + c] = this.wetK[base4 + c] * (1 - sm) + this.wetK[sBase + c] * sm;
              this.wetS[base4 + c] = this.wetS[base4 + c] * (1 - sm) + this.wetS[sBase + c] * sm;
            }
            this.wetness[idx] = Math.max(this.wetness[idx], eff * 0.12);
          }
        }
      }

      if (params.toolMode !== 4) {
        this.wetFramesRemaining = Math.max(this.wetFramesRemaining, 240);
      }
      // Keep aspect var referenced cleanly
      void aspect;
    }

    peelMask(recordUndo = true) {
      if (recordUndo) this.pushUndo();
      this.mask.fill(0);
      this.hasMask = false;
      this.render();
    }

    step(flowSetting = 0.6, evapRate = 0.005) {
      if (this.wetFramesRemaining <= 0) return false;
      this.wetFramesRemaining--;

      const sw = this.simW;
      const sh = this.simH;
      const flowScale = 0.35 + flowSetting * 0.85;

      this._tmpWetK.set(this.wetK);
      this._tmpWetS.set(this.wetS);
      this._tmpWetness.set(this.wetness);

      for (let y = 1; y < sh - 1; y++) {
        for (let x = 1; x < sw - 1; x++) {
          const idx = y * sw + x;
          if (this.mask[idx] > 0.85) continue;
          const w = this.wetness[idx];
          const wL = this.wetness[idx - 1] * (1 - this.mask[idx - 1]);
          const wR = this.wetness[idx + 1] * (1 - this.mask[idx + 1]);
          const wU = this.wetness[idx - sw] * (1 - this.mask[idx - sw]);
          const wD = this.wetness[idx + sw] * (1 - this.mask[idx + sw]);
          const maxN = Math.max(wL, wR, wU, wD);
          if (w <= 0.002 && maxN < 0.09) continue;

          const avgW = (wL + wR + wU + wD) * 0.25;
          let wNext = w;
          if (maxN > 0.09) {
            wNext = w + (avgW - w) * 0.14 * flowScale;
          }
          const b4 = idx * 4;

          if (wNext > 0.025) {
            const mL = wL > 0.02 ? 1 : 0;
            const mR = wR > 0.02 ? 1 : 0;
            const mU = wU > 0.02 ? 1 : 0;
            const mD = wD > 0.02 ? 1 : 0;
            const sum = mL + mR + mU + mD;
            if (sum > 0) {
              const diff = 0.18 * flowScale;
              for (let c = 0; c < 4; c++) {
                const avgK =
                  (this.wetK[(idx - 1) * 4 + c] * mL +
                    this.wetK[(idx + 1) * 4 + c] * mR +
                    this.wetK[(idx - sw) * 4 + c] * mU +
                    this.wetK[(idx + sw) * 4 + c] * mD) /
                  sum;
                const avgS =
                  (this.wetS[(idx - 1) * 4 + c] * mL +
                    this.wetS[(idx + 1) * 4 + c] * mR +
                    this.wetS[(idx - sw) * 4 + c] * mU +
                    this.wetS[(idx + sw) * 4 + c] * mD) /
                  sum;
                this._tmpWetK[b4 + c] += (avgK - this.wetK[b4 + c]) * diff;
                this._tmpWetS[b4 + c] += (avgS - this.wetS[b4 + c]) * diff;
              }
            }
          }

          if (this.salt[idx] > 0.02 && wNext > 0.02) {
            const rep = Math.min(0.25, this.salt[idx] * 0.15);
            for (let c = 0; c < 4; c++) {
              this._tmpWetK[b4 + c] *= 1 - rep;
              this._tmpWetS[b4 + c] *= 1 - rep;
            }
          }

          // Evaporation & settling
          const wEvap = Math.max(0, wNext - evapRate * (wNext < 0.2 ? 1.4 : 0.9));
          let settle = 0.004;
          if (wEvap <= 0.002) {
            settle = 1.0;
            this._tmpWetness[idx] = 0;
            this.salt[idx] = 0;
          } else {
            settle = Math.min(0.85, ((wNext - wEvap) / Math.max(0.002, wNext)) * 0.6 + 0.003);
            this._tmpWetness[idx] = wEvap;
          }

          const pH = this._samplePaper(x, y);
          const granMod = 1 + this.gran[idx] * (0.38 - 0.76 * pH);
          for (let c = 0; c < 4; c++) {
            const sk = this._tmpWetK[b4 + c] * settle;
            const ss = this._tmpWetS[b4 + c] * settle;
            this.dryK[b4 + c] += sk * granMod;
            this.dryS[b4 + c] += ss * granMod;
            this._tmpWetK[b4 + c] -= sk;
            this._tmpWetS[b4 + c] -= ss;
          }
        }
      }

      this.wetK.set(this._tmpWetK);
      this.wetS.set(this._tmpWetS);
      this.wetness.set(this._tmpWetness);
      return true;
    }

    dryInstantly(recordUndo = true) {
      if (recordUndo) this.pushUndo();
      for (let i = 0; i < this.wetness.length; i++) {
        const b4 = i * 4;
        const pH = this._samplePaper(i % this.simW, Math.floor(i / this.simW));
        const granMod = 1 + this.gran[i] * (0.38 - 0.76 * pH);
        for (let c = 0; c < 4; c++) {
          this.dryK[b4 + c] += this.wetK[b4 + c] * granMod;
          this.dryS[b4 + c] += this.wetS[b4 + c] * granMod;
          this.wetK[b4 + c] = 0;
          this.wetS[b4 + c] = 0;
        }
        this.wetness[i] = 0;
        this.salt[i] = 0;
      }
      this.wetFramesRemaining = 0;
      this.render();
    }

    render(showMask = true) {
      const sw = this.simW;
      const sh = this.simH;
      const data = this.imgData.data;
      const paperRg = Aquarelle.Pigments.PAPER_REFLECTANCE;
      const { kmReflectance, spectralToLinearRGB, linearToSrgb } = Aquarelle.Pigments;
      const K = [0, 0, 0, 0];
      const S = [0, 0, 0, 0];

      for (let y = 0; y < sh; y++) {
        for (let x = 0; x < sw; x++) {
          const idx = y * sw + x;
          const b4 = idx * 4;
          const pH = this._samplePaper(x, y);
          const light = 0.975 + 0.04 * pH;
          const rg = [
            paperRg[0] * light,
            paperRg[1] * light,
            paperRg[2] * light,
            paperRg[3] * light,
          ];

          for (let c = 0; c < 4; c++) {
            K[c] = this.dryK[b4 + c];
            S[c] = this.dryS[b4 + c];
          }
          const dryR = kmReflectance(K, S, rg);
          for (let c = 0; c < 4; c++) {
            K[c] = this.wetK[b4 + c];
            S[c] = this.wetS[b4 + c];
          }
          const R = kmReflectance(K, S, dryR);
          const lin = spectralToLinearRGB(R);
          const wetDark = this.wetness[idx] > 0.02 ? 1 - Math.min(0.14, this.wetness[idx] * 0.25) : 1;

          let r = linearToSrgb(lin[0] * wetDark);
          let g = linearToSrgb(lin[1] * wetDark);
          let b = linearToSrgb(lin[2] * wetDark);

          if (showMask && this.mask[idx] > 0.1) {
            const m = Math.min(0.55, this.mask[idx] * 0.55);
            r = r * (1 - m) + 0.88 * m;
            g = g * (1 - m) + 0.92 * m;
            b = b * (1 - m) + 0.82 * m;
          }

          data[b4] = Math.round(r * 255);
          data[b4 + 1] = Math.round(g * 255);
          data[b4 + 2] = Math.round(b * 255);
          data[b4 + 3] = 255;
        }
      }

      this.offCtx.putImageData(this.imgData, 0, 0);
      this.ctx.imageSmoothingEnabled = true;
      this.ctx.imageSmoothingQuality = 'high';
      this.ctx.drawImage(this.offscreen, 0, 0, this.width, this.height);

      if (this.inkCanvas) {
        this.ctx.save();
        this.ctx.globalCompositeOperation = 'multiply';
        this.ctx.globalAlpha = 0.9;
        this.ctx.drawImage(this.inkCanvas, 0, 0, this.width, this.height);
        this.ctx.restore();
      }
    }

    _snapshot() {
      return {
        wetK: new Float32Array(this.wetK),
        wetS: new Float32Array(this.wetS),
        dryK: new Float32Array(this.dryK),
        dryS: new Float32Array(this.dryS),
        wetness: new Float32Array(this.wetness),
        mask: new Float32Array(this.mask),
        salt: new Float32Array(this.salt),
        gran: new Float32Array(this.gran),
        wetFrames: this.wetFramesRemaining,
        hasMask: this.hasMask,
      };
    }

    _restore(snap) {
      this.wetK.set(snap.wetK);
      this.wetS.set(snap.wetS);
      this.dryK.set(snap.dryK);
      this.dryS.set(snap.dryS);
      this.wetness.set(snap.wetness);
      this.mask.set(snap.mask);
      this.salt.set(snap.salt);
      this.gran.set(snap.gran);
      this.wetFramesRemaining = snap.wetFrames;
      this.hasMask = snap.hasMask;
    }

    pushUndo() {
      this.undoStack.push(this._snapshot());
      if (this.undoStack.length > this.maxUndo) this.undoStack.shift();
      this.redoStack.length = 0;
    }

    canUndo() { return this.undoStack.length > 0; }
    canRedo() { return this.redoStack.length > 0; }

    undo() {
      if (!this.canUndo()) return false;
      this.redoStack.push(this._snapshot());
      this._restore(this.undoStack.pop());
      this.render();
      return true;
    }

    redo() {
      if (!this.canRedo()) return false;
      this.undoStack.push(this._snapshot());
      this._restore(this.redoStack.pop());
      this.render();
      return true;
    }

    exportPNG() {
      this.render(false);
      const url = this.canvas.toDataURL('image/png');
      this.render(true);
      return url;
    }

    resize(newWidth, newHeight) {
      if (newWidth === this.width && newHeight === this.height) return;
      const oldW = this.simW;
      const oldH = this.simH;
      const oldData = {
        wetK: this.wetK,
        wetS: this.wetS,
        dryK: this.dryK,
        dryS: this.dryS,
        wetness: this.wetness,
        mask: this.mask,
        salt: this.salt,
        gran: this.gran,
      };

      this.width = newWidth;
      this.height = newHeight;
      this.canvas.width = newWidth;
      this.canvas.height = newHeight;
      this.simW = Math.round(newWidth * 0.5);
      this.simH = Math.round(newHeight * 0.5);
      const count = this.simW * this.simH;

      this.wetK = new Float32Array(count * 4);
      this.wetS = new Float32Array(count * 4);
      this.dryK = new Float32Array(count * 4);
      this.dryS = new Float32Array(count * 4);
      this.wetness = new Float32Array(count);
      this.mask = new Float32Array(count);
      this.salt = new Float32Array(count);
      this.gran = new Float32Array(count);

      this._tmpWetK = new Float32Array(count * 4);
      this._tmpWetS = new Float32Array(count * 4);
      this._tmpWetness = new Float32Array(count);

      this.offscreen.width = this.simW;
      this.offscreen.height = this.simH;
      this.imgData = this.offCtx.createImageData(this.simW, this.simH);

      const copyW = Math.min(oldW, this.simW);
      const copyH = Math.min(oldH, this.simH);
      const srcX0 = Math.floor((oldW - copyW) * 0.5);
      const srcY0 = Math.floor((oldH - copyH) * 0.5);
      const dstX0 = Math.floor((this.simW - copyW) * 0.5);
      const dstY0 = Math.floor((this.simH - copyH) * 0.5);

      for (let y = 0; y < copyH; y++) {
        for (let x = 0; x < copyW; x++) {
          const si = (srcY0 + y) * oldW + (srcX0 + x);
          const di = (dstY0 + y) * this.simW + (dstX0 + x);
          this.wetness[di] = oldData.wetness[si];
          this.mask[di] = oldData.mask[si];
          this.salt[di] = oldData.salt[si];
          this.gran[di] = oldData.gran[si];
          for (let c = 0; c < 4; c++) {
            this.wetK[di * 4 + c] = oldData.wetK[si * 4 + c];
            this.wetS[di * 4 + c] = oldData.wetS[si * 4 + c];
            this.dryK[di * 4 + c] = oldData.dryK[si * 4 + c];
            this.dryS[di * 4 + c] = oldData.dryS[si * 4 + c];
          }
        }
      }

      this.undoStack.length = 0;
      this.redoStack.length = 0;
      this.setTemplate(this.templateId);
    }
  }

  Aquarelle.Canvas2DSimulation = Canvas2DSimulation;
})(window);
