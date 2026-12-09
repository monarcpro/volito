/**
 * Media in programs: pictures, footage and audio by name, with colour grades, effects, keys and mattes.
 *
 * This is runtime code (it runs in the program's sandbox, in Node and in the browser alike), added to the engine's
 * runtime by src/engine.ts. It never touches a file: a frame's markup names the media it shows,
 *
 *   <image data-volito-media="clip" data-volito-t="3.2" data-volito-size="1920,1080" x="0" y="0" width="1920" height="1080" …/>
 *
 * and the host (the Node renderer, the browser player) fills in the pixels of that picture at that source time.
 * Audio leaves a mark in the frame's defs (<g data-volito-audio="music" data-t="12.4" data-v="0.8" …/>) and the
 * host mixes what every frame asked for into the soundtrack. The host also says what each name is, in the
 * program's data (`__media`: kind, size, length, frame rate, whether it has sound and alpha), so a program can
 * lay footage out by its shape and play it from any point.
 *
 * Colour grades and effects are SVG filters written here, so they look the same wherever the frame is drawn; a
 * LUT, pixelation and the automatic cut-out of a subject need the host (they are marked on the picture).
 */

/** The names of the built-in grades (grade: "film", or { preset: "film", exposure: 0.2 }). */
export const GRADE_PRESETS = ["teal-orange", "warm", "cool", "film", "vintage", "noir", "mono", "sepia", "bleach", "vivid", "matte", "night", "sunset", "neon", "brand"] as const;

/** What each built-in grade looks like, for help text and agents. */
export const GRADE_NOTES: Record<(typeof GRADE_PRESETS)[number], string> = {
  "teal-orange": "the blockbuster look: teal shadows, warm skin, more contrast",
  warm: "golden light: warmer white balance, a touch more colour",
  cool: "blue hour: cooler white balance, a little less colour",
  film: "a print film: gentle S-curve, lifted blacks, warm highlights",
  vintage: "an old print: faded, warm, sepia-washed, softer contrast",
  noir: "black and white with deep blacks and hard contrast",
  mono: "black and white, as it was lit",
  sepia: "brown-toned monochrome",
  bleach: "bleach bypass: desaturated, hard, metallic",
  vivid: "punchy: vibrance and contrast up, skin kept natural",
  matte: "flat and soft: blacks lifted to grey, contrast down",
  night: "day for night: darker, cooler, desaturated",
  sunset: "late sun: warm, magenta-leaning, highlights held back",
  neon: "cyberpunk: magenta and cyan, high contrast and colour",
  brand: "a duotone in the brand's own colours (ink to accent)",
};

/** The effects a picture or a layer takes (fx: ["grain", { blur: 6 }, "vignette(0.6)"]), each with its default amount. */
export const EFFECTS = {
  blur: "Gaussian blur, radius px (8)",
  sharpen: "unsharp mask, strength 0–2 (0.6)",
  bloom: "highlights glow, strength 0–2 (0.6); threshold 0–1 (0.62), radius px (24)",
  glow: "same as bloom",
  grain: "film grain that moves every frame, strength 0–1 (0.35); size (1), seed",
  noise: "same as grain",
  rgbSplit: "chromatic aberration, offset px (6); angle degrees (0)",
  chroma: "same as rgbSplit",
  glitch: "displaced bands and split colour that change every few frames, strength 0–1 (0.5); seed",
  halftone: "printed dots, cell px (10); angle (45), color: true keeps colour",
  dither: "ordered 1-bit dither, cell px (3)",
  posterize: "colour levels per channel (5)",
  pixelate: "blocks of px (16) — pictures only (the host draws the picture small)",
  vignette: "darkened edges, strength 0–1 (0.5); softness 0–1 (0.5), color",
  scanlines: "CRT lines, strength 0–1 (0.35); size px (4)",
  wash: "a colour laid over it, amount 0–1 (0.25); color (the accent), mode (soft-light)",
} as const;

export type EffectName = keyof typeof EFFECTS;

/**
 * The runtime code: defined inside the engine's make(env, t), before the $ object is returned. It reads env, t,
 * W, H, c, warnings, uid, def, clamp, num, fx, fx3, esc, rect, join, hexRgb and MMSHIFT (the scene clock), and
 * defines mmImage, mmVideo, mmAudio, mmLayer and mediaInfo, which become $.image, $.video, $.audio, $.layer and
 * $.mediaInfo.
 */
export const MEDIA_RUNTIME = String.raw`
    // ———————— media (Volito): pictures, footage and audio by name ————————
    var MMINFO = env.data && env.data.__media && typeof env.data.__media === "object" ? env.data.__media : null;
    var mmN = function (v, d) { v = Number(v); return isFinite(v) ? v : d; };
    var mm4 = function (v) { return num(v, 4); };
    // source times keep 6 decimals: the host floors t × fps, and 4 decimals can land a frame early
    var mm6 = function (v) { return num(v, 6); };
    var mmWarn = function (m) { m = String(m); if (warnings.indexOf(m) < 0) warnings.push(m); };
    var mmHeard = {}, mmFilters = {};
    /** What a name is: { id, kind: "image" | "video" | "audio", width, height, duration, fps, audio, alpha }, or null. */
    var mediaInfo = function (id) {
      var m = MMINFO && MMINFO[id];
      if (!m) return null;
      return { id: String(id), kind: m.k, width: m.w || 0, height: m.h || 0, duration: m.d || 0, fps: m.f || 0, audio: !!m.a, alpha: !!m.al };
    };
    /**
     * Where a piece of media is at this frame. Its clock is the scene's (the program's outside D.scenes): it starts
     * playing at o.from, from o.start in the source, at o.rate, and stops at o.end (holding its last frame) unless
     * it loops; o.time sets the source time outright (silent). Before o.from it holds its first frame, silent.
     * t: the source time heard; pt: the source time of the frame shown (the end is not in the clip: held at its end,
     * it shows the last frame before it, and played backwards each frame is the one before the time heard).
     * on: whether it is playing (sound is heard only then).
     */
    var mmTiming = function (m, o) {
      var fps = m.f > 0 ? m.f : 30, len = m.d > 0 ? m.d : Infinity;
      var last = function (v) { return isFinite(len) ? Math.max(0, Math.min(v, len - 0.5 / fps)) : Math.max(0, v); };
      // time: the source time outright, a still or a remap of your own; it plays no sound
      if (o.time != null && isFinite(o.time)) { var tt = last(Number(o.time)); return { t: tt, pt: tt, on: false, local: 0, rate: 1, left: Infinity, into: 0, turn: Infinity }; }
      var rate = mmN(o.rate, 1);
      if (!(rate > 0)) rate = 1;
      rate = Math.max(0.0625, Math.min(16, rate));
      var start = Math.max(0, mmN(o.start, 0));
      var end = o.end != null && isFinite(o.end) ? Math.min(Number(o.end), len) : len;
      if (!(end > start)) end = len > start ? len : Infinity;
      var clock = t - MMSHIFT, local = clock - mmN(o.from, 0), half = 0.5 / fps;
      var inside = function (v) { return Math.max(start, Math.min(v, end - half)); };
      var until = o.until != null && isFinite(o.until) ? Number(o.until) - clock : Infinity;
      if (local < 0) return { t: last(o.reverse ? end : start), pt: last(o.reverse ? inside(end - half) : start), on: false, local: local, rate: rate, left: Infinity, into: 0, turn: Infinity };
      var span = end - start, run = local * rate, pos = run, on = until > 0, left = until;
      // (turns counted with a little give: 1.8 % 0.6 is 0.5999… in floating point, not the 0 it should be)
      if (o.loop && isFinite(span) && span > 0) pos = Math.max(0, run - Math.floor(run / span + 1e-9) * span);
      else if (run >= span - 1e-9) { pos = span; on = false; }
      else left = Math.min(left, (span - run) / rate);
      // into: seconds since this turn began; turn: seconds until it ends (a loop goes round, a clip runs out)
      var heard = o.reverse ? end - pos : start + pos;
      var shown = o.reverse ? inside(end - pos - half) : pos >= span ? inside(end - half) : heard;
      return { t: last(heard), pt: last(shown), on: on, local: local, rate: rate, left: left, into: pos / rate, turn: isFinite(span) ? (span - pos) / rate : Infinity };
    };
    /** Leave a mark for the host's mix: this name, at this source time, this loud, this frame. */
    var mmHear = function (id, kind, tm, o) {
      if (!tm.on || o.muted) return;
      var vol = typeof o.volume === "function" ? Number(o.volume(Math.max(0, tm.local))) : mmN(o.volume, 1);
      if (!isFinite(vol)) vol = 1;
      vol = Math.max(0, Math.min(4, vol));
      var fi = mmN(o.fadeIn, 0), fo = mmN(o.fadeOut, 0);
      if (fi > 0) vol *= clamp(tm.local / fi);
      if (fo > 0 && isFinite(tm.left)) vol *= clamp(tm.left / fo);
      if (!(vol > 0.0001)) return;
      var key = kind + ":" + id + "|" + mm4(mmN(o.from, 0) + MMSHIFT) + "|" + mm4(mmN(o.start, 0)) + "|" + mm4(tm.rate) + (o.reverse ? "|r" : "");
      if (mmHeard[key + "@" + mm4(tm.t)]) return;
      mmHeard[key + "@" + mm4(tm.t)] = 1;
      var pitch = mmN(o.pitch, 0);
      var stop = Math.max(0, Math.min(tm.left, tm.turn));
      def('<g data-volito-audio="' + esc(id) + '" data-k="' + esc(key) + '" data-t="' + mm6(tm.t) + '" data-i="' + mm6(tm.into) + '"' + (isFinite(stop) ? ' data-l="' + mm6(stop) + '"' : "") + ' data-v="' + num(vol, 4) + '" data-r="' + mm4(tm.rate) + '"' + (pitch ? ' data-p="' + num(Math.max(-24, Math.min(24, pitch)), 3) + '"' : "") + (o.reverse ? ' data-rev="1"' : "") + "/>");
    };

    // ———— colour: grades ————
    var MM_GRADES = {
      "teal-orange": { contrast: 0.2, saturation: 0.15, lift: [-0.06, 0.01, 0.05], gain: [1.08, 1, 0.88] },
      warm: { temperature: 0.5, tint: 0.05, saturation: 0.06 },
      cool: { temperature: -0.5, tint: -0.03, saturation: -0.06 },
      film: { contrast: 0.22, fade: 0.3, saturation: -0.12, lift: [0, 0.015, 0.035], gain: [1.04, 1, 0.94] },
      vintage: { fade: 0.45, sepia: 0.25, contrast: -0.12, temperature: 0.2, saturation: -0.25 },
      noir: { mono: 1, contrast: 0.55, blacks: -0.15 },
      mono: { mono: 1 },
      sepia: { sepia: 0.85, contrast: 0.05 },
      bleach: { saturation: -0.55, contrast: 0.45, fade: 0.05 },
      vivid: { vibrance: 0.55, contrast: 0.15, saturation: 0.08 },
      matte: { fade: 0.55, contrast: -0.08, saturation: -0.05 },
      night: { exposure: -0.9, temperature: -0.55, saturation: -0.35, contrast: 0.1, tint: -0.04 },
      sunset: { temperature: 0.5, tint: 0.14, saturation: 0.15, highlights: -0.15 },
      neon: { tint: 0.32, temperature: -0.22, contrast: 0.3, saturation: 0.35 },
      brand: { brand: true }
    };
    /** A grade as given (a preset name, or an object with an optional preset under its own values), whole. */
    var mmGradeOf = function (g) {
      if (g == null || g === false) return null;
      if (typeof g === "string") g = { preset: g };
      if (typeof g !== "object") return null;
      var out = {}, k;
      if (g.preset != null) {
        var p = MM_GRADES[String(g.preset)];
        if (!p) mmWarn('grade: no preset "' + g.preset + '" — the presets are ' + Object.keys(MM_GRADES).join(", "));
        else for (k in p) out[k] = p[k];
      }
      for (k in g) if (k !== "preset") out[k] = g[k];
      if (out.brand) { if (!out.duotone) out.duotone = [c.ink, c.accent]; delete out.brand; }
      return out;
    };
    var mm3 = function (v, d) { if (Array.isArray(v)) return [mmN(v[0], d), mmN(v[1], d), mmN(v[2], d)]; var n = mmN(v, d); return [n, n, n]; };
    /** A monotone curve through [[x, y], …] (0–1): what a curves panel draws. */
    var mmCurve = function (pts) {
      if (!Array.isArray(pts)) return null;
      var p = pts.filter(function (q) { return Array.isArray(q) && isFinite(q[0]) && isFinite(q[1]); }).map(function (q) { return [clamp(Number(q[0])), clamp(Number(q[1]))]; }).sort(function (a, b) { return a[0] - b[0]; });
      if (p.length < 2) return null;
      if (p[0][0] > 0) p.unshift([0, p[0][1]]);
      if (p[p.length - 1][0] < 1) p.push([1, p[p.length - 1][1]]);
      var n = p.length, d = [], m = [];
      for (var i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / Math.max(1e-6, p[i + 1][0] - p[i][0]));
      m[0] = d[0]; m[n - 1] = d[n - 2];
      for (i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
      for (i = 0; i < n - 1; i++) {
        if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
        var a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
        if (s > 9) { var k2 = 3 / Math.sqrt(s); m[i] = k2 * a * d[i]; m[i + 1] = k2 * b * d[i]; }
      }
      return function (x) {
        var j = 0;
        while (j < n - 2 && x > p[j + 1][0]) j++;
        var h = p[j + 1][0] - p[j][0];
        if (h <= 0) return p[j][1];
        var u = (x - p[j][0]) / h, u2 = u * u, u3 = u2 * u;
        return (2 * u3 - 3 * u2 + 1) * p[j][1] + (u3 - 2 * u2 + u) * h * m[j] + (-2 * u3 + 3 * u2) * p[j + 1][1] + (u3 - u2) * h * m[j + 1];
      };
    };
    var MM_TONE_KEYS = ["exposure", "temperature", "tint", "contrast", "brightness", "highlights", "shadows", "whites", "blacks", "fade", "lift", "gamma", "gain", "levels", "curves"];
    /** The grade's per-channel tone curves (white balance, exposure, levels, lift/gamma/gain, contrast, curves, fade) as three tables; null when flat. */
    var mmToneTables = function (g) {
      var any = false;
      MM_TONE_KEYS.forEach(function (k) { if (g[k] != null && g[k] !== 0 && g[k] !== false) any = true; });
      if (!any) return null;
      var ex = Math.pow(2, Math.max(-6, Math.min(6, mmN(g.exposure, 0))));
      var temp = clamp(mmN(g.temperature, 0), -1, 1), tint = clamp(mmN(g.tint, 0), -1, 1);
      var wb = [1 + 0.3 * temp + 0.06 * tint, 1 - 0.18 * tint, 1 - 0.3 * temp + 0.06 * tint];
      var conK = Math.pow(3, clamp(mmN(g.contrast, 0), -1, 1)), bri = clamp(mmN(g.brightness, 0), -1, 1);
      var hl = clamp(mmN(g.highlights, 0), -1, 1), sh = clamp(mmN(g.shadows, 0), -1, 1);
      var bp = -0.2 * clamp(mmN(g.blacks, 0), -1, 1), wp = 1 - 0.2 * clamp(mmN(g.whites, 0), -1, 1);
      var fade = clamp(mmN(g.fade, 0)), lift = mm3(g.lift, 0), gam = mm3(g.gamma, 1), gain = mm3(g.gain, 1);
      var lv = g.levels && typeof g.levels === "object" ? g.levels : null;
      var u255 = function (v, d) { v = mmN(v, d); return v > 1 ? v / 255 : v; };
      var inB = lv && Array.isArray(lv["in"]) ? u255(lv["in"][0], 0) : 0, inW = lv && Array.isArray(lv["in"]) ? u255(lv["in"][1], 1) : 1;
      var outB = lv && Array.isArray(lv.out) ? u255(lv.out[0], 0) : 0, outW = lv && Array.isArray(lv.out) ? u255(lv.out[1], 1) : 1;
      var lg = lv ? Math.max(0.05, mmN(lv.gamma, 1)) : 1;
      var cv = g.curves || null;
      var master = mmCurve(Array.isArray(cv) ? cv : cv && (cv.rgb || cv.all || cv.master));
      var chan = [mmCurve(cv && cv.r), mmCurve(cv && cv.g), mmCurve(cv && cv.b)];
      var f = function (x, ch) {
        var v = Math.pow(x, 2.2) * ex * wb[ch];
        v = Math.pow(clamp(v), 1 / 2.2);
        if (lv) v = outB + Math.pow(clamp((v - inB) / Math.max(1e-4, inW - inB)), 1 / lg) * (outW - outB);
        v = clamp((v - bp) / Math.max(1e-4, wp - bp));
        v = gain[ch] * (v + lift[ch] * (1 - v));
        v = Math.pow(clamp(v), 1 / Math.max(0.05, gam[ch]));
        if (bri) v = Math.pow(v, Math.pow(2, -bri));
        if (sh || hl) v = clamp(v + 1.69 * sh * v * (1 - v) * (1 - v) + 1.69 * hl * v * v * (1 - v));
        if (conK !== 1) v = v < 0.5 ? 0.5 * Math.pow(2 * v, conK) : 1 - 0.5 * Math.pow(2 * (1 - v), conK);
        if (master) v = master(clamp(v));
        if (chan[ch]) v = chan[ch](clamp(v));
        if (fade) v = 0.1 * fade + clamp(v) * (1 - 0.16 * fade);
        return clamp(v);
      };
      var out = [[], [], []];
      for (var i = 0; i < 64; i++) for (var ch = 0; ch < 3; ch++) out[ch].push(num(f(i / 63, ch), 4));
      return out;
    };
    // ———— colour: matrices ————
    var MM_I = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];
    var mmMul = function (A, B) { // A after B, both 4 × 5 (the fifth column an offset)
      var R = [];
      for (var r = 0; r < 4; r++) {
        for (var col = 0; col < 5; col++) {
          var s = col === 4 ? A[r * 5 + 4] : 0;
          for (var k = 0; k < 4; k++) s += A[r * 5 + k] * B[k * 5 + col];
          R.push(s);
        }
      }
      return R;
    };
    var mmLerpM = function (M, a) { return MM_I.map(function (v, i) { return v + (M[i] - v) * a; }); };
    var MM_LUMA = [0.2126, 0.7152, 0.0722, 0, 0, 0.2126, 0.7152, 0.0722, 0, 0, 0.2126, 0.7152, 0.0722, 0, 0, 0, 0, 0, 1, 0];
    /** The grade's colour as one matrix (channel mixer, saturation, hue, sepia, mono, invert); null when it changes nothing. */
    var mmMatrix = function (g) {
      var M = MM_I.slice(), used = false;
      var after = function (A) { M = mmMul(A, M); used = true; };
      if (Array.isArray(g.mixer) && g.mixer.length === 3) {
        var x = g.mixer.map(function (row) { return mm3(row, 0); });
        after([x[0][0], x[0][1], x[0][2], 0, 0, x[1][0], x[1][1], x[1][2], 0, 0, x[2][0], x[2][1], x[2][2], 0, 0, 0, 0, 0, 1, 0]);
      }
      var sat = mmN(g.saturation, 0) + (mmN(g.vibrance, 0) < 0 ? 0.6 * mmN(g.vibrance, 0) : 0);
      if (sat) {
        var s = Math.max(0, 1 + Math.max(-1, Math.min(3, sat)));
        after([0.2126 + 0.7874 * s, 0.7152 - 0.7152 * s, 0.0722 - 0.0722 * s, 0, 0, 0.2126 - 0.2126 * s, 0.7152 + 0.2848 * s, 0.0722 - 0.0722 * s, 0, 0, 0.2126 - 0.2126 * s, 0.7152 - 0.7152 * s, 0.0722 + 0.9278 * s, 0, 0, 0, 0, 0, 1, 0]);
      }
      var hue = mmN(g.hue, 0);
      if (hue) {
        var a = (hue * Math.PI) / 180, cs = Math.cos(a), sn = Math.sin(a);
        after([0.213 + cs * 0.787 - sn * 0.213, 0.715 - cs * 0.715 - sn * 0.715, 0.072 - cs * 0.072 + sn * 0.928, 0, 0,
          0.213 - cs * 0.213 + sn * 0.143, 0.715 + cs * 0.285 + sn * 0.14, 0.072 - cs * 0.072 - sn * 0.283, 0, 0,
          0.213 - cs * 0.213 - sn * 0.787, 0.715 - cs * 0.715 + sn * 0.715, 0.072 + cs * 0.928 + sn * 0.072, 0, 0, 0, 0, 0, 1, 0]);
      }
      var sep = clamp(mmN(g.sepia === true ? 1 : g.sepia, 0));
      if (sep) after(mmLerpM([0.393, 0.769, 0.189, 0, 0, 0.349, 0.686, 0.168, 0, 0, 0.272, 0.534, 0.131, 0, 0, 0, 0, 0, 1, 0], sep));
      var mono = clamp(mmN(g.mono === true ? 1 : g.mono, 0));
      if (mono) after(mmLerpM(MM_LUMA, mono));
      var inv = clamp(mmN(g.invert === true ? 1 : g.invert, 0));
      if (inv) after(mmLerpM([-1, 0, 0, 0, 1, 0, -1, 0, 0, 1, 0, 0, -1, 0, 1, 0, 0, 0, 1, 0], inv));
      return used ? M.map(function (v) { return num(v, 5); }).join(" ") : null;
    };
    var MM_HUES = { red: 0, orange: 30, yellow: 60, lime: 90, green: 120, teal: 165, cyan: 180, sky: 205, blue: 235, purple: 275, magenta: 300, pink: 330 };
    var mmHueOf = function (h) {
      if (typeof h === "number") return h;
      if (MM_HUES[h] !== undefined) return MM_HUES[h];
      var rgb = hexRgb(h);
      if (!rgb) return 0;
      var r = rgb[0] / 255, g2 = rgb[1] / 255, b = rgb[2] / 255, mx = Math.max(r, g2, b), mn = Math.min(r, g2, b), d = mx - mn;
      if (d === 0) return 0;
      var hh = mx === r ? ((g2 - b) / d) % 6 : mx === g2 ? (b - r) / d + 2 : (r - g2) / d + 4;
      return (hh * 60 + 360) % 360;
    };
    var mmRgb01 = function (col) { var x = hexRgb(col); return x ? [x[0] / 255, x[1] / 255, x[2] / 255] : null; };

    // ———— effects ————
    var MM_FX = { blur: 8, sharpen: 0.6, bloom: 0.6, glow: 0.6, grain: 0.35, noise: 0.35, rgbSplit: 6, chroma: 6, glitch: 0.5, halftone: 10, dither: 3, posterize: 5, pixelate: 16, vignette: 0.5, scanlines: 0.35, wash: 0.25 };
    /** Effects as given — "grain", "blur(6)", { blur: 6 }, { type: "vignette", amount: 0.6, softness: 0.3 } — in order. */
    var mmFxList = function (list) {
      if (list == null || list === false) return [];
      if (!Array.isArray(list)) list = [list];
      var out = [];
      list.forEach(function (it) {
        if (it == null || it === false) return;
        var type = null, amount, o2 = {};
        if (typeof it === "string") {
          var mt = /^\s*([A-Za-z]+)\s*(?:\(\s*([^)]*)\))?\s*$/.exec(it);
          if (mt) { type = mt[1]; if (mt[2]) amount = Number(mt[2].split(",")[0]); }
        } else if (typeof it === "object") {
          for (var k in it) o2[k] = it[k];
          type = it.type;
          amount = it.amount;
          if (!type) for (k in it) if (MM_FX[k] !== undefined) { type = k; amount = it[k]; break; }
        }
        if (!type || MM_FX[type] === undefined) { mmWarn("fx: no effect " + JSON.stringify(typeof it === "string" ? it : type || it) + " — the effects are " + Object.keys(MM_FX).join(", ")); return; }
        if (amount === true || amount == null || !isFinite(amount)) amount = MM_FX[type];
        o2.type = type;
        o2.amount = Number(amount);
        out.push(o2);
      });
      return out;
    };
    /**
     * A look — key, grade, effects — as one SVG filter over box b, and what is drawn over it (vignette, scanlines,
     * a wash of colour). Filters are made once per frame for each look.
     */
    var mmLook = function (o, b, picture) {
      var prims = [], over = "", n = 0, last = "SourceGraphic", margin = 0, px = 0, late = [];
      var step = function (m) { var r = "m" + (++n); prims.push(m.split("{in}").join(last).split("{out}").join(r)); last = r; return r; };
      var nm = function (base) { return base + (++n); };
      var ch = function (s) { return '<feFuncR type="' + s + '<feFuncG type="' + s + '<feFuncB type="' + s; };
      // a chroma key: the screen's colour made transparent, its spill pulled out of the edges
      if (o.key) {
        var ky = typeof o.key === "object" ? o.key : { color: o.key };
        var kc = ky.color === "blue" ? [0, 0, 1] : ky.color === "green" || ky.color == null || ky.color === true ? [0, 1, 0] : mmRgb01(ky.color) || [0, 1, 0];
        var kk = kc[0] >= kc[1] && kc[0] >= kc[2] ? 0 : kc[2] > kc[1] ? 2 : 1;
        var others = [0, 1, 2].filter(function (i) { return i !== kk; });
        var sel = function (i) { var r = [0, 0, 0, 0, 0]; r[i] = 1; var row = r.join(" "); return row + "  " + row + "  " + row + "  0 0 0 1 0"; };
        var th = Math.max(0, mmN(ky.threshold, 0.08)), soft = Math.max(0.01, mmN(ky.softness, 0.16)), src = last;
        var a1 = nm("k"), a2 = nm("k"), mx = nm("k"), al = nm("k"), am = nm("k");
        prims.push('<feColorMatrix in="' + src + '" type="matrix" values="' + sel(others[0]) + '" result="' + a1 + '"/>');
        prims.push('<feColorMatrix in="' + src + '" type="matrix" values="' + sel(others[1]) + '" result="' + a2 + '"/>');
        prims.push('<feBlend in="' + a1 + '" in2="' + a2 + '" mode="lighten" result="' + mx + '"/>');
        prims.push('<feComposite in="' + src + '" in2="' + mx + '" operator="arithmetic" k1="0" k2="' + num(-1 / soft, 4) + '" k3="' + num(1 / soft, 4) + '" k4="' + num(1 + th / soft, 4) + '" result="' + al + '"/>');
        var arow = [0, 0, 0, 0, 0]; arow[kk] = 1;
        prims.push('<feColorMatrix in="' + al + '" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ' + arow.join(" ") + '" result="' + am + '"/>');
        var spill = clamp(mmN(ky.spill, 1)), kept = src;
        if (spill > 0) {
          // the key channel capped at the larger of the other two (that is all spill is), the others left as they are
          var cap = nm("k"), dsp = nm("k"), crow = [0, 0, 0, 0, 0];
          crow[kk] = 1;
          var rows = [0, 1, 2].map(function (ri) { return ri === kk ? crow.join(" ") : "0 0 0 0 1"; });
          prims.push('<feColorMatrix in="' + mx + '" type="matrix" values="' + rows.join("  ") + '  0 0 0 1 0" result="' + cap + '"/>');
          prims.push('<feBlend in="' + src + '" in2="' + cap + '" mode="darken" result="' + dsp + '"/>');
          kept = dsp;
          if (spill < 1) { var dm = nm("k"); prims.push('<feComposite in="' + dsp + '" in2="' + src + '" operator="arithmetic" k2="' + num(spill, 3) + '" k3="' + num(1 - spill, 3) + '" result="' + dm + '"/>'); kept = dm; }
        }
        var ko = nm("k");
        prims.push('<feComposite in="' + kept + '" in2="' + am + '" operator="in" result="' + ko + '"/>');
        last = ko;
      }
      // the grade
      var g = mmGradeOf(o.grade);
      if (g) {
        var before = last, amt = clamp(mmN(g.amount, 1));
        var tb = mmToneTables(g);
        if (tb) step('<feComponentTransfer in="{in}" result="{out}"><feFuncR type="table" tableValues="' + tb[0].join(" ") + '"/><feFuncG type="table" tableValues="' + tb[1].join(" ") + '"/><feFuncB type="table" tableValues="' + tb[2].join(" ") + '"/></feComponentTransfer>');
        var mxv = mmMatrix(g);
        if (mxv) step('<feColorMatrix in="{in}" type="matrix" values="' + mxv + '" result="{out}"/>');
        var vib = mmN(g.vibrance, 0);
        if (vib > 0) {
          var base = last, vd = nm("v"), va = nm("v"), vl = nm("v"), vs = nm("v"), vm = nm("v"), vo = nm("v");
          prims.push('<feColorMatrix in="' + base + '" type="matrix" values="1 -1 0 0 0.5  0 1 -1 0 0.5  -1 0 1 0 0.5  0 0 0 1 0" result="' + vd + '"/>');
          prims.push('<feComponentTransfer in="' + vd + '" result="' + va + '">' + ch('table" tableValues="1 0 1"/>') + "</feComponentTransfer>");
          prims.push('<feColorMatrix in="' + va + '" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -0.6 -0.6 -0.6 0 1" result="' + vl + '"/>');
          prims.push('<feColorMatrix in="' + base + '" type="saturate" values="' + num(1 + 1.6 * Math.min(2, vib), 3) + '" result="' + vs + '"/>');
          prims.push('<feComposite in="' + vs + '" in2="' + vl + '" operator="in" result="' + vm + '"/>');
          prims.push('<feComposite in="' + vm + '" in2="' + base + '" operator="over" result="' + vo + '"/>');
          last = vo;
        }
        if (g.keep != null && g.keep !== false) {
          // One colour kept, the rest grey: a pixel stays coloured when its hue is within "range" degrees of the hue
          // kept. In the colour plane (P along that hue, Q across it) that is two half-planes, each linear in RGB:
          // P sin r − Q cos r > 0 and P sin r + Q cos r > 0; their soft edges multiplied. Greys have no hue: grey.
          var kp = typeof g.keep === "object" ? g.keep : { hue: g.keep };
          var hh = (mmHueOf(kp.hue != null ? kp.hue : kp.color) * Math.PI) / 180, kr = (clamp(mmN(kp.range, 30), 1, 90) * Math.PI) / 180, kso = 12 / Math.max(0.25, mmN(kp.softness, 1));
          var Pv = [Math.cos(hh), Math.cos(hh - (2 * Math.PI) / 3), Math.cos(hh + (2 * Math.PI) / 3)], Qv = [-Math.sin(hh), -Math.sin(hh - (2 * Math.PI) / 3), -Math.sin(hh + (2 * Math.PI) / 3)];
          var side = function (sg) { return [0, 1, 2].map(function (i) { return num(kso * (Pv[i] * Math.sin(kr) + sg * Qv[i] * Math.cos(kr)), 4); }).join(" "); };
          var kb = nm("h"), kb2 = nm("h"), kab = nm("h"), kg = nm("h"), ki = nm("h"), ko2 = nm("h");
          prims.push('<feColorMatrix in="' + last + '" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ' + side(-1) + ' 0 -0.1" result="' + kb + '"/>');
          prims.push('<feColorMatrix in="' + last + '" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ' + side(1) + ' 0 -0.1" result="' + kb2 + '"/>');
          prims.push('<feComposite in="' + kb + '" in2="' + kb2 + '" operator="in" result="' + kab + '"/>');
          prims.push('<feColorMatrix in="' + last + '" type="matrix" values="' + MM_LUMA.join(" ") + '" result="' + kg + '"/>');
          prims.push('<feComposite in="' + last + '" in2="' + kab + '" operator="in" result="' + ki + '"/>');
          prims.push('<feComposite in="' + ki + '" in2="' + kg + '" operator="over" result="' + ko2 + '"/>');
          last = ko2;
        }
        if (g.duotone) {
          var dt = (Array.isArray(g.duotone) ? g.duotone : [g.duotone.dark || c.ink, g.duotone.mid, g.duotone.light || c.accent]).filter(Boolean).map(mmRgb01).filter(Boolean);
          if (dt.length >= 2) {
            step('<feColorMatrix in="{in}" type="matrix" values="' + MM_LUMA.join(" ") + '" result="{out}"/>');
            step('<feComponentTransfer in="{in}" result="{out}"><feFuncR type="table" tableValues="' + dt.map(function (q) { return num(q[0], 4); }).join(" ") + '"/><feFuncG type="table" tableValues="' + dt.map(function (q) { return num(q[1], 4); }).join(" ") + '"/><feFuncB type="table" tableValues="' + dt.map(function (q) { return num(q[2], 4); }).join(" ") + '"/></feComponentTransfer>');
          } else mmWarn("grade: duotone takes two or three hex colours");
        }
        if (amt < 1 && last !== before) step('<feComposite in="{in}" in2="' + before + '" operator="arithmetic" k2="' + num(amt, 3) + '" k3="' + num(1 - amt, 3) + '" result="{out}"/>');
      }
      // effects, in the order given
      var frameN = Math.floor(t * (env.fps || 30) + 1e-6);
      mmFxList(o.fx != null ? o.fx : o.effects).forEach(function (e) {
        var a = e.amount, ty = e.type;
        if (ty === "blur") { if (a > 0) { step('<feGaussianBlur in="{in}" stdDeviation="' + fx(a) + '" result="{out}"/>'); margin = Math.max(margin, a * 3); } }
        else if (ty === "sharpen") {
          var sb = nm("s"), s0 = last;
          prims.push('<feGaussianBlur in="' + s0 + '" stdDeviation="' + fx(mmN(e.radius, 1.6)) + '" result="' + sb + '"/>');
          step('<feComposite in="' + s0 + '" in2="' + sb + '" operator="arithmetic" k2="' + num(1 + a, 3) + '" k3="' + num(-a, 3) + '" result="{out}"/>');
        } else if (ty === "bloom" || ty === "glow") {
          var bt = clamp(mmN(e.threshold, 0.62), 0, 0.98), br = Math.max(1, mmN(e.radius, 24)), b0 = last, bh = nm("b"), bb = nm("b"), bs = nm("b");
          var sl = 1 / (1 - bt);
          prims.push('<feComponentTransfer in="' + b0 + '" result="' + bh + '">' + ch('linear" slope="' + num(sl, 3) + '" intercept="' + num(-bt * sl, 3) + '"/>') + "</feComponentTransfer>");
          prims.push('<feGaussianBlur in="' + bh + '" stdDeviation="' + fx(br) + '" result="' + bb + '"/>');
          prims.push('<feComponentTransfer in="' + bb + '" result="' + bs + '">' + ch('linear" slope="' + num(a, 3) + '"/>') + "</feComponentTransfer>");
          step('<feBlend in="' + bs + '" in2="' + b0 + '" mode="screen" result="{out}"/>');
          margin = Math.max(margin, br * 2);
        } else if (ty === "grain" || ty === "noise") {
          var gs = Math.max(0.2, mmN(e.size, 1)), seed = (frameN * 7 + mmN(e.seed, 0) * 13) % 997, gn = nm("g"), gg = nm("g"), gm = nm("g"), g0 = last;
          prims.push('<feTurbulence type="fractalNoise" baseFrequency="' + num(0.9 / gs, 4) + '" numOctaves="2" seed="' + seed + '" result="' + gn + '"/>');
          prims.push('<feColorMatrix in="' + gn + '" type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1" result="' + gg + '"/>');
          prims.push('<feComposite in="' + gg + '" in2="' + g0 + '" operator="arithmetic" k2="' + num(a, 3) + '" k3="1" k4="' + num(-a / 2, 3) + '" result="' + gm + '"/>');
          step('<feComposite in="' + gm + '" in2="' + g0 + '" operator="in" result="{out}"/>');
        } else if (ty === "rgbSplit" || ty === "chroma" || ty === "glitch") {
          var src0 = last;
          if (ty === "glitch") {
            var gl = clamp(a, 0, 2), gseed = (Math.floor(frameN / 3) * 31 + mmN(e.seed, 0) * 17) % 991, tn = nm("q"), tb2 = nm("q"), td = nm("q");
            prims.push('<feTurbulence type="fractalNoise" baseFrequency="0.0001 ' + num(0.02 + 0.03 * ((gseed % 7) / 7), 4) + '" numOctaves="1" seed="' + gseed + '" result="' + tn + '"/>');
            prims.push('<feComponentTransfer in="' + tn + '" result="' + tb2 + '"><feFuncR type="discrete" tableValues="0.5 0.5 0.5 0.2 0.5 0.85 0.5 0.5 0.35 0.5"/><feFuncA type="discrete" tableValues="0.5 0.5"/></feComponentTransfer>');
            prims.push('<feDisplacementMap in="' + src0 + '" in2="' + tb2 + '" scale="' + fx(140 * gl) + '" xChannelSelector="R" yChannelSelector="A" result="' + td + '"/>');
            src0 = td;
            margin = Math.max(margin, 80 * gl);
          }
          var off = ty === "glitch" ? 6 * clamp(a, 0, 2) : a, ang = (mmN(e.angle, 0) * Math.PI) / 180, dx = off * Math.cos(ang), dy = off * Math.sin(ang);
          var cr = nm("c"), cr2 = nm("c"), cg = nm("c"), cb = nm("c"), cb2 = nm("c"), crg = nm("c");
          prims.push('<feColorMatrix in="' + src0 + '" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="' + cr + '"/>');
          prims.push('<feOffset in="' + cr + '" dx="' + fx(-dx) + '" dy="' + fx(-dy) + '" result="' + cr2 + '"/>');
          prims.push('<feColorMatrix in="' + src0 + '" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="' + cg + '"/>');
          prims.push('<feColorMatrix in="' + src0 + '" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="' + cb + '"/>');
          prims.push('<feOffset in="' + cb + '" dx="' + fx(dx) + '" dy="' + fx(dy) + '" result="' + cb2 + '"/>');
          prims.push('<feBlend in="' + cr2 + '" in2="' + cg + '" mode="screen" result="' + crg + '"/>');
          step('<feBlend in="' + crg + '" in2="' + cb2 + '" mode="screen" result="{out}"/>');
          margin = Math.max(margin, Math.abs(off) + 2);
        } else if (ty === "halftone" || ty === "dither") {
          // Light plus the pattern, less a half, thresholded at a half: white where the light is above the pattern's
          // threshold there (1 − the pattern). Adding (not subtracting) keeps the result opaque, so it thresholds the
          // light itself; the source's alpha is put back at the end.
          var cell = Math.max(2, a), rid = uid("mmp"), pid = uid("mmp"), hm = nm("d"), hy = nm("d"), hd = nm("d"), hz = nm("d"), h0 = last;
          if (ty === "halftone") {
            var gid = uid("mmp");
            def('<radialGradient id="' + gid + '"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient><pattern id="' + pid + '" width="' + fx(cell) + '" height="' + fx(cell) + '" patternUnits="userSpaceOnUse" patternTransform="rotate(' + fx(mmN(e.angle, 45)) + ')"><rect width="' + fx(cell) + '" height="' + fx(cell) + '" fill="#fff"/><circle cx="' + fx(cell / 2) + '" cy="' + fx(cell / 2) + '" r="' + fx(cell * 0.7071) + '" fill="url(#' + gid + ')"/></pattern>');
          } else {
            var B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], cells = "";
            for (var bi = 0; bi < 16; bi++) { var bv = 255 - Math.round(((B[bi] + 0.5) / 16) * 255); cells += '<rect x="' + fx((bi % 4) * cell) + '" y="' + fx(Math.floor(bi / 4) * cell) + '" width="' + fx(cell) + '" height="' + fx(cell) + '" fill="rgb(' + bv + "," + bv + "," + bv + ')"/>'; }
            def('<pattern id="' + pid + '" width="' + fx(cell * 4) + '" height="' + fx(cell * 4) + '" patternUnits="userSpaceOnUse">' + cells + "</pattern>");
          }
          // The pattern is drawn into the filter by feImage, which (in Chrome and resvg alike) draws the element it
          // names offset by the filter region's origin: so the rect is placed relative to that region, made below.
          late.push(function (r) { def('<rect id="' + rid + '" x="' + fx(b.x - r.x) + '" y="' + fx(b.y - r.y) + '" width="' + fx(b.w) + '" height="' + fx(b.h) + '" fill="url(#' + pid + ')"/>'); });
          var keepColour = ty === "halftone" && e.color;
          if (!keepColour) prims.push('<feColorMatrix in="' + last + '" type="matrix" values="' + MM_LUMA.join(" ") + '" result="' + hy + '"/>');
          else prims.push('<feColorMatrix in="' + last + '" type="matrix" values="' + MM_I.join(" ") + '" result="' + hy + '"/>');
          prims.push('<feImage href="#' + rid + '" result="' + hm + '"/>');
          prims.push('<feComposite in="' + hy + '" in2="' + hm + '" operator="arithmetic" k2="1" k3="1" k4="-0.5" result="' + hd + '"/>');
          var hk = ty === "halftone" ? 'linear" slope="10" intercept="-4.5"/>' : 'discrete" tableValues="0 1"/>';
          prims.push('<feComponentTransfer in="' + hd + '" result="' + hz + '">' + ch(hk) + "</feComponentTransfer>");
          step('<feComposite in="' + hz + '" in2="' + h0 + '" operator="in" result="{out}"/>');
        } else if (ty === "posterize") {
          var lv2 = Math.max(2, Math.min(32, Math.round(a))), vals = [];
          for (var pi = 0; pi < lv2; pi++) vals.push(num(pi / (lv2 - 1), 4));
          step('<feComponentTransfer in="{in}" result="{out}">' + ch('discrete" tableValues="' + vals.join(" ") + '"/>') + "</feComponentTransfer>");
        } else if (ty === "pixelate") {
          if (picture) px = Math.max(2, a);
          else mmWarn("fx: pixelate works on pictures ($.image, $.video), not on a layer");
        } else if (ty === "vignette") {
          var vg = uid("mmv"), vsoft = clamp(mmN(e.softness, 0.5)), vcol = e.color || "#000000";
          def('<radialGradient id="' + vg + '" cx="50%" cy="50%" r="' + fx(mmN(e.radius, 0.75) * 100) + '%"><stop offset="' + fx3(clamp(0.95 - vsoft, 0, 0.9)) + '" stop-color="' + esc(vcol) + '" stop-opacity="0"/><stop offset="1" stop-color="' + esc(vcol) + '" stop-opacity="' + fx3(clamp(a, 0, 1)) + '"/></radialGradient>');
          over += '<rect x="' + fx(b.x) + '" y="' + fx(b.y) + '" width="' + fx(b.w) + '" height="' + fx(b.h) + '" fill="url(#' + vg + ')"/>';
        } else if (ty === "scanlines") {
          var sz = Math.max(2, mmN(e.size, 4)), sp = uid("mms");
          def('<pattern id="' + sp + '" width="' + fx(sz) + '" height="' + fx(sz) + '" patternUnits="userSpaceOnUse"><rect width="' + fx(sz) + '" height="' + fx(sz / 2) + '" fill="#000" fill-opacity="' + fx3(clamp(a, 0, 1)) + '"/></pattern>');
          over += '<rect x="' + fx(b.x) + '" y="' + fx(b.y) + '" width="' + fx(b.w) + '" height="' + fx(b.h) + '" fill="url(#' + sp + ')"/>';
        } else if (ty === "wash") {
          over += '<rect x="' + fx(b.x) + '" y="' + fx(b.y) + '" width="' + fx(b.w) + '" height="' + fx(b.h) + '" fill="' + esc(e.color || c.accent) + '" opacity="' + fx3(clamp(a, 0, 1)) + '" style="mix-blend-mode:' + esc(e.mode || "soft-light") + '"/>';
        }
      });
      var id = null;
      if (prims.length) {
        var fxr = { x: b.x - margin, y: b.y - margin, w: b.w + 2 * margin, h: b.h + 2 * margin };
        late.forEach(function (f) { f(fxr); });
        var body = '<filter id="@" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" x="' + fx(fxr.x) + '" y="' + fx(fxr.y) + '" width="' + fx(fxr.w) + '" height="' + fx(fxr.h) + '" color-interpolation-filters="sRGB">' + prims.join("") + "</filter>";
        id = mmFilters[body];
        if (!id) { id = uid("mmf"); mmFilters[body] = id; def(body.replace('id="@"', 'id="' + id + '"')); }
      }
      return { filter: id, over: over, px: px };
    };
    /** Where a picture of iw × ih sits in the box: fit "cover" (fills it, cropped), "contain" (all of it) or "fill" (stretched); focus [0–1, 0–1] is the point kept in view; zoom pushes in. */
    var mmPlace = function (iw, ih, x, y, w, h, o) {
      var fit = o.fit === "contain" || o.fit === "fill" ? o.fit : "cover";
      var z = Math.max(0.05, mmN(o.zoom, 1));
      var f = Array.isArray(o.focus) ? o.focus : null;
      var plain = z === 1 && (!f || (Math.abs(f[0] - 0.5) < 1e-6 && Math.abs(f[1] - 0.5) < 1e-6)) && !o.flip;
      if (!(iw > 0 && ih > 0)) { iw = w; ih = h; }
      var s = fit === "contain" ? Math.min(w / iw, h / ih) : Math.max(w / iw, h / ih);
      var dw = fit === "fill" ? w * z : iw * s * z, dh = fit === "fill" ? h * z : ih * s * z;
      var fxp = f ? clamp(mmN(f[0], 0.5)) : 0.5, fyp = f ? clamp(mmN(f[1], 0.5)) : 0.5;
      return { plain: plain, fit: fit, x: x + (w - dw) * fxp, y: y + (h - dh) * fyp, w: dw, h: dh, crop: dw > w + 0.01 || dh > h + 0.01 };
    };
    /** A picture's markup: the image (or its frame) placed in the box, its look, its matte, its clip. */
    var mmPicture = function (id, x, y, w, h, o, asVideo) {
      o = o || {};
      id = String(id);
      var m = MMINFO && MMINFO[id], inline = null;
      if (!m) {
        inline = env.media && env.media[id];
        if (!inline) { mmWarn((asVideo ? "video" : "image") + '("' + id + '") is not among this graphic\'s media'); return rect(x, y, w, h, { r: o.r, fill: "rgba(246,241,231,0.08)" }); }
        m = { k: "image", w: 0, h: 0 };
      }
      if (m.k === "audio") { mmWarn('"' + id + '" is audio: play it with $.audio("' + id + '")'); return ""; }
      if (m.k === "lut") { mmWarn('"' + id + '" is a LUT: use it as { lut: "' + id + '" }'); return ""; }
      var tm = m.k === "video" ? mmTiming(m, o) : null;
      if (tm && asVideo && m.a) mmHear(id, "v", tm, o);
      var b = { x: x, y: y, w: w, h: h };
      var look = mmLook(o, b, !inline);
      var pl = mmPlace(m.w, m.h, x, y, w, h, o);
      var aspect = pl.plain ? ' preserveAspectRatio="' + (pl.fit === "fill" ? "none" : "xMidYMid " + (pl.fit === "contain" ? "meet" : "slice")) + '"' : ' preserveAspectRatio="none"';
      var geo = pl.plain ? ' x="' + fx(x) + '" y="' + fx(y) + '" width="' + fx(w) + '" height="' + fx(h) + '"' + aspect : ' x="' + fx(pl.x) + '" y="' + fx(pl.y) + '" width="' + fx(pl.w) + '" height="' + fx(pl.h) + '"' + aspect;
      var host = "";
      if (!inline) {
        host = ' data-volito-media="' + esc(id) + '"' + (tm ? ' data-volito-t="' + mm6(tm.pt) + '"' : "") + ' data-volito-size="' + fx(pl.w * Math.max(1, mmN(o.quality, 1))) + "," + fx(pl.h * Math.max(1, mmN(o.quality, 1))) + '"';
        var lut = o.lut != null ? (typeof o.lut === "object" ? o.lut : { id: o.lut }) : null;
        if (lut) {
          var lm = MMINFO[lut.id];
          if (!lm || lm.k !== "lut") mmWarn('lut: "' + lut.id + '" is not a LUT among this graphic\'s media (give a .cube file by name)');
          else host += ' data-volito-lut="' + esc(lut.id) + '"' + (lut.amount != null && mmN(lut.amount, 1) < 1 ? ' data-volito-lutmix="' + fx3(clamp(mmN(lut.amount, 1))) + '"' : "");
        }
        if (look.px) host += ' data-volito-px="' + Math.max(1, Math.ceil(pl.w / look.px)) + "," + Math.max(1, Math.ceil(pl.h / look.px)) + '" image-rendering="optimizeSpeed"';
      } else if (o.lut || o.key || o.matte || o.cutout) mmWarn("image(\"" + id + "\"): lut, key, matte and cutout need a host that knows the graphic's media");
      var el = "<image" + (inline ? ' href="' + inline + '"' : "") + host + geo + "/>";
      if (o.flip) {
        var cx = pl.x + pl.w / 2, cy = pl.y + pl.h / 2, fl = String(o.flip);
        el = '<g transform="translate(' + fx(cx) + " " + fx(cy) + ") scale(" + (fl.indexOf("x") >= 0 || fl === "true" ? -1 : 1) + " " + (fl.indexOf("y") >= 0 ? -1 : 1) + ") translate(" + fx(-cx) + " " + fx(-cy) + ')">' + el + "</g>";
      }
      if (look.filter) el = '<g filter="url(#' + look.filter + ')">' + el + "</g>";
      el += look.over;
      if (o.r || (!pl.plain && pl.crop)) {
        var cp = uid("mmc");
        def('<clipPath id="' + cp + '"><rect x="' + fx(x) + '" y="' + fx(y) + '" width="' + fx(w) + '" height="' + fx(h) + '"' + (o.r ? ' rx="' + fx(o.r) + '"' : "") + "/></clipPath>");
        el = '<g clip-path="url(#' + cp + ')">' + el + "</g>";
      }
      // a matte: another picture's light (or its alpha) says what shows; cutout asks the host to find the subject itself
      var mt = o.matte != null && o.matte !== false ? (typeof o.matte === "object" ? o.matte : { id: o.matte }) : null;
      var cut = o.cutout === true || o.cutout === "subject" ? "subject" : o.cutout === "background" ? "background" : null;
      if (cut) mt = { auto: true, invert: cut === "background", feather: o.feather, choke: o.choke };
      if (mt && !inline) {
        var mid = mt.auto ? id : String(mt.id != null ? mt.id : mt.src);
        var mm = mt.auto ? m : MMINFO[mid];
        if (!mm || mm.k === "audio" || mm.k === "lut") mmWarn('matte: "' + mid + '" is not a picture or footage among this graphic\'s media');
        else {
          var mtm = mm.k === "video" ? (tm ? tm : mmTiming(mm, o)) : null;
          var inner = '<image data-volito-media="' + esc(mid) + '"' + (mt.auto ? ' data-volito-matte="auto"' : "") + (mtm ? ' data-volito-t="' + mm6(mtm.pt) + '"' : "") + ' data-volito-size="' + fx(pl.w) + "," + fx(pl.h) + '"' + geo + "/>";
          var mp = [], mlast = "SourceGraphic", mn = 0;
          var mstep = function (s2) { var r = "n" + (++mn); mp.push(s2.split("{in}").join(mlast).split("{out}").join(r)); mlast = r; };
          if (mm.al && !mt.auto) mstep('<feColorMatrix in="{in}" type="matrix" values="0 0 0 1 0  0 0 0 1 0  0 0 0 1 0  0 0 0 0 1" result="{out}"/>');
          var choke = clamp(mmN(mt.choke, 0), -1, 1);
          if (choke) { var csl = 1 / (1 - 0.5 * Math.abs(choke)); mstep('<feComponentTransfer in="{in}" result="{out}">' + '<feFuncR type="linear" slope="' + num(csl, 3) + '" intercept="' + num(choke > 0 ? -0.5 * choke * csl : 0, 3) + '"/><feFuncG type="linear" slope="' + num(csl, 3) + '" intercept="' + num(choke > 0 ? -0.5 * choke * csl : 0, 3) + '"/><feFuncB type="linear" slope="' + num(csl, 3) + '" intercept="' + num(choke > 0 ? -0.5 * choke * csl : 0, 3) + '"/></feComponentTransfer>'); }
          if (mmN(mt.feather, 0) > 0) mstep('<feGaussianBlur in="{in}" stdDeviation="' + fx(mmN(mt.feather, 0)) + '" result="{out}"/>');
          if (mt.invert) mstep('<feComponentTransfer in="{in}" result="{out}"><feFuncR type="table" tableValues="1 0"/><feFuncG type="table" tableValues="1 0"/><feFuncB type="table" tableValues="1 0"/></feComponentTransfer>');
          if (mp.length) {
            var mf = uid("mmf");
            def('<filter id="' + mf + '" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" x="' + fx(x) + '" y="' + fx(y) + '" width="' + fx(w) + '" height="' + fx(h) + '" color-interpolation-filters="sRGB">' + mp.join("") + "</filter>");
            inner = '<g filter="url(#' + mf + ')">' + (mt.invert ? '<rect x="' + fx(x) + '" y="' + fx(y) + '" width="' + fx(w) + '" height="' + fx(h) + '" fill="#000"/>' : "") + inner + "</g>";
          }
          var mk = uid("mmk");
          def('<mask id="' + mk + '" maskUnits="userSpaceOnUse" x="' + fx(x) + '" y="' + fx(y) + '" width="' + fx(w) + '" height="' + fx(h) + '">' + inner + "</mask>");
          el = '<g mask="url(#' + mk + ')">' + el + "</g>";
        }
      }
      var outer = (o.op != null ? ' opacity="' + fx3(clamp(mmN(o.op, 1))) + '"' : "") + (o.blend ? ' style="mix-blend-mode:' + esc(o.blend) + '"' : "") + (o.transform ? ' transform="' + esc(o.transform) + '"' : "");
      return outer ? "<g" + outer + ">" + el + "</g>" : el;
    };
    /** A picture from the graphic's media in a box. o: fit, focus, zoom, flip, r, op, blend, grade, fx, key, lut, matte, cutout, time (a video's frame). */
    var mmImage = function (id, x, y, w, h, o) { return mmPicture(id, x, y, w, h, o, false); };
    /** Footage in a box, playing on the scene's clock: from, start, end, rate, loop, reverse, time; volume, muted, fadeIn, fadeOut, pitch; and every look image takes. */
    var mmVideo = function (id, x, y, w, h, o) { return mmPicture(id, x, y, w, h, o, true); };
    /** Sound from the graphic's media (an audio file, or a video's own track): from, start, end, rate, loop, until, volume (a number, or a function of seconds played), fadeIn, fadeOut, pitch. Draws nothing. */
    var mmAudio = function (id, o) {
      o = o || {};
      id = String(id);
      var m = MMINFO && MMINFO[id];
      if (!m) { mmWarn('audio("' + id + '") is not among this graphic\'s media'); return ""; }
      if (m.k !== "audio" && !(m.k === "video" && m.a)) { mmWarn('"' + id + '" has no sound to play'); return ""; }
      mmHear(id, "a", mmTiming(m, o), o);
      return "";
    };
    /** Any markup with a look: a grade, effects, a key (o.box is the region, the canvas by default; o.op, o.blend). */
    var mmLayer = function (o) {
      o = o || {};
      var kids = join(Array.prototype.slice.call(arguments, 1));
      var b = o.box || { x: 0, y: 0, w: W, h: H };
      var look = mmLook(o, b, false);
      var out = (look.filter ? '<g filter="url(#' + look.filter + ')">' + kids + "</g>" : kids) + look.over;
      var outer = (o.op != null ? ' opacity="' + fx3(clamp(mmN(o.op, 1))) + '"' : "") + (o.blend ? ' style="mix-blend-mode:' + esc(o.blend) + '"' : "");
      return outer ? "<g" + outer + ">" + out + "</g>" : out;
    };
`;
