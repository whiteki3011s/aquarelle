/**
 * Aquarelle — Procedural Watercolor Paper Texture Module
 *
 * Generates seamless periodic paper textures for:
 *  - hot-press (smooth, subtle cotton fiber)
 *  - cold-press (classic medium tooth & felt dimples)
 *  - rough (deep organic valleys & pronounced deckle grain)
 *
 * Output RGBA byte buffer (width x height x 4):
 *  R: height (0 = deep valley, 255 = paper peak)
 *  G: absorbency / fiber micro-variation
 *  B: encoded normal X (128 + 127 * dh/dx)
 *  A: encoded normal Y (128 + 127 * dh/dy)
 */
(function (global) {
  'use strict';

  const Aquarelle = (global.Aquarelle = global.Aquarelle || {});

  const PAPER_PRESETS = {
    'hot-press': {
      id: 'hot-press',
      label: 'Hot-Press',
      description: 'Smooth satin finish for crisp detail & even washes',
      roughness: 0.22,
      fiberStrength: 0.18,
      cellWeight: 0.14,
      drySkipThreshold: 0.15,
    },
    'cold-press': {
      id: 'cold-press',
      label: 'Cold-Press',
      description: 'Classic medium cotton tooth with organic granulation',
      roughness: 0.58,
      fiberStrength: 0.34,
      cellWeight: 0.42,
      drySkipThreshold: 0.44,
    },
    rough: {
      id: 'rough',
      label: 'Rough',
      description: 'Deep valleys & pronounced grain for dramatic dry brush',
      roughness: 0.96,
      fiberStrength: 0.48,
      cellWeight: 0.68,
      drySkipThreshold: 0.62,
    },
  };

  const PAGE_SIZES = [
    { id: 'landscape', label: 'Landscape (4:3)', width: 1200, height: 880 },
    { id: 'portrait', label: 'Portrait (3:4)', width: 880, height: 1200 },
    { id: 'square', label: 'Square (1:1)', width: 1020, height: 1020 },
    { id: 'panorama', label: 'Panorama (16:9)', width: 1360, height: 760 },
    { id: 'postcard', label: 'Postcard (3:2)', width: 1080, height: 720 },
  ];

  const PAGE_SIZE_BY_ID = Object.fromEntries(PAGE_SIZES.map((s) => [s.id, s]));

  function hash2(ix, iy, seed) {
    let n = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
    n = (n ^ (n >>> 13)) * 1274126177;
    n = n ^ (n >>> 16);
    return (n >>> 0) / 4294967295;
  }

  function smoothstep(t) {
    return t * t * (3 - 2 * t);
  }

  function periodicNoise(x, y, period, seed) {
    const px = ((x % period) + period) % period;
    const py = ((y % period) + period) % period;
    const x0 = Math.floor(px);
    const y0 = Math.floor(py);
    const fx = smoothstep(px - x0);
    const fy = smoothstep(py - y0);
    const x1 = (x0 + 1) % period;
    const y1 = (y0 + 1) % period;

    const v00 = hash2(x0, y0, seed);
    const v10 = hash2(x1, y0, seed);
    const v01 = hash2(x0, y1, seed);
    const v11 = hash2(x1, y1, seed);

    const a = v00 + (v10 - v00) * fx;
    const b = v01 + (v11 - v01) * fx;
    return a + (b - a) * fy;
  }

  function periodicRidge(x, y, period, seed) {
    const n = periodicNoise(x, y, period, seed);
    return 1.0 - Math.abs(n * 2.0 - 1.0);
  }

  /**
   * Generate a tileable paper texture buffer of size x size.
   * Caches generated presets so switching back is instantaneous.
   */
  const cache = new Map();

  function generatePaperData(presetId = 'cold-press', size = 512) {
    const key = `${presetId}:${size}`;
    if (cache.has(key)) return cache.get(key);

    const preset = PAPER_PRESETS[presetId] || PAPER_PRESETS['cold-press'];
    const heights = new Float32Array(size * size);
    const absorb = new Float32Array(size * size);

    const inv = 1 / size;
    for (let y = 0; y < size; y++) {
      const v = y * inv;
      for (let x = 0; x < size; x++) {
        const u = x * inv;

        // Multi-scale cotton felt tooth
        const n1 = periodicNoise(u * 16, v * 16, 16, 11);
        const n2 = periodicNoise(u * 32, v * 32, 32, 23);
        const n3 = periodicNoise(u * 64, v * 64, 64, 47);
        const n4 = periodicNoise(u * 128, v * 128, 128, 89);

        // Organic dimples / valleys (ridge-inverted)
        const cell1 = periodicRidge(u * 24, v * 24, 24, 131);
        const cell2 = periodicRidge(u * 48, v * 48, 48, 179);
        const cells = cell1 * 0.6 + cell2 * 0.4;

        // Cross-woven micro cotton fibers
        const fibH = periodicNoise(u * 20, v * 96, 96, 211);
        const fibV = periodicNoise(u * 96, v * 20, 96, 251);
        const fiber = fibH * 0.5 + fibV * 0.5;

        const baseFbm = n1 * 0.42 + n2 * 0.28 + n3 * 0.18 + n4 * 0.12;
        const raw =
          baseFbm * (1.0 - preset.cellWeight * 0.45) +
          cells * preset.cellWeight * 0.45 +
          (fiber - 0.5) * preset.fiberStrength;

        // Center around 0.5 and scale by roughness
        const h = Math.max(
          0,
          Math.min(1, 0.5 + (raw - 0.52) * (0.45 + preset.roughness * 0.95))
        );

        const idx = y * size + x;
        heights[idx] = h;
        absorb[idx] = Math.max(
          0.1,
          Math.min(1, 0.55 + (n3 - 0.5) * 0.35 + (fiber - 0.5) * 0.25)
        );
      }
    }

    const rgba = new Uint8Array(size * size * 4);
    const slopeScale = 3.6 * (0.35 + preset.roughness);

    for (let y = 0; y < size; y++) {
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      for (let x = 0; x < size; x++) {
        const xm = (x - 1 + size) % size;
        const xp = (x + 1) % size;

        const idx = y * size + x;
        const dx = (heights[y * size + xp] - heights[y * size + xm]) * slopeScale;
        const dy = (heights[yp * size + x] - heights[ym * size + x]) * slopeScale;

        const nx = Math.max(-1, Math.min(1, -dx));
        const ny = Math.max(-1, Math.min(1, -dy));

        const outIdx = idx * 4;
        rgba[outIdx] = Math.round(heights[idx] * 255);
        rgba[outIdx + 1] = Math.round(absorb[idx] * 255);
        rgba[outIdx + 2] = Math.round((0.5 + 0.5 * nx) * 255);
        rgba[outIdx + 3] = Math.round((0.5 + 0.5 * ny) * 255);
      }
    }

    const result = {
      preset,
      size,
      heights,
      rgba,
    };
    cache.set(key, result);
    return result;
  }

  Aquarelle.Paper = {
    PRESETS: PAPER_PRESETS,
    PAGE_SIZES,
    PAGE_SIZE_BY_ID,
    generatePaperData,
  };
})(window);
