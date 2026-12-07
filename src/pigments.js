/**
 * Aquarelle — Subtractive Pigment & Kubelka-Munk Mixing Module
 *
 * Models each watercolor pigment in a 4-band spectral space
 * [Blue ~450nm, Green ~520nm, Amber ~580nm, Red ~645nm] using
 * absorption (K) and scattering (S) coefficients rather than RGB averaging.
 */
(function (global) {
  'use strict';

  const Aquarelle = (global.Aquarelle = global.Aquarelle || {});

  // Warm cotton-rag watercolor paper spectral reflectance
  const PAPER_REFLECTANCE = [0.96, 0.97, 0.975, 0.98];

  /**
   * 6 Cute Mode pastel watercolor pans (placed first in tray, hidden in Normal mode)
   * plus 14 classic artist watercolor pigments with calibrated 4-band K & S,
   * granulation propensity (0 = staining/smooth, 1 = heavy flocculation),
   * and staining factor (resistance to lifting).
   */
  const PIGMENTS = [
    {
      id: 'blush-pink',
      name: 'Blush Pink',
      code: 'PW6/PV19',
      cuteOnly: true,
      K: [0.231, 0.457, 0.225, 0.01],
      S: [0.254, 0.231, 0.242, 0.305],
      granulation: 0.14,
      staining: 0.32,
    },
    {
      id: 'peach',
      name: 'Peach',
      code: 'PW6/PO73',
      cuteOnly: true,
      K: [0.541, 0.366, 0.142, 0.01],
      S: [0.216, 0.243, 0.253, 0.309],
      granulation: 0.16,
      staining: 0.30,
    },
    {
      id: 'lavender',
      name: 'Lavender',
      code: 'PW6/PV15',
      cuteOnly: true,
      K: [0.043, 0.392, 0.359, 0.244],
      S: [0.294, 0.235, 0.238, 0.253],
      granulation: 0.22,
      staining: 0.28,
    },
    {
      id: 'mint',
      name: 'Mint',
      code: 'PW6/PG7',
      cuteOnly: true,
      K: [0.294, 0.072, 0.415, 0.529],
      S: [0.251, 0.279, 0.229, 0.221],
      granulation: 0.14,
      staining: 0.35,
    },
    {
      id: 'baby-blue',
      name: 'Baby Blue',
      code: 'PW6/PB29',
      cuteOnly: true,
      K: [0.022, 0.171, 0.434, 0.529],
      S: [0.303, 0.262, 0.228, 0.223],
      granulation: 0.20,
      staining: 0.26,
    },
    {
      id: 'butter',
      name: 'Butter',
      code: 'PW6/PY150',
      cuteOnly: true,
      K: [0.663, 0.126, 0.04, 0.01],
      S: [0.210, 0.284, 0.288, 0.310],
      granulation: 0.15,
      staining: 0.28,
    },
    {
      id: 'ultramarine',
      name: 'Ultramarine',
      code: 'PB29',
      K: [0.14, 0.58, 2.15, 1.75],
      S: [0.04, 0.02, 0.01, 0.01],
      granulation: 0.85,
      staining: 0.35,
    },
    {
      id: 'cobalt-blue',
      name: 'Cobalt Blue',
      code: 'PB28',
      K: [0.14, 0.36, 1.80, 2.20],
      S: [0.12, 0.05, 0.02, 0.01],
      granulation: 0.70,
      staining: 0.28,
    },
    {
      id: 'phthalo-blue',
      name: 'Phthalo Blue',
      code: 'PB15:3',
      K: [0.24, 0.28, 2.75, 3.35],
      S: [0.02, 0.02, 0.01, 0.01],
      granulation: 0.08,
      staining: 0.90,
    },
    {
      id: 'cerulean',
      name: 'Cerulean',
      code: 'PB35',
      K: [0.16, 0.22, 1.50, 2.10],
      S: [0.35, 0.22, 0.05, 0.03],
      granulation: 0.80,
      staining: 0.22,
    },
    {
      id: 'alizarin-crimson',
      name: 'Alizarin Crimson',
      code: 'PR83',
      K: [1.25, 2.55, 2.10, 0.12],
      S: [0.01, 0.01, 0.01, 0.02],
      granulation: 0.10,
      staining: 0.78,
    },
    {
      id: 'cadmium-red',
      name: 'Cadmium Red',
      code: 'PR108',
      K: [1.75, 2.45, 0.85, 0.06],
      S: [0.02, 0.02, 0.08, 0.18],
      granulation: 0.22,
      staining: 0.50,
    },
    {
      id: 'quinacridone-rose',
      name: 'Quinacridone Rose',
      code: 'PV19',
      K: [0.48, 2.35, 1.65, 0.07],
      S: [0.02, 0.01, 0.01, 0.02],
      granulation: 0.06,
      staining: 0.82,
    },
    {
      id: 'cadmium-yellow',
      name: 'Cadmium Yellow',
      code: 'PY35',
      K: [2.25, 0.22, 0.04, 0.04],
      S: [0.02, 0.10, 0.24, 0.22],
      granulation: 0.20,
      staining: 0.45,
    },
    {
      id: 'lemon-yellow',
      name: 'Lemon Yellow',
      code: 'PY175',
      K: [2.05, 0.08, 0.03, 0.04],
      S: [0.02, 0.16, 0.24, 0.20],
      granulation: 0.12,
      staining: 0.40,
    },
    {
      id: 'yellow-ochre',
      name: 'Yellow Ochre',
      code: 'PY43',
      K: [1.70, 0.68, 0.18, 0.12],
      S: [0.06, 0.18, 0.34, 0.32],
      granulation: 0.58,
      staining: 0.32,
    },
    {
      id: 'burnt-sienna',
      name: 'Burnt Sienna',
      code: 'PBr7',
      K: [2.05, 1.25, 0.48, 0.20],
      S: [0.03, 0.05, 0.09, 0.12],
      granulation: 0.52,
      staining: 0.55,
    },
    {
      id: 'burnt-umber',
      name: 'Burnt Umber',
      code: 'PBr7',
      K: [1.90, 1.48, 0.95, 0.65],
      S: [0.05, 0.05, 0.07, 0.07],
      granulation: 0.65,
      staining: 0.48,
    },
    {
      id: 'sap-green',
      name: 'Sap Green',
      code: 'PG7/PY110',
      K: [1.55, 0.30, 0.78, 1.50],
      S: [0.02, 0.06, 0.03, 0.02],
      granulation: 0.14,
      staining: 0.68,
    },
    {
      id: 'paynes-grey',
      name: "Payne's Grey",
      code: 'PB29/PBk7',
      K: [0.80, 0.98, 1.30, 1.42],
      S: [0.04, 0.04, 0.03, 0.03],
      granulation: 0.42,
      staining: 0.65,
    },
  ];

  const PIGMENT_BY_ID = Object.fromEntries(PIGMENTS.map((p) => [p.id, p]));

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function srgbToLinear(c) {
    c = clamp01(c);
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }

  function linearToSrgb(c) {
    c = clamp01(c);
    return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  }

  function spectralToLinearRGB(R) {
    return [
      0.04 * R[0] + 0.28 * R[2] + 0.68 * R[3],
      0.02 * R[0] + 0.76 * R[1] + 0.22 * R[2],
      0.90 * R[0] + 0.10 * R[1],
    ];
  }

  /**
   * Two-flux Kubelka-Munk reflectance of a translucent pigment layer (K, S)
   * over a substrate with spectral reflectance Rg.
   */
  function kmReflectance(K, S, Rg) {
    const base = Rg || PAPER_REFLECTANCE;
    const out = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) {
      const k = Math.max(0, K[i]);
      const s = Math.max(0, S[i]);
      if (k + s < 1e-6) {
        out[i] = base[i];
        continue;
      }
      if (s < 1e-4) {
        out[i] = base[i] * Math.exp(-2.0 * k);
        continue;
      }
      const a = 1.0 + k / s;
      const b = Math.sqrt(Math.max(0, a * a - 1.0));
      const bS = b * s;
      let R;
      if (bS > 12.0) {
        R = a - b;
      } else {
        const sh = Math.sinh(bS);
        const ch = Math.cosh(bS);
        R =
          (sh * (1.0 - base[i] * a) + base[i] * b * ch) /
          ((a - base[i]) * sh + b * ch);
      }
      out[i] = clamp01(R);
    }
    return out;
  }

  /**
   * Convert (K, S) at a given concentration multiplier into sRGB [r, g, b] in 0..255
   * and CSS hex string.
   */
  function kmToSrgb(K, S, concentration = 1.0, paperRg = PAPER_REFLECTANCE) {
    const kScaled = K.map((v) => v * concentration);
    const sScaled = S.map((v) => v * concentration);
    const R = kmReflectance(kScaled, sScaled, paperRg);
    const lin = spectralToLinearRGB(R);
    const r = Math.round(linearToSrgb(lin[0]) * 255);
    const g = Math.round(linearToSrgb(lin[1]) * 255);
    const b = Math.round(linearToSrgb(lin[2]) * 255);
    const hex =
      '#' +
      [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('');
    return { r, g, b, hex };
  }

  /**
   * Spectral uplift: converts an arbitrary sRGB hex color (from the free color picker)
   * into 4-band Kubelka-Munk (K, S) so it participates in subtractive mixing & glazing.
   * Uses smooth inverse projection with lightweight refinement.
   */
  function hexToKm(hex) {
    const clean = hex.replace('#', '');
    const num = parseInt(clean.length === 3
      ? clean.split('').map((c) => c + c).join('')
      : clean, 16);
    const sr = ((num >> 16) & 255) / 255;
    const sg = ((num >> 8) & 255) / 255;
    const sb = (num & 255) / 255;

    const rLin = Math.max(0.012, srgbToLinear(sr));
    const gLin = Math.max(0.012, srgbToLinear(sg));
    const bLin = Math.max(0.012, srgbToLinear(sb));

    // Estimate 4-band reflectance from RGB, capturing amber band smoothly
    const amber = Math.min(rLin, gLin) * 0.72 + (rLin * 0.52 + gLin * 0.48) * 0.28;
    const R = [
      clamp01(bLin),
      clamp01(gLin),
      clamp01(amber),
      clamp01(rLin),
    ];

    const K = [0, 0, 0, 0];
    const S = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) {
      const ratio = Math.max(0.01, Math.min(0.995, R[i] / PAPER_REFLECTANCE[i]));
      K[i] = Math.max(0.015, -0.52 * Math.log(ratio));
      // Light/warm picks get mild mineral scattering so thick strokes stay luminous
      S[i] = 0.02 + 0.16 * R[i];
    }

    // 4 quick coordinate-descent refinements against forward spectralToLinearRGB(kmReflectance)
    const target = [rLin, gLin, bLin];
    for (let iter = 0; iter < 5; iter++) {
      const curR = kmReflectance(K, S, PAPER_REFLECTANCE);
      const curRGB = spectralToLinearRGB(curR);
      const errR = target[0] - curRGB[0];
      const errG = target[1] - curRGB[1];
      const errB = target[2] - curRGB[2];
      // Adjust K inversely to reflectance error per band
      K[0] = Math.max(0.01, K[0] - errB * 0.85);
      K[1] = Math.max(0.01, K[1] - errG * 0.85);
      K[2] = Math.max(0.01, K[2] - (errR * 0.45 + errG * 0.45) * 0.75);
      K[3] = Math.max(0.01, K[3] - errR * 0.85);
    }

    return {
      id: 'custom-' + clean.toLowerCase(),
      name: 'Custom Shade',
      K,
      S,
      granulation: 0.22,
      staining: 0.55,
      hex: '#' + clean.toLowerCase(),
    };
  }

  /**
   * Combine an array of weighted pigment entries [{ pigment, weight }, ...]
   * with water dilution (0 = concentrated masstone, 1 = pale wash)
   * using additive Kubelka-Munk optical mixing.
   */
  function mixPigments(entries, waterDilution = 0.25) {
    if (!entries || entries.length === 0) {
      return {
        K: [0, 0, 0, 0],
        S: [0, 0, 0, 0],
        granulation: 0,
        staining: 0.3,
        preview: kmToSrgb([0, 0, 0, 0], [0, 0, 0, 0], 1),
      };
    }

    let totalWeight = 0;
    for (const e of entries) totalWeight += Math.max(0, e.weight);
    if (totalWeight <= 1e-6) totalWeight = 1;

    const K = [0, 0, 0, 0];
    const S = [0, 0, 0, 0];
    let granulation = 0;
    let staining = 0;

    for (const e of entries) {
      const w = Math.max(0, e.weight) / totalWeight;
      const p = e.pigment;
      for (let i = 0; i < 4; i++) {
        K[i] += p.K[i] * w;
        S[i] += p.S[i] * w;
      }
      granulation += (p.granulation ?? 0.3) * w;
      staining += (p.staining ?? 0.5) * w;
    }

    // Water dilution scales effective pigment concentration cleanly (no white paint!)
    const strength = Math.max(0.08, 1.32 - waterDilution * 1.12);
    const Kscaled = K.map((v) => v * strength);
    const Sscaled = S.map((v) => v * strength);

    return {
      K: Kscaled,
      S: Sscaled,
      granulation,
      staining,
      preview: kmToSrgb(Kscaled, Sscaled, 0.92),
    };
  }

  Aquarelle.Pigments = {
    LIST: PIGMENTS,
    BY_ID: PIGMENT_BY_ID,
    PAPER_REFLECTANCE,
    srgbToLinear,
    linearToSrgb,
    spectralToLinearRGB,
    kmReflectance,
    kmToSrgb,
    hexToKm,
    mixPigments,
  };
})(window);
