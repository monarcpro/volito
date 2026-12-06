/**
 * Type metrics: where each bundled face's capitals and lowercase really sit. The runtime draws every face on
 * one baseline (0.8 em under the y a program gives), but capitals are 0.59 em tall in one face and 0.86 em in
 * another — so a label placed "by eye" with a constant sits high in a pill in one brand and low in the next.
 * With these numbers text is centred by measurement: the kit's midY / textMid / capTopY use them, and the
 * runtime's own pill and button are patched to (see withLabelCentring).
 *
 * Measured from the font files (the top of H and of x, in em); test/layout.test.ts re-measures them.
 */

/** family → [capital height, x-height] in em. */
export const FACE_METRICS: Record<string, [cap: number, x: number]> = {
  Inter: [0.728, 0.546],
  "Space Grotesk": [0.7, 0.49],
  "Space Mono": [0.7, 0.496],
  Poppins: [0.7, 0.55],
  "Playfair Display": [0.708, 0.517],
  Montserrat: [0.7, 0.53],
  Anton: [0.859, 0.733],
  Outfit: [0.708, 0.489],
  Gabarito: [0.681, 0.489],
  Caveat: [0.71, 0.358],
  "Press Start 2P": [1, 0.75],
  "Permanent Marker": [0.74, 0.59],
  "Patrick Hand": [0.662, 0.468],
  Fredoka: [0.69, 0.495],
  "IM Fell English": [0.68, 0.455],
  "Bebas Neue": [0.7, 0.7],
  "DM Serif Display": [0.66, 0.485],
  "Archivo Black": [0.688, 0.528],
  Syne: [0.644, 0.494],
  Unbounded: [0.75, 0.571],
  Righteous: [0.7, 0.526],
  Orbitron: [0.72, 0.58],
  Pacifico: [0.877, 0.47],
  Fraunces: [0.7, 0.475],
  "Bricolage Grotesque": [0.66, 0.524],
  "Instrument Sans": [0.72, 0.51],
  "Instrument Serif": [0.72, 0.512],
  "Kaushan Script": [0.742, 0.475],
  Parisienne: [0.745, 0.353],
  Michroma: [0.75, 0.563],
  "Great Vibes": [0.807, 0.357],
  "Dancing Script": [0.72, 0.332],
  Yellowtail: [0.721, 0.444],
  "Mr Dafoe": [0.701, 0.342],
  Sacramento: [0.744, 0.306],
  "Homemade Apple": [0.982, 0.586],
  Allura: [0.589, 0.301],
};

/** The runtime's baseline: this far under the y a program gives, in em. */
export const TEXT_BASELINE = 0.8;

/** A face's capital height in em (Inter's for a face not bundled). */
export function capHeight(family: string | undefined): number {
  return (family && FACE_METRICS[family]?.[0]) || FACE_METRICS.Inter![0];
}

const table = (): string => JSON.stringify(Object.fromEntries(Object.entries(FACE_METRICS).map(([k, v]) => [k.toLowerCase(), v])));

/**
 * The kit's side: helpers every program has. Plain JavaScript (it joins the motion kit's string), no template
 * literals inside.
 */
export const METRICS_KIT = [
  "// Type metrics: where a face's capitals really sit, so text is centred by measurement, not by eye.",
  `var MM_FACE = ${table()};`,
  "/** A face's capital height and x-height in em: { cap, x }. A face it does not know reads as Inter; no family means the brand's text face. */",
  "function faceMetrics($, family) {",
  '  var name = String(family || ($.font ? $.font("text").family : "Inter")).toLowerCase();',
  "  var m = MM_FACE[name] || MM_FACE.inter;",
  "  return { cap: m[0], x: m[1] };",
  "}",
  "/** The y to give $.text so the capitals of a line set in 'font' ({ family, size }) are centred on cy: a label in a pill, a number beside an icon. */",
  "function midY($, font, cy) {",
  "  var size = (font && font.size) || 64;",
  "  return cy - size * (0.8 - faceMetrics($, font && font.family).cap / 2);",
  "}",
  "/** The y to give $.text so the top of its capitals sits exactly at 'top' (flush with a picture's or a card's edge). */",
  "function capTopY($, font, top) {",
  "  var size = (font && font.size) || 64;",
  "  return top - size * (0.8 - faceMetrics($, font && font.family).cap);",
  "}",
  "/** How tall the capitals of a line are, px. */",
  "function capSize($, font) { return ((font && font.size) || 64) * faceMetrics($, font && font.family).cap; }",
  "/** The y of each of several lines stacked 'gap' px apart so that, as a block, their capitals are centred on cy: a name over a role beside an avatar. fonts: [{ family, size }, …] */",
  "function stackY($, fonts, gap, cy) {",
  "  var caps = [], total = 0, i, out = [];",
  "  for (i = 0; i < fonts.length; i++) { caps.push(capSize($, fonts[i])); total += caps[i]; }",
  "  var top = cy - (total + gap * (fonts.length - 1)) / 2;",
  "  for (i = 0; i < fonts.length; i++) { out.push(capTopY($, fonts[i], top)); top += caps[i] + gap; }",
  "  return out;",
  "}",
  "/** $.text with its capitals centred on o.cy (in place of o.y): text that sits level with what is beside it. */",
  "function textMid($, str, o) {",
  "  var f = {}, k;",
  "  for (k in o) if (k !== \"cy\") f[k] = o[k];",
  "  f.y = midY($, o, o.cy);",
  "  return $.text(str, f);",
  "}",
  "// Colour that reads: contrast measured the way WCAG does, so an accent that is too pale for its ground is deepened, not guessed at.",
  "function mmLumOf(hex) {",
  '  var h = String(hex).replace("#", "");',
  "  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];",
  "  var n = parseInt(h.slice(0, 6), 16);",
  "  if (h.length < 6 || !isFinite(n)) return -1;",
  "  var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };",
  "  return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);",
  "}",
  "/** The WCAG contrast ratio of two hex colours, 1–21 (0 when either is not a hex colour). */",
  "function contrastOf(a, b) {",
  "  var x = mmLumOf(a), y = mmLumOf(b);",
  "  return x < 0 || y < 0 ? 0 : (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);",
  "}",
  "/** 'color' as it is when it reads on 'ground' (contrast of min or more: 4.5 by default, 3 for large type), else moved toward the brand's ink or paper, whichever reads there, just far enough. */",
  "function readable($, color, ground, min) {",
  "  min = min || 4.5;",
  "  var c0 = contrastOf(color, ground);",
  "  if (!c0 || c0 >= min) return color;",
  "  var to = contrastOf($.c.ink, ground) >= contrastOf($.c.paper, ground) ? $.c.ink : $.c.paper;",
  "  for (var p = 0.1; p <= 1.001; p += 0.1) { var m = $.mix(color, to, p); if (contrastOf(m, ground) >= min) return m; }",
  "  return to;",
  "}",
  "/** The first of 'colors' that reads on 'ground' (contrast of min or more, 3 by default); the one that reads best when none does. */",
  "function pickReadable(colors, ground, min) {",
  "  var best = colors[0], top = 0;",
  "  for (var i = 0; i < colors.length; i++) {",
  "    var r = contrastOf(colors[i], ground);",
  "    if (r >= (min || 3)) return colors[i];",
  "    if (r > top) { top = r; best = colors[i]; }",
  "  }",
  "  return best;",
  "}",
  "// Type on video: a graphic drawn over footage has no ground of its own, so its bare words must read on a dark frame.",
  "function mmRgb(hex) {",
  '  var h = String(hex).replace("#", "");',
  "  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];",
  "  var n = parseInt(h.slice(0, 6), 16);",
  "  return h.length < 6 || !isFinite(n) ? null : [(n >> 16) & 255, (n >> 8) & 255, n & 255];",
  "}",
  "/** A colour as given, written so the runtime does not take it for the brand's accent on the brand's ground (and deepen it for that ground). */",
  "function mmAsIs(col) {",
  "  var s = String(col), low = s.toLowerCase();",
  "  return low !== s ? low : s.toUpperCase();",
  "}",
  "/**",
  " * The brand's colours for words and marks set straight on video (captions, bare overlay type): a copy of $.c whose accent and",
  " * accent2 read on a dark frame (3.2:1). An accent that already does is kept; a deep one is lifted toward white just far enough,",
  " * keeping its hue; a near-black one gives way to the brand's other colours. Also text (the light colour to set words in) and",
  " * shade (the dark one, for a plate or a shadow).",
  " */",
  "function videoColors($) {",
  "  var c = $.c, dark = '#1E2026';",
  "  var ok = function (x) { return contrastOf(x, dark) >= 3.2; };",
  "  var vivid = function (x) { var v = mmRgb(x); return !!v && Math.max(v[0], v[1], v[2]) - Math.min(v[0], v[1], v[2]) >= 48; };",
  "  var lift = function (x) { if (ok(x)) return x; for (var p = 0.1; p <= 1.001; p += 0.1) { var m = $.mix(x, '#FFFFFF', p); if (ok(m)) return m; } return '#FFFFFF'; };",
  "  var far = function (x, y) { var p = mmRgb(x), q = mmRgb(y); return !p || !q || Math.sqrt(Math.pow(p[0] - q[0], 2) + Math.pow(p[1] - q[1], 2) + Math.pow(p[2] - q[2], 2)) >= 90; };",
  "  var pool = [c.accent, c.accent2, c.bg, c.surface];",
  "  var pick = function (order, not) {",
  "    for (var n = 0; n < order.length; n++) {",
  "      var i = order[n], x = pool[i];",
  "      if (!vivid(x) || (i > 1 && !ok(x))) continue;",
  "      x = lift(x);",
  "      if (!not || far(x, not)) return x;",
  "    }",
  "    return null;",
  "  };",
  "  var a = pick([0, 1, 2, 3], null) || '#FFD23F';",
  "  var b = pick([1, 2, 3, 0], a) || $.mix(a, '#FFFFFF', 0.55);",
  "  var text = contrastOf(c.fg, dark) >= contrastOf(c.bg, dark) ? c.fg : c.bg;",
  "  if (contrastOf(text, dark) < 11 || vivid(text)) text = '#FFFFFF';",
  "  var shade = contrastOf(c.fg, '#FFFFFF') >= contrastOf(c.bg, '#FFFFFF') ? c.fg : c.bg;",
  "  if (contrastOf(shade, '#FFFFFF') < 11) shade = '#101216';",
  "  var out = {}, key;",
  "  for (key in c) out[key] = c[key];",
  "  out.accent = mmAsIs(a); out.accent2 = mmAsIs(b); out.text = text; out.shade = shade;",
  "  return out;",
  "}",
  "/**",
  " * The shadow bare words carry over video: tight and dark, sized to the type (64 px type when no size is given), so light words",
  " * keep their edges on bright footage and nothing shows on dark. One pass over a region just bigger than the words, so it is cheap",
  " * enough to draw live. The attribute for a group: $.g({ extra: videoShadow($, size) }, words).",
  " */",
  "function videoShadow($, size) {",
  "  var id = $.uid('vsh'), d = Math.max(1.5, (size || 64 * $.k) * 0.034);",
  `  $.def('<filter id="' + id + '" x="-6%" y="-25%" width="112%" height="160%"><feDropShadow dx="0" dy="' + $.fx(d * 1.15) + '" stdDeviation="' + $.fx(d * 1.7) + '" flood-color="#000000" flood-opacity="0.62"/></filter>');`,
  `  return 'filter="url(#' + id + ')"';`,
  "}",
].join("\n");

/**
 * The runtime's pill ($.chip) and button ($.button) place their label a fixed fraction of its size from the
 * top, which centres no face exactly and sits some (Anton, Bricolage, the serifs) visibly high or low. This
 * rewrites those two placements to centre the label's capitals in the shape. Each change stays on its own line,
 * so error line numbers are unchanged; it throws when the engine's source has changed shape, so a sync that
 * touches these lines is noticed instead of silently losing the fix.
 */
export function withLabelCentring(runtime: string): string {
  const cap = `var MMCAP = function (f) { var m = ${table()}[String(familyName(f)).toLowerCase()]; return m ? m[0] : 0.728; };`;
  // Text set in the brand's accent on a ground it is too pale (or too dark) for is deepened toward the text colour
  // until it reads (3:1): an accent is chosen for fills, and a pale one disappears as type.
  const read =
    'var MMCR = function (a, b) { var L = function (hex) { var h = String(hex).replace("#", ""); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; var n = parseInt(h.slice(0, 6), 16); if (h.length < 6 || !isFinite(n)) return -1; var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); }; var x = L(a), y = L(b); return x < 0 || y < 0 ? 0 : (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }; ' +
    "var MMREAD = function (col) { if (col !== c.accent && col !== c.accent2 && col !== c.green && col !== c.red) return col; var r0 = MMCR(col, c.bg); if (!r0 || r0 >= 3.3) return col; for (var p = 0.1; p <= 1.001; p += 0.1) { var m = mix(col, c.fg, p); if (MMCR(m, c.bg) >= 3.3) return m; } return c.fg; };";
  const edits: Array<[RegExp, string]> = [
    // The table and its reader, beside the baseline constant every text call uses.
    [/var ASC = 0\.8;/, `var ASC = 0.8; ${cap} ${read}`],
    // $.text: an accent fill that does not read on the ground is deepened.
    [/' fill="' \+ fill\(o\.fill, c\.fg\) \+ '"' \+ \(o\.ls \? ' letter-spacing=/, `' fill="' + MMREAD(fill(o.fill, c.fg)) + '"' + (o.ls ? ' letter-spacing=`],
    // $.chip: the label's capitals centred in the pill.
    [/return out \+ text\(str, \{ x: cx, y: y \+ pad\[0\] - size \* 0\.02, /, 'return out + text(str, { x: cx, y: y + sz.h / 2 - size * (0.8 - MMCAP(fill(o.family, st ? faces.text.family : "Inter")) / 2), '],
    // $.button: the same, on the button's centre line.
    [/out \+= text\(lab, withFace\(\{ x: tx, y: cy - size \* 0\.52, /, 'out += text(lab, withFace({ x: tx, y: cy - size * (0.8 - MMCAP(fill(o.family, st ? faces.text.family : "Inter")) / 2), '],
  ];
  // Muted text is the text colour at 60%: on a mid-tone ground (a red, a cobalt, a green field) that falls under
  // what reads. Its strength is raised, only as far as needed, until it reads there (4.5:1).
  edits.push([
    /c\.mute = rgba\(c\.fg, 0\.6\);/,
    'c.mute = rgba(c.fg, (function () { var P = function (hex) { var h = String(hex).replace("#", ""); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; var n = parseInt(h.slice(0, 6), 16); return h.length < 6 || !isFinite(n) ? null : [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }; var b = P(c.bg), f = P(c.fg); if (!b || !f) return 0.6; var lin = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; var L = function (r) { return 0.2126 * lin(r[0]) + 0.7152 * lin(r[1]) + 0.0722 * lin(r[2]); }; var lb = L(b); for (var a = 0.6; a < 0.999; a += 0.05) { var m = [b[0] + (f[0] - b[0]) * a, b[1] + (f[1] - b[1]) * a, b[2] + (f[2] - b[2]) * a], lm = L(m); if ((Math.max(lm, lb) + 0.05) / (Math.min(lm, lb) + 0.05) >= 4.5) return a; } return 1; })());',
  ]);
  let out = runtime;
  for (const [re, line] of edits) {
    if (!re.test(out)) throw new Error(`Volito: the engine runtime changed shape (${re.source}) — update src/metrics.ts`);
    out = out.replace(re, () => line);
  }
  return out;
}

/**
 * The runtime's $.on(fill) picks ink or paper by a plain brightness cut, which puts light text on mid-tone fills
 * (orange, pink, lime, green) where it is hard to read (2–2.9:1). This rewrites it to keep that choice when it
 * reads (3:1 or better by the WCAG ratio) and take the other colour when it does not and the other reads better.
 * One line, so line numbers are unchanged; it throws when the engine's line has changed shape.
 */
export function withReadableOn(runtime: string): string {
  const re = /var onColor = function \(bgHex\) \{ return lum\(bgHex\) > 0\.55 \? c\.ink : c\.paper; \};/;
  if (!re.test(runtime)) throw new Error("Volito: the engine runtime changed shape (onColor) — update src/metrics.ts");
  const line =
    "var onColor = function (bgHex) { " +
    "var rl = function (hex) { var h = String(hex).replace(\"#\", \"\"); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; var n = parseInt(h.slice(0, 6), 16); if (!isFinite(n)) return 0.2; var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); }; " +
    "var cr = function (a, b) { var x = rl(a), y = rl(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }; " +
    "var p = cr(bgHex, c.paper), i = cr(bgHex, c.ink); " +
    "if (lum(bgHex) > 0.55) return i >= 3 || i >= p ? c.ink : c.paper; " +
    "return p >= 3 || p >= i ? c.paper : c.ink; };";
  return runtime.replace(re, () => line);
}
