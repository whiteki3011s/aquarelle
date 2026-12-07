/**
 * Aquarelle — WebGL2 Watercolor Fluid & Kubelka-Munk Simulation Engine
 *
 * Uses ping-pong framebuffers for:
 *  - wetK, wetS: dissolved pigment Kubelka-Munk K & S in surface water
 *  - dryK, dryS: settled pigment K & S bound to paper fibers
 *  - state: R = wetness (0..1), G = masking fluid (0..1),
 *           B = salt crystals (0..1), A = wet pigment granulation (0..1)
 *
 * Gracefully reports capability if WebGL2 or required FBOs are unavailable
 * so the app can switch to the Canvas 2D fallback engine.
 */
(function (global) {
  'use strict';

  const Aquarelle = (global.Aquarelle = global.Aquarelle || {});

  const VERT_SRC = `#version 300 es
  layout(location = 0) in vec2 aPos;
  out vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }`;

  const GLSL_COMMON = `#version 300 es
  precision highp float;

  uniform float uKScale; // 1.0 for float FBOs, 6.0 for RGBA8 normalized fallback

  vec4 unpackKS(vec4 raw) {
    return raw * uKScale;
  }
  vec4 packKS(vec4 val) {
    return clamp(val / uKScale, 0.0, uKScale > 1.5 ? 1.0 : 24.0);
  }
  `;

  // -------------------------------------------------------------------------
  // 1. Brush Stamp Shader (Wet layer + state)
  // -------------------------------------------------------------------------
  const STAMP_WET_FRAG = `${GLSL_COMMON}
  in vec2 vUv;

  uniform sampler2D uWetK;
  uniform sampler2D uWetS;
  uniform sampler2D uState;
  uniform sampler2D uDryK;
  uniform sampler2D uDryS;
  uniform sampler2D uPaper;

  uniform vec2 uTexSize;
  uniform vec2 uPaperTile;
  uniform vec2 uPos;
  uniform vec2 uPrevPos;
  uniform float uRadius;
  uniform float uAngle;
  uniform float uHardness;
  uniform float uFlow;
  uniform float uWaterAmount;
  uniform float uPigmentLoad;
  uniform float uGranulation;
  uniform float uDrySkip;
  uniform float uSeed;

  // ToolMode: 0=paint, 1=water, 2=lift, 3=salt, 4=mask, 5=smudge, 6=peelMask
  uniform int uToolMode;
  // BrushShape: 0=round/mop/rigger, 1=flat, 2=fan, 3=dry, 4=splatter
  uniform int uBrushShape;
  uniform vec4 uBrushK;
  uniform vec4 uBrushS;
  uniform float uMaskErase;

  layout(location = 0) out vec4 outWetK;
  layout(location = 1) out vec4 outWetS;
  layout(location = 2) out vec4 outState;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float distToSegment(vec2 p, vec2 a, vec2 b, vec2 aspect) {
    vec2 pa = (p - a) * aspect;
    vec2 ba = (b - a) * aspect;
    float denom = dot(ba, ba);
    float h = denom > 1e-8 ? clamp(dot(pa, ba) / denom, 0.0, 1.0) : 0.0;
    return length(pa - ba * h);
  }

  void main() {
    vec4 wetK = unpackKS(texture(uWetK, vUv));
    vec4 wetS = unpackKS(texture(uWetS, vUv));
    vec4 state = texture(uState, vUv);
    vec4 paper = texture(uPaper, vUv * uPaperTile);

    float w = state.r;
    float mask = state.g;
    float salt = state.b;
    float gran = state.a;

    float aspectRatio = uTexSize.x / uTexSize.y;
    vec2 aspect = vec2(aspectRatio, 1.0);
    float rad = max(uRadius, 0.0015);

    // Local coordinates relative to current dab center
    vec2 rel = (vUv - uPos) * aspect;
    float cs = cos(-uAngle);
    float sn = sin(-uAngle);
    vec2 rot = vec2(rel.x * cs - rel.y * sn, rel.x * sn + rel.y * cs);

    float dab = 0.0;
    float bristleTex = 1.0;

    if (uBrushShape == 0) {
      // Round / Mop / Rigger along segment
      float d = distToSegment(vUv, uPrevPos, uPos, aspect) / rad;
      float edgeN = (noise2(vUv * 180.0 + uSeed) - 0.5) * (1.0 - uHardness) * 0.25;
      dab = 1.0 - smoothstep(uHardness * 0.65, 1.0, d + edgeN);
    } else if (uBrushShape == 1) {
      // Flat wash chisel footprint
      vec2 halfBox = vec2(rad * 0.34, rad * 1.12);
      vec2 q = abs(rot) - halfBox;
      float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
      float streak = 0.82 + 0.18 * sin(rot.y / max(rad, 0.002) * 34.0 + noise2(rot * 90.0 + uSeed) * 3.0);
      dab = (1.0 - smoothstep(-rad * 0.14, rad * 0.14, sd)) * streak;
    } else if (uBrushShape == 2) {
      // Fan brush: arc of fine bristle tines
      float r = length(rot) / rad;
      float theta = r > 0.001 ? atan(rot.y, rot.x) : 0.0;
      float fanSector = 1.0 - smoothstep(0.65, 1.15, abs(theta));
      float outerArc = (1.0 - smoothstep(0.82, 1.05, r)) * smoothstep(0.18, 0.42, r);
      float tines = 0.5 + 0.5 * cos(theta * 26.0 + noise2(vec2(theta * 12.0, uSeed)) * 2.4);
      tines = smoothstep(0.32, 0.85, tines);
      dab = fanSector * outerArc * tines;
    } else if (uBrushShape == 3) {
      // Dry brush: bristle streaks skipping across paper peaks
      float d = distToSegment(vUv, uPrevPos, uPos, aspect) / rad;
      float baseDab = 1.0 - smoothstep(0.35, 1.0, d);
      float bristles = smoothstep(0.28, 0.82, noise2(vec2(rot.x * 160.0, rot.y * 320.0) + uSeed * 7.0));
      float peakCatch = smoothstep(uDrySkip - 0.18, uDrySkip + 0.22, paper.r);
      dab = baseDab * bristles * peakCatch * 1.25;
    } else if (uBrushShape == 4) {
      // Splatter spray
      vec2 cell = floor((vUv - uPos) * aspect / (rad * 0.24));
      vec2 cellUv = fract((vUv - uPos) * aspect / (rad * 0.24));
      float rnd1 = hash12(cell + uSeed * 13.7);
      float rnd2 = hash12(cell + uSeed * 29.3 + 5.1);
      float distCenter = length(rel) / rad;
      if (distCenter < 1.15 && rnd1 > 0.62) {
        vec2 dropPos = vec2(0.25 + 0.5 * rnd1, 0.25 + 0.5 * rnd2);
        float dropRad = 0.12 + 0.28 * hash12(cell + uSeed * 41.1);
        float dd = length(cellUv - dropPos) / dropRad;
        dab = (1.0 - smoothstep(0.55, 1.0, dd)) * (1.0 - smoothstep(0.45, 1.15, distCenter));
      }
    } else if (uBrushShape == 5) {
      // Cute Mode: Ribbon Bow watercolor stamp (flip Y so +y points downward)
      vec2 q = vec2(rot.x, -rot.y) / rad;
      float ax = abs(q.x);
      float t = clamp((ax - 0.06) / 0.82, 0.0, 1.0);
      float halfH = 0.09 + 0.34 * sin(t * 2.75);
      float yMid = -0.05 * t - 0.06;
      float u = (ax - 0.46) / 0.42;
      float v = (q.y - yMid) / max(halfH, 0.08);
      float loopD = length(vec2(u * 0.92, v));
      float loopMask = (1.0 - smoothstep(0.74, 1.02, loopD)) * smoothstep(0.03, 0.14, ax);
      float foldShade = mix(0.78, 1.0, smoothstep(0.25, 0.85, loopD));
      float knotMask = 1.0 - smoothstep(0.13, 0.21, length(vec2(q.x * 0.95, q.y + 0.05)));
      float tailX = 0.10 + max(0.0, q.y - 0.04) * 0.54;
      float dTail = abs(ax - tailX) / 0.11;
      float tailMask = (1.0 - smoothstep(0.68, 1.04, dTail))
                     * smoothstep(0.02, 0.12, q.y)
                     * (1.0 - smoothstep(0.68, 0.84, q.y));
      dab = max(max(loopMask * foldShade, knotMask), tailMask * 0.92);
    } else if (uBrushShape == 6) {
      // Cute Mode: Butterfly watercolor stamp (flip Y so upper wings point upward)
      vec2 q = vec2(rot.x, -rot.y) / rad;
      float ax = abs(q.x);
      float body = 1.0 - smoothstep(0.65, 1.0, length(vec2(q.x / 0.075, (q.y - 0.02) / 0.46)));
      float head = 1.0 - smoothstep(0.06, 0.11, length(q - vec2(0.0, -0.45)));
      vec2 uw = vec2(
        (ax - 0.42) * 0.91 - (q.y + 0.20) * (-0.41),
        (ax - 0.42) * (-0.41) + (q.y + 0.20) * 0.91
      );
      float uwDist = length(vec2(uw.x / 0.44, uw.y / 0.28));
      float upperWing = (1.0 - smoothstep(0.76, 1.02, uwDist)) * smoothstep(0.03, 0.12, ax);
      vec2 lw = vec2(
        (ax - 0.30) * 0.93 - (q.y - 0.26) * 0.37,
        (ax - 0.30) * 0.37 + (q.y - 0.26) * 0.93
      );
      float lwDist = length(vec2(lw.x / 0.30, lw.y / 0.22));
      float lowerWing = (1.0 - smoothstep(0.76, 1.02, lwDist)) * smoothstep(0.03, 0.12, ax);
      float wingShade = mix(0.76, 1.0, smoothstep(0.35, 0.9, min(uwDist, lwDist)));
      dab = max(max(body, head), max(upperWing, lowerWing) * wingShade);
    }

    dab = clamp(dab, 0.0, 1.0);
    if (dab <= 0.001) {
      outWetK = packKS(wetK);
      outWetS = packKS(wetS);
      outState = state;
      return;
    }

    if (uToolMode == 6) {
      // Peel all masking fluid
      mask = 0.0;
    } else if (uToolMode == 4) {
      // Masking fluid
      if (uMaskErase > 0.5) {
        mask = clamp(mask - dab * 0.9, 0.0, 1.0);
      } else {
        mask = clamp(max(mask, smoothstep(0.18, 0.55, dab)), 0.0, 1.0);
      }
    } else {
      // All painting/water/lift/salt/smudge respect masking fluid!
      float unmasked = 1.0 - mask;
      float eff = dab * unmasked;

      if (uToolMode == 0) {
        // Paint brush
        float targetWater = clamp(uWaterAmount * (0.35 + 0.65 * eff), 0.0, 1.0);
        // Wetness increases smoothly
        float addedW = eff * uWaterAmount * 0.42;
        float prevW = w;
        w = clamp(max(w, targetWater * 0.65) + addedW * (1.0 - w * 0.65), 0.0, 1.0);

        // Pigment load controls concentration; diluted washes let paper shine through
        float deposit = eff * uPigmentLoad * (0.14 + 0.20 * uFlow);
        // On already very wet paper, pigment dilutes slightly and blends softly
        float wetBlend = mix(1.0, 0.72, smoothstep(0.3, 0.95, prevW));
        wetK += uBrushK * deposit * wetBlend;
        wetS += uBrushS * deposit * wetBlend;

        // Blend granulation weighted by newly deposited pigment
        float wetMass = dot(wetK, vec4(0.25)) + 1e-4;
        float newMass = dot(uBrushK, vec4(0.25)) * deposit + 1e-4;
        gran = clamp((gran * wetMass + uGranulation * newMass) / (wetMass + newMass), 0.0, 1.0);
      } else if (uToolMode == 1) {
        // Clean Water brush: wets paper, softens & gently reactivates dry pigment
        w = clamp(w + eff * (0.28 + 0.55 * uWaterAmount), 0.0, 1.0);
        vec4 dryK = unpackKS(texture(uDryK, vUv));
        vec4 dryS = unpackKS(texture(uDryS, vUv));
        float reactivate = eff * 0.045 * uFlow;
        wetK += dryK * reactivate;
        wetS += dryS * reactivate;
      } else if (uToolMode == 2) {
        // Lift / Damp tissue: lifts wet pigment cleanly & leaves faint dampness
        float lift = clamp(eff * (0.28 + 0.42 * uPigmentLoad), 0.0, 0.92);
        wetK *= (1.0 - lift);
        wetS *= (1.0 - lift);
        w = max(w * (1.0 - lift * 0.55), eff * 0.14);
      } else if (uToolMode == 3) {
        // Salt crystals: scatter tiny sharp grains onto wet paint
        float grain = hash12(floor(vUv * uTexSize * 0.65) + uSeed * 19.3);
        if (grain > 0.94 && w > 0.02) {
          salt = clamp(salt + eff * (0.55 + 0.45 * grain), 0.0, 1.0);
        }
      } else if (uToolMode == 5) {
        // Finger / Smudge: pulls wet pigment forward along stroke direction
        vec2 stepVec = (uPos - uPrevPos);
        float sl = length(stepVec);
        if (sl > 1e-5) {
          vec2 pullUv = clamp(vUv - stepVec * (0.75 * eff), vec2(0.001), vec2(0.999));
          vec4 srcK = unpackKS(texture(uWetK, pullUv));
          vec4 srcS = unpackKS(texture(uWetS, pullUv));
          float srcW = texture(uState, pullUv).r;
          float sm = eff * (0.35 + 0.45 * uFlow);
          wetK = mix(wetK, srcK, sm);
          wetS = mix(wetS, srcS, sm);
          w = mix(w, max(w, srcW), sm * 0.8);
          // Smudging damp paper slightly re-wets edges
          w = max(w, eff * 0.12);
        }
      }
    }

    outWetK = packKS(wetK);
    outWetS = packKS(wetS);
    outState = vec4(w, mask, salt, gran);
  }`;

  // Stamp dry pass (only used when lifting or water-reactivating dry pigment)
  const STAMP_DRY_FRAG = `${GLSL_COMMON}
  in vec2 vUv;

  uniform sampler2D uDryK;
  uniform sampler2D uDryS;
  uniform sampler2D uState;
  uniform sampler2D uPaper;

  uniform vec2 uTexSize;
  uniform vec2 uPaperTile;
  uniform vec2 uPos;
  uniform vec2 uPrevPos;
  uniform float uRadius;
  uniform float uHardness;
  uniform float uFlow;
  uniform float uPigmentLoad;
  uniform float uSeed;
  uniform int uToolMode; // 1=water reactivate, 2=lift

  layout(location = 0) out vec4 outDryK;
  layout(location = 1) out vec4 outDryS;

  float distToSegment(vec2 p, vec2 a, vec2 b, vec2 aspect) {
    vec2 pa = (p - a) * aspect;
    vec2 ba = (b - a) * aspect;
    float denom = dot(ba, ba);
    float h = denom > 1e-8 ? clamp(dot(pa, ba) / denom, 0.0, 1.0) : 0.0;
    return length(pa - ba * h);
  }

  void main() {
    vec4 dryK = unpackKS(texture(uDryK, vUv));
    vec4 dryS = unpackKS(texture(uDryS, vUv));
    float mask = texture(uState, vUv).g;
    float paperH = texture(uPaper, vUv * uPaperTile).r;

    vec2 aspect = vec2(uTexSize.x / uTexSize.y, 1.0);
    float rad = max(uRadius, 0.0015);
    float d = distToSegment(vUv, uPrevPos, uPos, aspect) / rad;
    float dab = (1.0 - smoothstep(uHardness * 0.65, 1.0, d)) * (1.0 - mask);

    if (dab > 0.001) {
      if (uToolMode == 2) {
        // Damp tissue lifts dry pigment gently (peaks lift slightly easier than deep valleys)
        float peakEase = 0.72 + 0.56 * paperH;
        float lift = clamp(dab * (0.14 + 0.28 * uPigmentLoad) * peakEase, 0.0, 0.78);
        dryK *= (1.0 - lift);
        dryS *= (1.0 - lift);
      } else if (uToolMode == 1) {
        float reactivate = dab * 0.045 * uFlow;
        dryK *= (1.0 - reactivate);
        dryS *= (1.0 - reactivate);
      }
    }

    outDryK = packKS(dryK);
    outDryS = packKS(dryS);
  }`;

  // -------------------------------------------------------------------------
  // 2. Fluid Advection, Diffusion, Blooms, Coffee-Ring & Salt Pass
  // -------------------------------------------------------------------------
  const ADVECT_FRAG = `${GLSL_COMMON}
  in vec2 vUv;

  uniform sampler2D uWetK;
  uniform sampler2D uWetS;
  uniform sampler2D uState;
  uniform sampler2D uPaper;

  uniform vec2 uTexel;
  uniform vec2 uPaperTile;
  uniform float uFlowScale;

  layout(location = 0) out vec4 outWetK;
  layout(location = 1) out vec4 outWetS;
  layout(location = 2) out vec4 outState;

  void main() {
    vec4 centerState = texture(uState, vUv);
    float w = centerState.r;
    float mask = centerState.g;
    float salt = centerState.b;
    float gran = centerState.a;

    vec4 paper = texture(uPaper, vUv * uPaperTile);
    float pHeight = paper.r;
    float pAbsorb = paper.g;
    vec2 pNormal = (paper.ba - 0.5) * 2.0;

    // If masked, nothing wet flows here
    if (mask > 0.85) {
      outWetK = packKS(vec4(0.0));
      outWetS = packKS(vec4(0.0));
      outState = vec4(0.0, mask, 0.0, 0.0);
      return;
    }

    vec4 wetK = unpackKS(texture(uWetK, vUv));
    vec4 wetS = unpackKS(texture(uWetS, vUv));

    // Sample 4 cardinal + 4 diagonal neighbors
    vec2 dx = vec2(uTexel.x, 0.0);
    vec2 dy = vec2(0.0, uTexel.y);

    vec4 sL = texture(uState, vUv - dx);
    vec4 sR = texture(uState, vUv + dx);
    vec4 sB = texture(uState, vUv - dy);
    vec4 sT = texture(uState, vUv + dy);

    // Block water flow across masked neighbors
    float wL = sL.r * (1.0 - sL.g);
    float wR = sR.r * (1.0 - sR.g);
    float wB = sB.r * (1.0 - sB.g);
    float wT = sT.r * (1.0 - sT.g);

    // Wetness spreads softly into adjacent damp/dry paper fibers (capillary wicking)
    float avgNeighborW = (wL + wR + wB + wT) * 0.25;
    float maxNeighborW = max(max(wL, wR), max(wB, wT));

    // Only spread water when neighbor has meaningful free water (> 0.09), keeping dry edges crisp!
    float wick = smoothstep(0.09, 0.55, maxNeighborW) * (0.045 + 0.065 * pAbsorb) * uFlowScale;
    float wNext = mix(w, max(w, avgNeighborW), wick * (1.0 - smoothstep(0.0, 0.8, w)));
    // Also equalize wetness inside wet regions
    if (w > 0.02) {
      wNext = mix(wNext, avgNeighborW, 0.14 * smoothstep(0.02, 0.35, w) * uFlowScale);
    }

    // Wetness gradient drives outward capillary flow (coffee-ring + cauliflower blooms!)
    vec2 gradW = vec2(wR - wL, wT - wB) * 0.5;
    // Salt gradient creates radial starburst repulsion
    vec2 gradS = vec2(sR.b - sL.b, sT.b - sB.b) * 0.5;

    // Backtrace velocity: flow moves down -gradW (from wetter interior toward drying edge or bloom front)
    float wetActive = smoothstep(0.015, 0.16, wNext);
    vec2 paperJitter = pNormal * 0.35;
    vec2 advectDir = -gradW * (1.55 + 1.85 * smoothstep(0.15, 0.85, length(gradW) * 6.0));
    // Salt starburst outward push
    advectDir += -gradS * (3.6 + 1.5 * paper.r);
    // Granulation drifts gently into paper valleys along -pNormal
    advectDir += -pNormal * (0.12 * gran * wetActive);

    vec2 sampleUv = clamp(vUv - (advectDir + paperJitter * length(advectDir)) * uTexel * 2.2 * uFlowScale,
                          vec2(0.001), vec2(0.999));

    // Check sampled cell is also wet (prevents pulling dry zero across boundary)
    float sampleW = texture(uState, sampleUv).r;
    vec4 advK = sampleW > 0.01 ? unpackKS(texture(uWetK, sampleUv)) : wetK;
    vec4 advS = sampleW > 0.01 ? unpackKS(texture(uWetS, sampleUv)) : wetS;

    // Mix advected pigment smoothly inside wet pool
    float advMix = wetActive * clamp(length(advectDir) * 3.8 + 0.08, 0.0, 0.52);
    vec4 curK = mix(wetK, advK, advMix);
    vec4 curS = mix(wetS, advS, advMix);

    // Wet-on-wet pigment diffusion across wet neighbors ONLY
    if (wNext > 0.025) {
      vec4 kL = unpackKS(texture(uWetK, vUv - dx));
      vec4 kR = unpackKS(texture(uWetK, vUv + dx));
      vec4 kB = unpackKS(texture(uWetK, vUv - dy));
      vec4 kT = unpackKS(texture(uWetK, vUv + dy));

      vec4 scL = unpackKS(texture(uWetS, vUv - dx));
      vec4 scR = unpackKS(texture(uWetS, vUv + dx));
      vec4 scB = unpackKS(texture(uWetS, vUv - dy));
      vec4 scT = unpackKS(texture(uWetS, vUv + dy));

      float mL = smoothstep(0.02, 0.12, wL);
      float mR = smoothstep(0.02, 0.12, wR);
      float mB = smoothstep(0.02, 0.12, wB);
      float mT = smoothstep(0.02, 0.12, wT);
      float wSum = mL + mR + mB + mT + 1e-4;

      vec4 avgK = (kL * mL + kR * mR + kB * mB + kT * mT) / wSum;
      vec4 avgS = (scL * mL + scR * mR + scB * mB + scT * mT) / wSum;

      // Diffusion slows down right at thin drying rim so coffee-ring pigment accumulates!
      float rimSlow = smoothstep(0.03, 0.28, wNext);
      float diffRate = (0.08 + 0.24 * rimSlow) * uFlowScale * (1.0 - 0.35 * gran * (1.0 - pHeight));
      curK = mix(curK, avgK, diffRate);
      curS = mix(curS, avgS, diffRate);

      // Blend granulation smoothly across wet neighbors
      float avgGran = (sL.a * mL + sR.a * mR + sB.a * mB + sT.a * mT) / wSum;
      gran = mix(gran, avgGran, diffRate * 0.5);
    }

    // Salt crystals absorb local water slightly & leave pale starburst centers
    if (salt > 0.01 && wNext > 0.02) {
      float repel = clamp(salt * 0.12, 0.0, 0.25);
      curK *= (1.0 - repel);
      curS *= (1.0 - repel);
      wNext = max(0.0, wNext - salt * 0.012);
    }

    // Spread salt crystal influence slightly into wet neighbors for feathery rays
    float maxNeighborSalt = max(max(sL.b, sR.b), max(sB.b, sT.b));
    if (wNext > 0.06 && maxNeighborSalt > 0.1) {
      salt = max(salt, maxNeighborSalt * (0.28 + 0.22 * pAbsorb));
    }

    outWetK = packKS(curK);
    outWetS = packKS(curS);
    outState = vec4(clamp(wNext, 0.0, 1.0), mask, clamp(salt, 0.0, 1.0), clamp(gran, 0.0, 1.0));
  }`;

  // -------------------------------------------------------------------------
  // 3. Evaporation & Settling Passes (exact mass-conserving split!)
  // -------------------------------------------------------------------------
  const SETTLE_FUNC = `
  void computeEvapAndSettle(float w, float salt, float paperH, float evapRate,
                            out float wNew, out float settleFrac, out float saltNew) {
    if (w <= 0.0005) {
      wNew = 0.0;
      settleFrac = 1.0;
      saltNew = 0.0;
      return;
    }
    // Thin edges dry slightly faster than deep pools; paper valleys hold water slightly longer
    float edgeAccel = mix(1.45, 0.78, smoothstep(0.0, 0.45, w));
    float valleyHold = mix(0.84, 1.12, paperH);
    float evap = evapRate * edgeAccel * valleyHold;
    wNew = max(0.0, w - evap);

    if (wNew <= 0.0025) {
      wNew = 0.0;
      settleFrac = 1.0;
      saltNew = 0.0;
    } else {
      // Gentle ongoing deposition + faster settling as water thins out
      float dW = max(0.0, w - wNew);
      float thinning = dW / max(w, 0.002);
      float lowWaterBoost = (1.0 - smoothstep(0.0, 0.22, wNew)) * 0.14;
      settleFrac = clamp(thinning * 0.58 + lowWaterBoost + 0.0018, 0.0, 0.95);
      saltNew = salt * (1.0 - min(0.08, thinning * 0.8));
    }
  }`;

  const SETTLE_WET_FRAG = `${GLSL_COMMON}
  in vec2 vUv;

  uniform sampler2D uWetK;
  uniform sampler2D uWetS;
  uniform sampler2D uState;
  uniform sampler2D uPaper;
  uniform sampler2D uInk;

  uniform vec2 uPaperTile;
  uniform float uEvapRate;

  layout(location = 0) out vec4 outWetK;
  layout(location = 1) out vec4 outWetS;
  layout(location = 2) out vec4 outState;

  ${SETTLE_FUNC}

  void main() {
    vec4 wetK = unpackKS(texture(uWetK, vUv));
    vec4 wetS = unpackKS(texture(uWetS, vUv));
    vec4 state = texture(uState, vUv);
    float paperH = texture(uPaper, vUv * uPaperTile).r;

    float wNew, settleFrac, saltNew;
    computeEvapAndSettle(state.r, state.b, paperH, uEvapRate, wNew, settleFrac, saltNew);

    float remain = 1.0 - settleFrac;
    outWetK = packKS(wetK * remain);
    outWetS = packKS(wetS * remain);
    outState = vec4(wNew, state.g, saltNew, wNew > 0.0 ? state.a : 0.0);
  }`;

  const SETTLE_DRY_FRAG = `${GLSL_COMMON}
  in vec2 vUv;

  uniform sampler2D uWetK;
  uniform sampler2D uWetS;
  uniform sampler2D uState;
  uniform sampler2D uDryK;
  uniform sampler2D uDryS;
  uniform sampler2D uPaper;

  uniform vec2 uPaperTile;
  uniform float uEvapRate;

  layout(location = 0) out vec4 outDryK;
  layout(location = 1) out vec4 outDryS;

  ${SETTLE_FUNC}

  void main() {
    vec4 dryK = unpackKS(texture(uDryK, vUv));
    vec4 dryS = unpackKS(texture(uDryS, vUv));
    vec4 wetK = unpackKS(texture(uWetK, vUv));
    vec4 wetS = unpackKS(texture(uWetS, vUv));
    vec4 state = texture(uState, vUv);
    float paperH = texture(uPaper, vUv * uPaperTile).r;

    float wNew, settleFrac, saltNew;
    computeEvapAndSettle(state.r, state.b, paperH, uEvapRate, wNew, settleFrac, saltNew);

    // Granulation concentrates settling pigment into paper valleys (h < 0.5)
    float gran = state.a;
    float granMod = mix(1.0, clamp(1.38 - 0.76 * paperH, 0.45, 1.65), gran);

    outDryK = packKS(dryK + wetK * settleFrac * granMod);
    outDryS = packKS(dryS + wetS * settleFrac * granMod);
  }`;

  // -------------------------------------------------------------------------
  // 4. Instant Dry Shader
  // -------------------------------------------------------------------------
  const INSTANT_DRY_DRY_FRAG = `${GLSL_COMMON}
  in vec2 vUv;
  uniform sampler2D uWetK;
  uniform sampler2D uWetS;
  uniform sampler2D uState;
  uniform sampler2D uDryK;
  uniform sampler2D uDryS;
  uniform sampler2D uPaper;
  uniform vec2 uPaperTile;

  layout(location = 0) out vec4 outDryK;
  layout(location = 1) out vec4 outDryS;

  void main() {
    vec4 dryK = unpackKS(texture(uDryK, vUv));
    vec4 dryS = unpackKS(texture(uDryS, vUv));
    vec4 wetK = unpackKS(texture(uWetK, vUv));
    vec4 wetS = unpackKS(texture(uWetS, vUv));
    vec4 state = texture(uState, vUv);
    float paperH = texture(uPaper, vUv * uPaperTile).r;

    float gran = state.a;
    float granMod = mix(1.0, clamp(1.38 - 0.76 * paperH, 0.45, 1.65), gran);

    outDryK = packKS(dryK + wetK * granMod);
    outDryS = packKS(dryS + wetS * granMod);
  }`;

  const CLEAR_WET_FRAG = `${GLSL_COMMON}
  in vec2 vUv;
  uniform sampler2D uState;
  layout(location = 0) out vec4 outWetK;
  layout(location = 1) out vec4 outWetS;
  layout(location = 2) out vec4 outState;
  void main() {
    float mask = texture(uState, vUv).g;
    outWetK = packKS(vec4(0.0));
    outWetS = packKS(vec4(0.0));
    outState = vec4(0.0, mask, 0.0, 0.0);
  }`;

  // -------------------------------------------------------------------------
  // 5. Final Composite Shader (4-band Kubelka-Munk + Paper Tooth + Wet Shift)
  // -------------------------------------------------------------------------
  const COMPOSITE_FRAG = `${GLSL_COMMON}
  in vec2 vUv;

  uniform sampler2D uDryK;
  uniform sampler2D uDryS;
  uniform sampler2D uWetK;
  uniform sampler2D uWetS;
  uniform sampler2D uState;
  uniform sampler2D uPaper;
  uniform sampler2D uInk;

  uniform vec2 uPaperTile;
  uniform float uPaperRelief;
  uniform float uShowMask; // 1.0 in studio, 0.0 when exporting clean PNG if desired

  out vec4 fragColor;

  vec4 kmReflectance(vec4 K, vec4 S, vec4 Rg) {
    vec4 res;
    for (int i = 0; i < 4; i++) {
      float k = max(0.0, K[i]);
      float s = max(0.0, S[i]);
      float rg = Rg[i];
      if (k + s < 1e-5) {
        res[i] = rg;
      } else if (s < 1e-4) {
        res[i] = rg * exp(-2.0 * k);
      } else {
        float a = 1.0 + k / s;
        float b = sqrt(max(0.0, a * a - 1.0));
        float bS = b * s;
        if (bS > 11.0) {
          res[i] = a - b;
        } else {
          float sh = sinh(bS);
          float ch = cosh(bS);
          res[i] = (sh * (1.0 - rg * a) + rg * b * ch) / ((a - rg) * sh + b * ch);
        }
      }
    }
    return clamp(res, 0.0, 1.0);
  }

  vec3 spectralToLinearRGB(vec4 R) {
    return vec3(
      0.04 * R[0] + 0.28 * R[2] + 0.68 * R[3],
      0.02 * R[0] + 0.76 * R[1] + 0.22 * R[2],
      0.90 * R[0] + 0.10 * R[1]
    );
  }

  vec3 linearToSrgb(vec3 c) {
    vec3 safe = clamp(c, vec3(0.0), vec3(1.0));
    vec3 lo = 12.92 * safe;
    vec3 hi = 1.055 * pow(max(safe, vec3(1e-5)), vec3(1.0 / 2.4)) - 0.055;
    return mix(lo, hi, step(vec3(0.0031308), safe));
  }

  void main() {
    vec4 dryK = unpackKS(texture(uDryK, vUv));
    vec4 dryS = unpackKS(texture(uDryS, vUv));
    vec4 wetK = unpackKS(texture(uWetK, vUv));
    vec4 wetS = unpackKS(texture(uWetS, vUv));
    vec4 state = texture(uState, vUv);
    vec4 paper = texture(uPaper, vUv * uPaperTile);

    float w = state.r;
    float mask = state.g;
    float salt = state.b;

    // Subtle raking studio light across cotton paper tooth
    vec2 nrm = (paper.ba - 0.5) * 2.0;
    float light = 1.0 + dot(nrm, normalize(vec2(-0.6, 0.75))) * (0.042 * uPaperRelief);
    light *= mix(0.975, 1.015, paper.r);
    // Warm natural cotton-rag spectral reflectance
    vec4 paperRg = clamp(vec4(0.958, 0.968, 0.974, 0.980) * light, 0.80, 0.995);

    // Two-layer Kubelka-Munk transparent glazing: dry pigment over paper, then wet over dry
    vec4 dryR = kmReflectance(dryK, dryS, paperRg);
    vec4 R = kmReflectance(wetK, wetS, dryR);
    vec3 lin = spectralToLinearRGB(R);

    // Watercolor dries lighter: wet puddles trap internal light & look ~14% richer
    float wetDarken = mix(1.0, 0.86, smoothstep(0.02, 0.55, w));
    lin *= wetDarken;

    // Subtle glossy wet sheen on pooled water
    float sheen = smoothstep(0.28, 0.88, w) * 0.025 * (0.5 + 0.5 * dot(nrm, vec2(-0.5, 0.7)));
    lin = clamp(lin + vec3(sheen), 0.0, 1.0);

    // Subtle crystalline salt glints while wet
    if (salt > 0.18 && w > 0.02) {
      lin = mix(lin, vec3(0.98, 0.98, 0.96), smoothstep(0.35, 0.85, salt) * 0.25);
    }

    // Masking fluid visual indicator (subtle creamy-sage latex tint when active)
    if (uShowMask > 0.5 && mask > 0.04) {
      vec3 maskTint = vec3(0.86, 0.90, 0.80);
      lin = mix(lin, maskTint, clamp(mask * 0.55, 0.0, 0.55));
    }

    // Waterproof archival ink coloring-book lines remain crisp under glazes
    float inkA = texture(uInk, vUv).a;
    if (inkA > 0.005) {
      lin *= mix(vec3(1.0), vec3(0.18, 0.16, 0.15), clamp(inkA * 0.92, 0.0, 0.92));
    }

    vec3 srgb = linearToSrgb(lin);
    fragColor = vec4(srgb, 1.0);
  }`;

  const PACK_SUM_FRAG = `${GLSL_COMMON}
  in vec2 vUv;
  uniform sampler2D uDry;
  uniform sampler2D uWet;
  out vec4 fragColor;
  void main() {
    vec4 total = unpackKS(texture(uDry, vUv)) + unpackKS(texture(uWet, vUv));
    fragColor = clamp(total / 6.0, 0.0, 1.0);
  }`;

  const UNPACK_NORM_FRAG = `${GLSL_COMMON}
  in vec2 vUv;
  uniform sampler2D uSrc;
  out vec4 fragColor;
  void main() {
    vec4 val = texture(uSrc, vUv) * 6.0;
    fragColor = packKS(val);
  }`;

  function compileShader(gl, type, source) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, source);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error('Shader compile error: ' + log);
    }
    return sh;
  }

  function createProgram(gl, vertSrc, fragSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog);
      throw new Error('Program link error: ' + log);
    }
    return prog;
  }

  function createTexture(gl, width, height, internalFormat, format, type, data = null, repeat = false) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_WRAP_S,
      repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE
    );
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_WRAP_T,
      repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE
    );
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, width, height, 0, format, type, data);
    gl.bindTexture(gl.TEXTURE_2D, null);
    return tex;
  }

  class WebGLSimulation {
    constructor(canvas, width, height, options = {}) {
      this.canvas = canvas;
      this.width = width;
      this.height = height;
      this.canvas.width = width;
      this.canvas.height = height;

      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
      });

      const gl = canvas.getContext('webgl2', {
        alpha: false,
        antialias: false,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
      if (!gl) {
        throw new Error('WebGL2 unavailable');
      }
      this.gl = gl;

      // Determine best renderable texture precision
      this.kScale = 1.0;
      this.internalFormat = gl.RGBA16F;
      this.texType = gl.HALF_FLOAT;

      const hasHalf = !!gl.getExtension('EXT_color_buffer_half_float');
      const hasFloat = !!gl.getExtension('EXT_color_buffer_float');
      if (!hasHalf && !hasFloat) {
        this.internalFormat = gl.RGBA8;
        this.texType = gl.UNSIGNED_BYTE;
        this.kScale = 6.0;
      }

      // Probe FBO completeness before committing
      if (!this._probeFormat(this.internalFormat, this.texType)) {
        this.internalFormat = gl.RGBA8;
        this.texType = gl.UNSIGNED_BYTE;
        this.kScale = 6.0;
        if (!this._probeFormat(this.internalFormat, this.texType)) {
          throw new Error('WebGL2 FBO render target unsupported');
        }
      }

      this._initGeometry();
      this._initPrograms();
      this._initBuffers();

      this.paperPreset = 'cold-press';
      this.templateId = 'blank';
      this.inkTex = createTexture(
        gl,
        2,
        2,
        gl.RGBA8,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array(16),
        false
      );
      this.setPaperPreset('cold-press');

      // Simulation activity tracking
      this.wetFramesRemaining = 0;
      this.hasMask = false;
      this.hasPaint = false;
      this.undoStack = [];
      this.redoStack = [];
      this.maxUndo = options.maxUndo || 12;
      this.seedCounter = 1;
    }

    _probeFormat(internalFormat, texType) {
      const gl = this.gl;
      const tex = createTexture(gl, 8, 8, internalFormat, gl.RGBA, texType);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(fb);
      gl.deleteTexture(tex);
      return ok;
    }

    _initGeometry() {
      const gl = this.gl;
      this.vao = gl.createVertexArray();
      gl.bindVertexArray(this.vao);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW
      );
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
      this.vbo = buf;
    }

    _initPrograms() {
      const gl = this.gl;
      this.programs = {
        stampWet: createProgram(gl, VERT_SRC, STAMP_WET_FRAG),
        stampDry: createProgram(gl, VERT_SRC, STAMP_DRY_FRAG),
        advect: createProgram(gl, VERT_SRC, ADVECT_FRAG),
        settleWet: createProgram(gl, VERT_SRC, SETTLE_WET_FRAG),
        settleDry: createProgram(gl, VERT_SRC, SETTLE_DRY_FRAG),
        instantDryDry: createProgram(gl, VERT_SRC, INSTANT_DRY_DRY_FRAG),
        clearWet: createProgram(gl, VERT_SRC, CLEAR_WET_FRAG),
        composite: createProgram(gl, VERT_SRC, COMPOSITE_FRAG),
        packSum: createProgram(gl, VERT_SRC, PACK_SUM_FRAG),
        unpackNorm: createProgram(gl, VERT_SRC, UNPACK_NORM_FRAG),
      };
    }

    _makeLayerSet() {
      const gl = this.gl;
      const w = this.width;
      const h = this.height;
      return {
        wetK: createTexture(gl, w, h, this.internalFormat, gl.RGBA, this.texType),
        wetS: createTexture(gl, w, h, this.internalFormat, gl.RGBA, this.texType),
        state: createTexture(gl, w, h, this.internalFormat, gl.RGBA, this.texType),
        dryK: createTexture(gl, w, h, this.internalFormat, gl.RGBA, this.texType),
        dryS: createTexture(gl, w, h, this.internalFormat, gl.RGBA, this.texType),
      };
    }

    _initBuffers() {
      const gl = this.gl;
      this.layersA = this._makeLayerSet();
      this.layersB = this._makeLayerSet();
      // Temp wet targets for mass-conserving 2-stage advection -> settle
      this.tmpWet = {
        wetK: createTexture(gl, this.width, this.height, this.internalFormat, gl.RGBA, this.texType),
        wetS: createTexture(gl, this.width, this.height, this.internalFormat, gl.RGBA, this.texType),
        state: createTexture(gl, this.width, this.height, this.internalFormat, gl.RGBA, this.texType),
      };

      this.fbo = gl.createFramebuffer();
      this.copyFbo = gl.createFramebuffer();
      this.paperTex = null;
      this.clearAll(false);
    }

    _bindTargets(textures) {
      const gl = this.gl;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
      const bufs = [];
      for (let i = 0; i < 5; i++) {
        const att = gl.COLOR_ATTACHMENT0 + i;
        if (i < textures.length) {
          gl.framebufferTexture2D(gl.FRAMEBUFFER, att, gl.TEXTURE_2D, textures[i], 0);
          bufs.push(att);
        } else {
          gl.framebufferTexture2D(gl.FRAMEBUFFER, att, gl.TEXTURE_2D, null, 0);
        }
      }
      gl.drawBuffers(bufs);
      gl.viewport(0, 0, this.width, this.height);
    }

    _bindTex(unit, prog, uniformName, tex) {
      const gl = this.gl;
      const loc = gl.getUniformLocation(prog, uniformName);
      if (loc === null) return;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(loc, unit);
    }

    _drawQuad() {
      const gl = this.gl;
      gl.bindVertexArray(this.vao);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindVertexArray(null);
    }

    _swapWet() {
      for (const k of ['wetK', 'wetS', 'state']) {
        const tmp = this.layersA[k];
        this.layersA[k] = this.layersB[k];
        this.layersB[k] = tmp;
      }
    }

    _swapDry() {
      for (const k of ['dryK', 'dryS']) {
        const tmp = this.layersA[k];
        this.layersA[k] = this.layersB[k];
        this.layersB[k] = tmp;
      }
    }

    setPaperPreset(presetId) {
      const gl = this.gl;
      const data = Aquarelle.Paper.generatePaperData(presetId, 512);
      this.paperPreset = presetId;
      this.paperMeta = data.preset;
      if (!this.paperTex) {
        this.paperTex = createTexture(
          gl,
          data.size,
          data.size,
          gl.RGBA8,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          data.rgba,
          true
        );
      } else {
        gl.bindTexture(gl.TEXTURE_2D, this.paperTex);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA8,
          data.size,
          data.size,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          data.rgba
        );
        gl.bindTexture(gl.TEXTURE_2D, null);
      }
      this.render();
    }

    setTemplate(templateId) {
      const gl = this.gl;
      this.templateId = templateId || 'blank';
      gl.bindTexture(gl.TEXTURE_2D, this.inkTex);
      if (this.templateId === 'blank' || !Aquarelle.Templates) {
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA8,
          2,
          2,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          new Uint8Array(16)
        );
      } else {
        const inkCanvas = Aquarelle.Templates.createInkCanvas(
          this.templateId,
          this.width,
          this.height
        );
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA8,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          inkCanvas
        );
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      }
      gl.bindTexture(gl.TEXTURE_2D, null);
      this.render(true);
    }

    _paperTileVec() {
      return [this.width / 440, this.height / 440];
    }

    clearAll(recordUndo = true) {
      if (recordUndo) this.pushUndo();
      const gl = this.gl;
      const allTex = [
        this.layersA.wetK,
        this.layersA.wetS,
        this.layersA.state,
        this.layersA.dryK,
        this.layersA.dryS,
        this.layersB.wetK,
        this.layersB.wetS,
        this.layersB.state,
        this.layersB.dryK,
        this.layersB.dryS,
      ];
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.copyFbo);
      gl.clearColor(0, 0, 0, 0);
      for (const t of allTex) {
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.wetFramesRemaining = 0;
      this.hasMask = false;
      this.hasPaint = false;
      this.render();
    }

    setTemplate(templateId) {
      const gl = this.gl;
      this.templateId = templateId || 'blank';
      gl.bindTexture(gl.TEXTURE_2D, this.inkTex);
      if (this.templateId === 'blank' || !Aquarelle.Templates) {
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA8,
          2,
          2,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          new Uint8Array(16)
        );
      } else {
        const inkCanvas = Aquarelle.Templates.createInkCanvas(
          this.templateId,
          this.width,
          this.height
        );
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA8,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          inkCanvas
        );
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      }
      gl.bindTexture(gl.TEXTURE_2D, null);
      this.render(true);
    }

    /**
     * Deposit a single brush dab onto the canvas.
     */
    stampDab(params) {
      const gl = this.gl;
      const p = this.programs.stampWet;
      gl.useProgram(p);

      this._bindTargets([this.layersB.wetK, this.layersB.wetS, this.layersB.state]);
      this._bindTex(0, p, 'uWetK', this.layersA.wetK);
      this._bindTex(1, p, 'uWetS', this.layersA.wetS);
      this._bindTex(2, p, 'uState', this.layersA.state);
      this._bindTex(3, p, 'uDryK', this.layersA.dryK);
      this._bindTex(4, p, 'uDryS', this.layersA.dryS);
      this._bindTex(5, p, 'uPaper', this.paperTex);

      const tile = this._paperTileVec();
      gl.uniform1f(gl.getUniformLocation(p, 'uKScale'), this.kScale);
      gl.uniform2f(gl.getUniformLocation(p, 'uTexSize'), this.width, this.height);
      gl.uniform2f(gl.getUniformLocation(p, 'uPaperTile'), tile[0], tile[1]);
      gl.uniform2f(gl.getUniformLocation(p, 'uPos'), params.x, 1.0 - params.y);
      gl.uniform2f(gl.getUniformLocation(p, 'uPrevPos'), params.prevX, 1.0 - params.prevY);
      gl.uniform1f(gl.getUniformLocation(p, 'uRadius'), params.radius);
      gl.uniform1f(gl.getUniformLocation(p, 'uAngle'), params.angle || 0);
      gl.uniform1f(gl.getUniformLocation(p, 'uHardness'), params.hardness ?? 0.55);
      gl.uniform1f(gl.getUniformLocation(p, 'uFlow'), params.flow ?? 0.6);
      gl.uniform1f(gl.getUniformLocation(p, 'uWaterAmount'), params.water ?? 0.5);
      gl.uniform1f(gl.getUniformLocation(p, 'uPigmentLoad'), params.load ?? 0.7);
      gl.uniform1f(gl.getUniformLocation(p, 'uGranulation'), params.granulation ?? 0.35);
      gl.uniform1f(
        gl.getUniformLocation(p, 'uDrySkip'),
        this.paperMeta ? this.paperMeta.drySkipThreshold : 0.44
      );
      this.seedCounter = (this.seedCounter + 1.371) % 997;
      gl.uniform1f(gl.getUniformLocation(p, 'uSeed'), this.seedCounter);
      gl.uniform1i(gl.getUniformLocation(p, 'uToolMode'), params.toolMode);
      gl.uniform1i(gl.getUniformLocation(p, 'uBrushShape'), params.brushShape);
      gl.uniform4fv(gl.getUniformLocation(p, 'uBrushK'), params.K || [0, 0, 0, 0]);
      gl.uniform4fv(gl.getUniformLocation(p, 'uBrushS'), params.S || [0, 0, 0, 0]);
      gl.uniform1f(gl.getUniformLocation(p, 'uMaskErase'), params.maskErase ? 1.0 : 0.0);

      this._drawQuad();
      this._swapWet();

      // If lifting or reactivating with water, also update dry layer
      if (params.toolMode === 1 || params.toolMode === 2) {
        const pd = this.programs.stampDry;
        gl.useProgram(pd);
        this._bindTargets([this.layersB.dryK, this.layersB.dryS]);
        this._bindTex(0, pd, 'uDryK', this.layersA.dryK);
        this._bindTex(1, pd, 'uDryS', this.layersA.dryS);
        this._bindTex(2, pd, 'uState', this.layersA.state);
        this._bindTex(3, pd, 'uPaper', this.paperTex);

        gl.uniform1f(gl.getUniformLocation(pd, 'uKScale'), this.kScale);
        gl.uniform2f(gl.getUniformLocation(pd, 'uTexSize'), this.width, this.height);
        gl.uniform2f(gl.getUniformLocation(pd, 'uPaperTile'), tile[0], tile[1]);
        gl.uniform2f(gl.getUniformLocation(pd, 'uPos'), params.x, 1.0 - params.y);
        gl.uniform2f(gl.getUniformLocation(pd, 'uPrevPos'), params.prevX, 1.0 - params.prevY);
        gl.uniform1f(gl.getUniformLocation(pd, 'uRadius'), params.radius);
        gl.uniform1f(gl.getUniformLocation(pd, 'uHardness'), params.hardness ?? 0.55);
        gl.uniform1f(gl.getUniformLocation(pd, 'uFlow'), params.flow ?? 0.6);
        gl.uniform1f(gl.getUniformLocation(pd, 'uPigmentLoad'), params.load ?? 0.7);
        gl.uniform1f(gl.getUniformLocation(pd, 'uSeed'), this.seedCounter);
        gl.uniform1i(gl.getUniformLocation(pd, 'uToolMode'), params.toolMode);

        this._drawQuad();
        this._swapDry();
      }

      if (params.toolMode === 4 && !params.maskErase) {
        this.hasMask = true;
      }
      if (params.toolMode !== 4 && params.toolMode !== 6) {
        this.wetFramesRemaining = Math.max(this.wetFramesRemaining, 520);
        if (params.toolMode === 0) this.hasPaint = true;
      }
    }

    peelMask(recordUndo = true) {
      if (recordUndo) this.pushUndo();
      this.stampDab({
        x: 0.5,
        y: 0.5,
        prevX: 0.5,
        prevY: 0.5,
        radius: 2.0,
        toolMode: 6,
        brushShape: 0,
      });
      this.hasMask = false;
      this.render();
    }

    setTemplate(templateId) {
      const gl = this.gl;
      this.templateId = templateId || 'blank';
      gl.bindTexture(gl.TEXTURE_2D, this.inkTex);
      if (this.templateId === 'blank' || !Aquarelle.Templates) {
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA8,
          2,
          2,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          new Uint8Array(16)
        );
      } else {
        const inkCanvas = Aquarelle.Templates.createInkCanvas(
          this.templateId,
          this.width,
          this.height
        );
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA8,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          inkCanvas
        );
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      }
      gl.bindTexture(gl.TEXTURE_2D, null);
      this.render(true);
    }

    /**
     * Advance wet fluid simulation by one substep.
     * Returns true if simulation is still active.
     */
    step(flowSetting = 0.6, evapRate = 0.0024) {
      if (this.wetFramesRemaining <= 0) return false;
      this.wetFramesRemaining--;

      const gl = this.gl;
      const tile = this._paperTileVec();

      // Stage 1: Advection, diffusion, coffee-ring flow, blooms, salt & granulation -> tmpWet
      const pa = this.programs.advect;
      gl.useProgram(pa);
      this._bindTargets([this.tmpWet.wetK, this.tmpWet.wetS, this.tmpWet.state]);
      this._bindTex(0, pa, 'uWetK', this.layersA.wetK);
      this._bindTex(1, pa, 'uWetS', this.layersA.wetS);
      this._bindTex(2, pa, 'uState', this.layersA.state);
      this._bindTex(3, pa, 'uPaper', this.paperTex);
      gl.uniform1f(gl.getUniformLocation(pa, 'uKScale'), this.kScale);
      gl.uniform2f(gl.getUniformLocation(pa, 'uTexel'), 1 / this.width, 1 / this.height);
      gl.uniform2f(gl.getUniformLocation(pa, 'uPaperTile'), tile[0], tile[1]);
      gl.uniform1f(gl.getUniformLocation(pa, 'uFlowScale'), 0.35 + flowSetting * 0.95);
      this._drawQuad();

      // Stage 2a: Settle dry pigment from tmpWet -> layersB.dry
      const psd = this.programs.settleDry;
      gl.useProgram(psd);
      this._bindTargets([this.layersB.dryK, this.layersB.dryS]);
      this._bindTex(0, psd, 'uWetK', this.tmpWet.wetK);
      this._bindTex(1, psd, 'uWetS', this.tmpWet.wetS);
      this._bindTex(2, psd, 'uState', this.tmpWet.state);
      this._bindTex(3, psd, 'uDryK', this.layersA.dryK);
      this._bindTex(4, psd, 'uDryS', this.layersA.dryS);
      gl.uniform1f(gl.getUniformLocation(psd, 'uKScale'), this.kScale);
      this._bindTex(5, psd, 'uPaper', this.paperTex);
      gl.uniform2f(gl.getUniformLocation(psd, 'uPaperTile'), tile[0], tile[1]);
      gl.uniform1f(gl.getUniformLocation(psd, 'uEvapRate'), evapRate);
      this._drawQuad();
      this._swapDry();

      // Stage 2b: Evaporate water & subtract settled pigment from tmpWet -> layersB.wet
      const psw = this.programs.settleWet;
      gl.useProgram(psw);
      this._bindTargets([this.layersB.wetK, this.layersB.wetS, this.layersB.state]);
      this._bindTex(0, psw, 'uWetK', this.tmpWet.wetK);
      this._bindTex(1, psw, 'uWetS', this.tmpWet.wetS);
      this._bindTex(2, psw, 'uState', this.tmpWet.state);
      this._bindTex(3, psw, 'uPaper', this.paperTex);
      gl.uniform1f(gl.getUniformLocation(psw, 'uKScale'), this.kScale);
      gl.uniform2f(gl.getUniformLocation(psw, 'uPaperTile'), tile[0], tile[1]);
      gl.uniform1f(gl.getUniformLocation(psw, 'uEvapRate'), evapRate);
      this._drawQuad();
      this._swapWet();

      return true;
    }

    dryInstantly(recordUndo = true) {
      if (recordUndo) this.pushUndo();
      const gl = this.gl;
      const tile = this._paperTileVec();

      // Settle all remaining wet into dry
      const p = this.programs.instantDryDry;
      gl.useProgram(p);
      this._bindTargets([this.layersB.dryK, this.layersB.dryS]);
      this._bindTex(0, p, 'uWetK', this.layersA.wetK);
      this._bindTex(1, p, 'uWetS', this.layersA.wetS);
      this._bindTex(2, p, 'uState', this.layersA.state);
      this._bindTex(3, p, 'uDryK', this.layersA.dryK);
      this._bindTex(4, p, 'uDryS', this.layersA.dryS);
      this._bindTex(5, p, 'uPaper', this.paperTex);
      gl.uniform1f(gl.getUniformLocation(p, 'uKScale'), this.kScale);
      gl.uniform2f(gl.getUniformLocation(p, 'uPaperTile'), tile[0], tile[1]);
      this._drawQuad();
      this._swapDry();

      // Clear wet while preserving mask
      const pc = this.programs.clearWet;
      gl.useProgram(pc);
      this._bindTargets([this.layersB.wetK, this.layersB.wetS, this.layersB.state]);
      this._bindTex(0, pc, 'uState', this.layersA.state);
      gl.uniform1f(gl.getUniformLocation(pc, 'uKScale'), this.kScale);
      this._drawQuad();
      this._swapWet();

      this.wetFramesRemaining = 0;
      this.render();
    }

    setTemplate(templateId) {
      const gl = this.gl;
      this.templateId = templateId || 'blank';
      gl.bindTexture(gl.TEXTURE_2D, this.inkTex);
      if (this.templateId === 'blank' || !Aquarelle.Templates) {
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA8,
          2,
          2,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          new Uint8Array(16)
        );
      } else {
        const inkCanvas = Aquarelle.Templates.createInkCanvas(
          this.templateId,
          this.width,
          this.height
        );
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA8,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          inkCanvas
        );
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      }
      gl.bindTexture(gl.TEXTURE_2D, null);
      this.render(true);
    }

    render(showMask = true) {
      const gl = this.gl;
      const p = this.programs.composite;
      gl.useProgram(p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.width, this.height);

      this._bindTex(0, p, 'uDryK', this.layersA.dryK);
      this._bindTex(1, p, 'uDryS', this.layersA.dryS);
      this._bindTex(2, p, 'uWetK', this.layersA.wetK);
      this._bindTex(3, p, 'uWetS', this.layersA.wetS);
      this._bindTex(4, p, 'uState', this.layersA.state);
      this._bindTex(5, p, 'uPaper', this.paperTex);
      this._bindTex(6, p, 'uInk', this.inkTex);

      const tile = this._paperTileVec();
      gl.uniform1f(gl.getUniformLocation(p, 'uKScale'), this.kScale);
      gl.uniform2f(gl.getUniformLocation(p, 'uPaperTile'), tile[0], tile[1]);
      gl.uniform1f(
        gl.getUniformLocation(p, 'uPaperRelief'),
        this.paperMeta ? this.paperMeta.roughness : 0.58
      );
      gl.uniform1f(gl.getUniformLocation(p, 'uShowMask'), showMask ? 1.0 : 0.0);

      this._drawQuad();
    }

    // -----------------------------------------------------------------------
    // Fast GPU-to-GPU Undo / Redo Snapshots
    // -----------------------------------------------------------------------
    _cloneLayerSet(src) {
      const gl = this.gl;
      const dst = this._makeLayerSet();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.copyFbo);
      for (const key of ['wetK', 'wetS', 'state', 'dryK', 'dryS']) {
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, src[key], 0);
        gl.bindTexture(gl.TEXTURE_2D, dst[key]);
        gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, this.width, this.height);
      }
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return dst;
    }

    _disposeLayerSet(set) {
      const gl = this.gl;
      for (const key of ['wetK', 'wetS', 'state', 'dryK', 'dryS']) {
        if (set[key]) gl.deleteTexture(set[key]);
      }
    }

    _restoreLayerSet(snapshot) {
      const gl = this.gl;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.copyFbo);
      for (const key of ['wetK', 'wetS', 'state', 'dryK', 'dryS']) {
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, snapshot[key], 0);
        gl.bindTexture(gl.TEXTURE_2D, this.layersA[key]);
        gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, this.width, this.height);
      }
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    pushUndo() {
      this.undoStack.push({
        layers: this._cloneLayerSet(this.layersA),
        wetFrames: this.wetFramesRemaining,
        hasMask: this.hasMask,
      });
      while (this.undoStack.length > this.maxUndo) {
        const old = this.undoStack.shift();
        this._disposeLayerSet(old.layers);
      }
      while (this.redoStack.length > 0) {
        const old = this.redoStack.pop();
        this._disposeLayerSet(old.layers);
      }
    }

    canUndo() {
      return this.undoStack.length > 0;
    }

    canRedo() {
      return this.redoStack.length > 0;
    }

    undo() {
      if (!this.canUndo()) return false;
      this.redoStack.push({
        layers: this._cloneLayerSet(this.layersA),
        wetFrames: this.wetFramesRemaining,
        hasMask: this.hasMask,
      });
      const snap = this.undoStack.pop();
      this._restoreLayerSet(snap.layers);
      this.wetFramesRemaining = snap.wetFrames;
      this.hasMask = snap.hasMask;
      this._disposeLayerSet(snap.layers);
      this.render();
      return true;
    }

    redo() {
      if (!this.canRedo()) return false;
      this.undoStack.push({
        layers: this._cloneLayerSet(this.layersA),
        wetFrames: this.wetFramesRemaining,
        hasMask: this.hasMask,
      });
      const snap = this.redoStack.pop();
      this._restoreLayerSet(snap.layers);
      this.wetFramesRemaining = snap.wetFrames;
      this.hasMask = snap.hasMask;
      this._disposeLayerSet(snap.layers);
      this.render();
      return true;
    }

    exportPNG() {
      // Render cleanly without masking fluid overlay, capture, then restore view
      this.render(false);
      const url = this.canvas.toDataURL('image/png');
      this.render(true);
      return url;
    }

    resize(newWidth, newHeight) {
      if (newWidth === this.width && newHeight === this.height) return;
      const gl = this.gl;
      const oldW = this.width;
      const oldH = this.height;
      const oldA = this.layersA;
      const oldB = this.layersB;
      const oldTmp = this.tmpWet;

      while (this.undoStack.length) this._disposeLayerSet(this.undoStack.pop().layers);
      while (this.redoStack.length) this._disposeLayerSet(this.redoStack.pop().layers);

      this.width = newWidth;
      this.height = newHeight;
      this.canvas.width = newWidth;
      this.canvas.height = newHeight;

      this.layersA = this._makeLayerSet();
      this.layersB = this._makeLayerSet();
      this.tmpWet = {
        wetK: createTexture(gl, newWidth, newHeight, this.internalFormat, gl.RGBA, this.texType),
        wetS: createTexture(gl, newWidth, newHeight, this.internalFormat, gl.RGBA, this.texType),
        state: createTexture(gl, newWidth, newHeight, this.internalFormat, gl.RGBA, this.texType),
      };
      this.clearAll(false);

      // Preserve existing centered artwork without distortion
      const copyW = Math.min(oldW, newWidth);
      const copyH = Math.min(oldH, newHeight);
      const srcX = Math.floor((oldW - copyW) * 0.5);
      const srcY = Math.floor((oldH - copyH) * 0.5);
      const dstX = Math.floor((newWidth - copyW) * 0.5);
      const dstY = Math.floor((newHeight - copyH) * 0.5);

      gl.bindFramebuffer(gl.FRAMEBUFFER, this.copyFbo);
      for (const key of ['wetK', 'wetS', 'state', 'dryK', 'dryS']) {
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, oldA[key], 0);
        gl.bindTexture(gl.TEXTURE_2D, this.layersA[key]);
        gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, dstX, dstY, srcX, srcY, copyW, copyH);
      }
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);

      this._disposeLayerSet(oldA);
      this._disposeLayerSet(oldB);
      this._disposeLayerSet(oldTmp);
      this.setTemplate(this.templateId);
    }

    exportLayerData() {
      const gl = this.gl;
      const w = this.width;
      const h = this.height;
      const tmpTex = createTexture(gl, w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tmpTex, 0);
      gl.viewport(0, 0, w, h);

      const p = this.programs.packSum;
      gl.useProgram(p);
      gl.uniform1f(gl.getUniformLocation(p, 'uKScale'), this.kScale);

      this._bindTex(0, p, 'uDry', this.layersA.dryK);
      this._bindTex(1, p, 'uWet', this.layersA.wetK);
      this._drawQuad();
      const dryK = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, dryK);

      this._bindTex(0, p, 'uDry', this.layersA.dryS);
      this._bindTex(1, p, 'uWet', this.layersA.wetS);
      this._drawQuad();
      const dryS = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, dryS);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(fb);
      gl.deleteTexture(tmpTex);
      return { width: w, height: h, dryK, dryS };
    }

    async importLayerData(payload) {
      if (!payload) return false;
      this.clearAll(false);
      const gl = this.gl;

      let w = payload.width || this.width;
      let h = payload.height || this.height;
      let dryKBytes = payload.dryK;
      let drySBytes = payload.dryS;

      if (payload.type === 'image' && payload.dataUrl) {
        const img = await new Promise((resolve) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => resolve(null);
          el.src = payload.dataUrl;
        });
        if (!img) return false;
        w = this.width;
        h = this.height;
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const px = ctx.getImageData(0, 0, w, h).data;
        dryKBytes = new Uint8Array(w * h * 4);
        drySBytes = new Uint8Array(w * h * 4);
        for (let y = 0; y < h; y++) {
          const srcY = h - 1 - y; // flip Y for WebGL texture order
          for (let x = 0; x < w; x++) {
            const si = (srcY * w + x) * 4;
            const di = (y * w + x) * 4;
            const r = Math.max(0.015, Math.min(1, px[si] / 245));
            const g = Math.max(0.015, Math.min(1, px[si + 1] / 247));
            const b = Math.max(0.015, Math.min(1, px[si + 2] / 248));
            const amb = Math.min(r, g) * 0.72 + (r * 0.52 + g * 0.48) * 0.28;
            dryKBytes[di] = Math.min(255, Math.round((-0.52 * Math.log(b) / 6.0) * 255));
            dryKBytes[di + 1] = Math.min(255, Math.round((-0.52 * Math.log(g) / 6.0) * 255));
            dryKBytes[di + 2] = Math.min(255, Math.round((-0.52 * Math.log(amb) / 6.0) * 255));
            dryKBytes[di + 3] = Math.min(255, Math.round((-0.52 * Math.log(r) / 6.0) * 255));
            drySBytes[di] = 2;
            drySBytes[di + 1] = 2;
            drySBytes[di + 2] = 2;
            drySBytes[di + 3] = 2;
          }
        }
      }

      if (!dryKBytes || !drySBytes) return false;

      const srcK = createTexture(gl, w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, dryKBytes, false);
      const srcS = createTexture(gl, w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, drySBytes, false);

      const p = this.programs.unpackNorm;
      gl.useProgram(p);
      gl.uniform1f(gl.getUniformLocation(p, 'uKScale'), this.kScale);

      this._bindTargets([this.layersA.dryK]);
      this._bindTex(0, p, 'uSrc', srcK);
      this._drawQuad();

      this._bindTargets([this.layersA.dryS]);
      this._bindTex(0, p, 'uSrc', srcS);
      this._drawQuad();

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteTexture(srcK);
      gl.deleteTexture(srcS);

      this.hasPaint = true;
      this.render(true);
      return true;
    }
  }

  Aquarelle.WebGLSimulation = WebGLSimulation;
})(window);
