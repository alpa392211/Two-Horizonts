// Shared General-Relativistic geodesic raymarcher for Aurum, Viola, and Abyssus.
// Uses flat parameters and `out` variables for 100% portability across WebGL1/WebGL2 ANGLE drivers.

export const BLACK_HOLE_GLSL = /* glsl */ `
  float bhHash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float bhNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = bhHash21(i);
    float b = bhHash21(i + vec2(1.0, 0.0));
    float c = bhHash21(i + vec2(0.0, 1.0));
    float d = bhHash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float bhFbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * bhNoise(p);
      p = rot * p * 2.03;
      a *= 0.5;
    }
    return v;
  }

  // Aurum warm copper -> burnt amber -> luminous honey-gold -> blinding incandescent cream
  vec3 bhBlackbodyAmber(float heat) {
    vec3 cCopper = vec3(0.22, 0.044, 0.005);
    vec3 cAmber  = vec3(0.88, 0.31, 0.036);
    vec3 cGold   = vec3(1.48, 0.86, 0.23);
    vec3 cCream  = vec3(2.22, 1.80, 1.16);

    vec3 c = mix(cCopper, cAmber, smoothstep(0.03, 0.34, heat));
    c = mix(c, cGold, smoothstep(0.30, 0.82, heat));
    c = mix(c, cCream, smoothstep(0.76, 1.54, heat));
    return c;
  }

  // Viola warm twilight champagne-ivory palette (restrained below HDR white-out)
  vec3 bhBlackbodyViola(float heat) {
    vec3 cDust  = vec3(0.56, 0.46, 0.44);
    vec3 cWarm  = vec3(0.92, 0.80, 0.64);
    vec3 cCream = vec3(1.16, 1.05, 0.88);
    vec3 c = mix(cDust, cWarm, smoothstep(0.10, 0.62, heat));
    return mix(c, cCream, smoothstep(0.58, 1.24, heat));
  }

  // Interstellar Gargantua palette: silky smoky charcoal-slate outer wisps -> delicate warm
  // golden-amber mid-shoulder -> luminous pale champagne-gold -> incandescent creamy-white inner glow.
  vec3 bhBlackbodyNASA(float heat, float gShift) {
    vec3 cSlate  = vec3(0.22, 0.20, 0.21);
    vec3 cAmber  = vec3(0.92, 0.48, 0.16);
    vec3 cGold   = vec3(1.58, 1.24, 0.78);
    vec3 cCream  = vec3(2.14, 2.02, 1.76);
    vec3 cHotWht = vec3(2.35, 2.28, 2.12);

    float temp = heat * (0.72 + 0.36 * clamp(gShift, 0.55, 1.75));
    vec3 c = mix(cSlate, cAmber, smoothstep(0.03, 0.28, temp));
    c = mix(c, cGold, smoothstep(0.24, 0.68, temp));
    c = mix(c, cCream, smoothstep(0.62, 1.18, temp));
    c = mix(c, cHotWht, smoothstep(1.12, 1.75, temp) * 0.72);
    // Very subtle cool-ivory sheen on the brightest approaching inner crest (never harsh blue/red)
    float approachSheen = smoothstep(1.15, 1.72, gShift) * smoothstep(0.65, 1.35, heat);
    c = mix(c, vec3(2.16, 2.18, 2.26), approachSheen * 0.22);
    return c;
  }

  vec4 bhSampleDisk(
    vec3 pHit,
    vec3 rayVel,
    float uTime,
    float rIn,
    float rOut,
    float dopplerPow,
    float spinSpeed,
    float emissionGain,
    float paletteMode
  ) {
    float r = length(pHit.xz);
    if (r < rIn * 0.86 || r > rOut) return vec4(0.0);

    float outerEnv = smoothstep(rOut, rOut * 0.22, r);
    float radialFade = smoothstep(rIn * 0.86, rIn + (paletteMode > 1.5 ? 0.38 : 0.34), r)
                     * (paletteMode < 0.5 ? (outerEnv * sqrt(max(outerEnv, 0.0001))) : (paletteMode > 1.5 ? (outerEnv * outerEnv) : outerEnv));
    float innerDrop = exp(-(r - rIn) * (paletteMode > 1.5 ? 0.52 : 0.44));

    // Differential Keplerian rotation (inner fibers sweep faster)
    float phi = atan(pHit.z, pHit.x);
    float omega = spinSpeed / pow(max(r, 1.25), 1.35);
    float rotPhi = phi + (paletteMode > 1.5 ? 1.0 : -1.0) * uTime * omega;

    // Anisotropic logarithmic-spiral plasma fibers (high radial freq, smooth azimuthal flow)
    float logR = log(max(r, 1.0));
    float spiral = rotPhi + logR * (paletteMode < 0.5 ? 5.2 : 4.2);
    vec2 sp = vec2(cos(spiral), sin(spiral));

    float tex;
    if (paletteMode < 0.5) {
      // Aurum: ultra-silky, smoothly feathered gaseous plasma streams (no stark zebra stripes!)
      float fBroad = bhNoise(vec2(r * 0.95, 0.2) + sp * 0.55);
      float fSheet = bhFbm(vec2(r * 2.25 + fBroad * 0.72, 0.7) + sp * 0.82);
      float fFine  = bhFbm(vec2(r * 4.80 + fSheet * 0.75, 2.1) + sp * 1.05);
      // Gentle low-contrast flowing luminous fibers (subtle, liquid-smooth, never banded)
      float softFlow = 0.88 + 0.12 * sin(r * 6.8 + fBroad * 4.2 + sp.x * 1.35);
      float outerMist = smoothstep(rIn + 1.6, rOut * 0.82, r);
      float silk = mix(0.62, 1.34, fSheet * 0.58 + fFine * 0.42);
      tex = mix(silk * softFlow, mix(0.72, 1.16, fBroad * 0.6 + fSheet * 0.4), outerMist * 0.62);
    } else if (paletteMode < 1.5) {
      // Viola: ultra-smooth dreamy champagne plasma bands
      float fBroad = bhNoise(vec2(r * 1.20, 0.0) + sp * 0.50);
      float fFiber = bhFbm(vec2(r * 3.1 + fBroad * 0.50, 0.9) + sp * 0.85);
      tex = mix(0.68, 1.24, fFiber);
    } else {
      // Abyssus (Interstellar Gargantua): silky luminous creamy inner disk transitioning outward
      // into delicate smoky charcoal-slate & warm golden-amber wispy outer clouds (zero zebra bands!)
      float fBroad  = bhNoise(vec2(r * 0.85, 0.3) + sp * 0.52);
      float fCloudA = bhFbm(vec2(r * 1.95 + fBroad * 0.75, 0.6) + sp * 0.78);
      float fCloudB = bhFbm(vec2(r * 4.10 + fCloudA * 0.85, 2.2) + sp * 1.05);
      float softFlow = 0.90 + 0.10 * sin(r * 5.8 + fBroad * 3.8 + sp.x * 1.15);
      float outerWisp = smoothstep(rIn + 1.8, rOut * 0.78, r);
      float innerSilk = mix(0.76, 1.28, fCloudA * 0.62 + fCloudB * 0.38) * softFlow;
      float smokyTail = smoothstep(0.22, 0.82, fCloudA * 0.58 + fCloudB * 0.42) * 1.12;
      tex = mix(innerSilk, smokyTail, outerWisp * 0.68);
    }

    // Relativistic Doppler beaming
    // Aurum/Viola look from -Z toward +Z; Abyssus looks from +Z toward -Z.
    // Orient tangent so approaching side is LEFT in both Aurum and Abyssus (matching orbital particles).
    vec3 tangent = (paletteMode > 1.5)
      ? normalize(vec3(pHit.z, 0.0, -pHit.x))
      : normalize(vec3(-pHit.z, 0.0, pHit.x));
    float beta = clamp(0.44 * sqrt(rIn / max(r, rIn)), 0.04, 0.50);
    float cosTheta = dot(normalize(rayVel), tangent);
    float gammaInv = sqrt(max(1.0 - beta * beta, 0.05));
    float g = gammaInv / max(1.0 + beta * cosTheta, 0.28);
    float doppler = pow(clamp(g, 0.30, 2.38), dopplerPow);

    float rawDensity = radialFade * (0.42 + 0.96 * innerDrop) * tex;
    float intensity = rawDensity * doppler * emissionGain;
    float softInt = intensity / (1.0 + 0.16 * intensity);

    vec3 emit;
    if (paletteMode < 0.5) {
      emit = bhBlackbodyAmber(softInt) * softInt;
    } else if (paletteMode < 1.5) {
      emit = bhBlackbodyViola(softInt) * softInt;
    } else {
      emit = bhBlackbodyNASA(softInt, g) * softInt;
    }

    float alpha = clamp(rawDensity * (0.58 + 0.32 * innerDrop), 0.0, 0.95);
    return vec4(emit, alpha);
  }

  void traceBlackHole(
    vec3 startPos,
    vec3 startDir,
    float uTime,
    float rIn,
    float rOut,
    float dopplerPow,
    float kerrA,
    float spinSpeed,
    float emissionGain,
    float diskThick,
    float lensingBoost,
    float paletteMode,
    out vec3 outColor,
    out float outTrans,
    out bool outSwallowed,
    out float outMinR,
    out vec3 outVel
  ) {
    vec3 pos = startPos;
    vec3 vel = normalize(startDir);
    outColor = vec3(0.0);
    outTrans = 1.0;
    outSwallowed = false;
    outMinR = 999.0;

    float bVec = length(cross(pos, vel));
    float enterBound = max(rOut + 4.8, 15.0);
    float maxExit = max(length(startPos) + 3.0, rOut + 7.5);
    float lastR = length(pos);

    if (bVec < enterBound) {
      float bDot = dot(pos, vel);
      float curR2 = dot(pos, pos);
      if (curR2 > enterBound * enterBound) {
        float disc = bDot * bDot - (curR2 - enterBound * enterBound);
        if (disc > 0.0) {
          float tEnter = -bDot - sqrt(disc);
          if (tEnter > 0.0) pos += vel * tEnter;
        }
      }

      vec3 spinAxis = (paletteMode > 1.5) ? vec3(0.0, 1.0, 0.0) : vec3(0.0, -1.0, 0.0);
      int crossings = 0;

      // 116-step RK2 geodesic integrator with balanced planeProx so grazing equatorial rays
      // NEVER exhaust steps in front of the event horizon (eliminates false lower-ring artifacts).
      for (int i = 0; i < 116; i++) {
        float r2 = dot(pos, pos);
        float r = sqrt(r2);
        lastR = r;
        outMinR = min(outMinR, r);

        if (r < 1.24) {
          outSwallowed = true;
          break;
        }
        if (r > maxExit && dot(pos, vel) > 0.0) {
          break;
        }

        float planeProx = (r < rOut + 1.5) ? clamp(abs(pos.y) * 1.15, 0.42, 1.0) : 1.0;
        float sphereProx = (r < 3.4) ? 0.65 : 1.0;
        float dt = clamp(r * 0.088 * planeProx * sphereProx, 0.052, 0.66);

        vec3 prevPos = pos;
        vec3 prevVel = vel;

        vec3 hVec = cross(pos, vel);
        float h2 = dot(hVec, hVec);
        float invR5 = 1.0 / max(r2 * r2 * r, 0.001);
        vec3 acc = -1.5 * lensingBoost * h2 * pos * invR5;
        if (kerrA > 0.001) {
          acc += kerrA * cross(spinAxis, vel) / max(r2 * r, 0.001);
        }

        vec3 midPos = pos + vel * (0.5 * dt);
        vec3 midVel = normalize(vel + acc * (0.5 * dt));
        float mr2 = dot(midPos, midPos);
        float mr = sqrt(mr2);
        vec3 mhVec = cross(midPos, midVel);
        float mh2 = dot(mhVec, mhVec);
        float invMR5 = 1.0 / max(mr2 * mr2 * mr, 0.001);
        vec3 midAcc = -1.5 * lensingBoost * mh2 * midPos * invMR5;
        if (kerrA > 0.001) {
          midAcc += kerrA * cross(spinAxis, midVel) / max(mr2 * mr, 0.001);
        }

        pos = prevPos + midVel * dt;
        vel = normalize(prevVel + midAcc * dt);

        if (prevPos.y * pos.y <= 0.0 && crossings < 3) {
          float denom = abs(prevPos.y) + abs(pos.y);
          float frac = (denom > 1e-5) ? (abs(prevPos.y) / denom) : 0.5;
          vec3 pHit = mix(prevPos, pos, frac);
          vec4 dSample = bhSampleDisk(
            pHit, vel, uTime, rIn, rOut, dopplerPow, spinSpeed, emissionGain, paletteMode
          );
          if (dSample.a > 0.001) {
            float orderBoost = (crossings == 0)
              ? 1.0
              : (crossings == 1 ? (paletteMode > 1.5 ? 0.94 : 0.90) : (paletteMode > 1.5 ? 0.55 : 0.72));
            outColor += outTrans * dSample.rgb * orderBoost;
            outTrans *= (1.0 - dSample.a * 0.94);
          }
          crossings++;
        }

        float thick = diskThick * (0.65 + 0.020 * r);
        if (abs(pos.y) < thick && r > rIn * 1.04 && r < rOut * 0.90) {
          float yNorm = abs(pos.y) / max(thick * 0.48, 0.01);
          float yFade = exp(-(yNorm * yNorm));
          vec4 corona = bhSampleDisk(
            vec3(pos.x, 0.0, pos.z), vel, uTime, rIn, rOut, dopplerPow, spinSpeed, emissionGain * 0.85, paletteMode
          );
          float stepA = corona.a * yFade * 0.14 * dt;
          outColor += outTrans * corona.rgb * yFade * 0.15 * dt;
          outTrans *= (1.0 - clamp(stepA, 0.0, 0.34));
        }

        // Keep the ISCO dark gap ultra-clean in Gargantua mode (zero haze inside the shadow gap)
        if (paletteMode > 1.5 && abs(pos.y) < 0.04 && r > 2.25 && r < rIn) {
          float wPhi = atan(pos.z, pos.x) + uTime * 2.1 + log(max(r, 1.0)) * 4.8;
          float wBase = max(0.5 + 0.5 * sin(wPhi * 2.0 + bhNoise(vec2(r * 3.0, wPhi)) * 2.0), 0.0);
          float wisp = wBase * wBase * wBase * wBase;
          float gapFade = smoothstep(2.25, 2.52, r) * smoothstep(rIn, rIn - 0.16, r);
          outColor += outTrans * vec3(1.35, 1.18, 0.92) * wisp * gapFade * 0.045 * dt;
        }

        if (outTrans < 0.014) break;
      }

      // Physical capture guard: any inward-moving ray trapped inside the photon sphere cannot escape
      if (!outSwallowed && lastR < 1.62 && dot(pos, vel) < 0.0) {
        outSwallowed = true;
      }
    }

    outVel = vel;
  }
`;
