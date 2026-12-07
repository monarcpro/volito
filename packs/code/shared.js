// Volito Code — code as the subject of a shot. A snippet is plain text (a longtext prop); these helpers colour it,
// size it to its window and draw it one character cell at a time, so typing, diffs, morphs and scrolls are all
// sums over the same grid. An editor keeps its own dark colours in any brand; the brand's accent is the keyword
// colour and the cursor.

/** The editor's colours. name: "midnight" (the default), "modern" (a greyer, flatter dark) or "pro" (black, grey text, a lime cursor). */
function codeTheme($, name) {
  var accent = readable($, $.c.accent, "#0F1117", 4.5);
  var T = { bg: "#0F1117", panel: "#161922", bar: "#12151C", line: "rgba(255,255,255,0.08)", fg: "#E6E8EE", mute: "#8089A0", kw: accent, str: "#9BE28A", num: "#F5B05A", fn: "#7CC4FF", type: "#C8A6FF", punct: "#A8B0C0", caret: accent, add: "#3FB950", del: "#F85149" };
  if (name === "modern") { T.bg = "#1F1F1F"; T.panel = "#181818"; T.bar = "#181818"; T.fg = "#D4D4D4"; T.mute = "#6A9955"; T.kw = "#569CD6"; T.str = "#CE9178"; T.num = "#B5CEA8"; T.fn = "#DCDCAA"; T.type = "#4EC9B0"; T.punct = "#D4D4D4"; T.caret = "#AEAFAD"; }
  if (name === "pro") { T.bg = "#000000"; T.panel = "#0A0A0A"; T.bar = "#1C1C1E"; T.fg = "#C7C7C7"; T.mute = "#8E8E8E"; T.kw = "#C7C7C7"; T.str = "#C7C7C7"; T.num = "#C7C7C7"; T.fn = "#FFFFFF"; T.type = "#C7C7C7"; T.punct = "#C7C7C7"; T.caret = "#A6E22E"; }
  return T;
}

/** Words that are keywords in one of the languages. */
function codeWords() { return " const let var function return if else for while do switch case break continue import from export default class extends new await async try catch finally throw typeof instanceof in of this super true false null undefined void yield static get set def elif lambda None True False and or not pass with as is print fn pub use impl struct enum match mut type interface public private protected readonly package func go defer select chan map range nil "; }

/** A line of code as tokens: [{ t: text, k: "kw" | "str" | "num" | "fn" | "type" | "com" | "punct" | "id" | "ws" }]. Good enough for JS, TS, Python, Go, Rust and shell. */
function codeTokens(line) {
  var out = [], s = String(line == null ? "" : line), i = 0, n = s.length;
  var push = function (t, k) { if (t) out.push({ t: t, k: k }); };
  while (i < n) {
    var ch = s[i], rest = s.slice(i), m;
    if (ch === "/" && s[i + 1] === "/") { push(rest, "com"); break; }
    if (ch === "#" && (i === 0 || /\s/.test(s[i - 1]))) { push(rest, "com"); break; }
    if (ch === '"' || ch === "'" || ch === "`") { var j = i + 1; while (j < n && s[j] !== ch) j += s[j] === "\\" ? 2 : 1; push(s.slice(i, Math.min(n, j + 1)), "str"); i = Math.min(n, j + 1); continue; }
    if ((m = /^\s+/.exec(rest))) { push(m[0], "ws"); i += m[0].length; continue; }
    if ((m = /^\d[\d_]*(\.\d+)?[a-z%]*/i.exec(rest))) { push(m[0], "num"); i += m[0].length; continue; }
    if ((m = /^[A-Za-z_$][\w$]*/.exec(rest))) {
      var w = m[0], after = s[i + w.length];
      push(w, codeWords().indexOf(" " + w + " ") >= 0 ? "kw" : after === "(" ? "fn" : /^[A-Z]/.test(w) ? "type" : "id");
      i += w.length; continue;
    }
    push(ch, "punct"); i++;
  }
  return out;
}

/** The colour of a token kind. */
function codeColor(T, k) { return k === "kw" ? T.kw : k === "str" ? T.str : k === "num" ? T.num : k === "fn" ? T.fn : k === "type" ? T.type : k === "com" ? T.mute : k === "punct" ? T.punct : T.fg; }

/** Lines of a snippet: tabs become two spaces, trailing blank lines go, at most `max` lines. */
function codeLines(text, max) {
  var ls = String(text == null ? "" : text).replace(/\t/g, "  ").replace(/\r/g, "").split("\n");
  while (ls.length && !ls[ls.length - 1].trim()) ls.pop();
  return ls.slice(0, max || 40);
}

/**
 * How a snippet sets in a box: the biggest size (≤ o.max, ≥ o.min) at which its longest line and all its lines
 * fit. Returns { size, cw (a character's width), lh (a line's height), x (where column 0 starts), y (the first
 * line's top), gutter, font, rows, cols }. o: gutter (true draws line numbers), max, min, pad, rows (lines to fit).
 */
function codeGrid($, lines, b, o) {
  o = o || {};
  var mono = Object.assign({}, $.font("mono"), { weight: 500, ls: 0 }), ref = $.measure("0000000000", Object.assign({}, mono, { size: 100 })) / 1000;
  var cols = Math.max(o.cols || 0, Math.max.apply(null, lines.map(function (l) { return Array.from(l).length; }).concat([8]))), rows = o.rows || lines.length, pad = o.pad === undefined ? b.h * 0.07 : o.pad;
  var gut = o.gutter === false ? 0 : String(lines.length + (o.from || 1) - 1).length + 2;
  var size = Math.min(o.max || 60 * $.k, (b.w - pad * 2) / ((cols + gut) * ref), (b.h - pad * 2) / (rows * 1.55));
  size = Math.max(o.min || 16 * $.k, size);
  var cw = size * ref, lh = size * 1.55;
  return { size: size, cw: cw, lh: lh, x: b.x + pad + gut * cw, y: b.y + pad + ((b.h - pad * 2) - rows * lh) / 2 * (o.top ? 0 : 1), gutter: gut, gx: b.x + pad, font: Object.assign({}, mono, { size: size }), rows: rows, cols: cols };
}

/**
 * One line of code at row y, coloured. o: shown (characters drawn, from the left: for typing), op, dim (0–1 greys
 * it), from/to (draw only these columns), dx (shift in px), color (one colour for all of it).
 */
function codeLine($, T, G, line, y, o) {
  o = o || {};
  var toks = codeTokens(line), col = 0, m = "", shown = o.shown === undefined ? 1e9 : o.shown, f = G.font, ty = y + (G.lh - f.size) / 2;
  for (var i = 0; i < toks.length; i++) {
    var tk = toks[i], len = Array.from(tk.t).length;
    if (tk.k !== "ws" && col < shown) {
      var txt = col + len > shown ? Array.from(tk.t).slice(0, Math.max(0, shown - col)).join("") : tk.t, fill = o.color || codeColor(T, tk.k);
      if (o.dim) fill = $.mix(fill, T.bg, Math.min(1, o.dim));
      if (txt) m += $.text(txt, Object.assign({}, f, { within: { x: -1e5, y: -1e5, w: 2e5, h: 2e5 }, x: G.x + col * G.cw + (o.dx || 0), y: ty, fill: fill, italic: tk.k === "com", op: o.op }));
    }
    col += len;
  }
  return m;
}

/** A line number in the gutter. */
function codeNumber($, T, G, n, y, o) {
  o = o || {};
  if (!G.gutter) return "";
  return $.text(String(n), Object.assign({}, G.font, { x: G.x - G.cw * 2, y: y + (G.lh - G.font.size) / 2, anchor: "end", fill: o.color || $.mix(T.mute, T.fg, 0.3), op: o.op === undefined ? 1 : o.op }));
}

/** The caret: a block or a bar at (col, row). */
function codeCaret($, T, G, col, y, t, o) {
  o = o || {};
  if (o.blink !== false && Math.floor(t * 2.1) % 2 === 1) return "";
  return $.rect(G.x + col * G.cw, y + G.lh * 0.14, o.block ? G.cw : Math.max(2, G.cw * 0.16), G.lh * 0.72, { fill: T.caret, op: o.block ? 0.9 : 1 });
}

/**
 * An editor window: a dark card with a title bar (three dots and a file tab). Returns { m, body: { x, y, w, h } }.
 * o: file (the tab's name), lang (a small tag at the right), r, shadow.
 */
function codeWindow($, x, y, w, h, T, o) {
  o = o || {};
  var k = $.k, bar = Math.max(50 * k, Math.min(64 * k, h * 0.085)), r = o.r === undefined ? Math.min(22 * k, Math.max(10 * k, $.style.radius)) : o.r;
  var m = $.rect(x, y, w, h, { r: r, fill: T.bg, stroke: T.line, sw: 1.5 * k, shadow: o.shadow === undefined ? "lg" : o.shadow });
  m += $.clip(x, y, w, h, r, $.rect(x, y, w, bar, { fill: T.bar }));
  var dots = ["#FF5F57", "#FEBC2E", "#28C840"];
  for (var i = 0; i < 3; i++) m += $.circle(x + bar * 0.6 + i * bar * 0.44, y + bar / 2, bar * 0.135, { fill: o.plain ? "rgba(255,255,255,0.2)" : dots[i] });
  var f = Object.assign({}, $.font("mono"), { size: Math.max(22 * k, bar * 0.4), weight: 500 });
  if (o.file) {
    var tw = $.measure(o.file, f) + bar * 1.1, tx = x + bar * 2.2;
    m += $.rect(tx, y + bar * 0.16, tw, bar * 0.84, { r: bar * 0.18, fill: T.bg }) + $.rect(tx, y + bar * 0.6, tw, bar * 0.4, { fill: T.bg }) + $.rect(tx, y + bar * 0.16, tw, 3 * k, { r: 1.5 * k, fill: T.kw }) + $.text(o.file, Object.assign({}, f, { x: tx + tw / 2, y: midY($, f, y + bar * 0.58), anchor: "middle", fill: T.fg }));
  }
  if (o.lang) m += $.text(String(o.lang).toUpperCase(), Object.assign({}, f, { x: x + w - bar * 0.6, y: midY($, f, y + bar / 2), anchor: "end", fill: T.mute, ls: 0.1 }));
  m += $.line(x, y + bar, x + w, y + bar, { stroke: T.line, sw: 1.5 * k });
  return { m: m, bar: bar, r: r, body: { x: x, y: y + bar, w: w, h: h - bar } };
}

/**
 * The box a code window takes on the frame: wide and centred, with room for a headline above when `top` px are
 * kept. Given the snippet's lines, a window on a tall or square frame is only as high as the code needs.
 */
function codeBox($, top, lines) {
  var A = safeArea($), h = A.h - (top || 0), w = Math.min(A.w * (A.wide ? 0.84 : 0.98), h * (A.wide ? 1.9 : 0.86)), hh = Math.min(h, w / (A.wide ? 1.72 : A.tall ? 0.72 : 1.05));
  if (lines && lines.length && !A.wide) {
    var ref = $.measure("0000000000", Object.assign({}, $.font("mono"), { weight: 500, ls: 0, size: 100 })) / 1000;
    var cols = Math.max.apply(null, lines.map(function (l) { return Array.from(l).length; }).concat([8])) + String(lines.length).length + 2, size = Math.min(60 * $.k, (w * 0.9) / (cols * ref));
    hh = Math.max(A.h * 0.28, Math.min(hh, 64 * $.k + lines.length * size * 1.55 + w * 0.2));
  }
  return { x: $.W / 2 - w / 2, y: A.y + (top || 0) + (h - hh) / 2, w: w, h: hh };
}

/** A soft dark ground behind an editor: the brand's ground, lit from above in the accent. */
function codeGround($, M) {
  var W = $.W, H = $.H, c = $.c, day = $.style.mode === "light";
  return M.part("ground", { "in": "none", out: "none", vary: false }, $.panel(0, { box: { x: 0, y: 0, w: W, h: H }, glow: false, grid: false }) + $.glow(0, W * 0.5, H * 0.3, { r: Math.max(W, H) * 0.62, color: c.accent, a: day ? 0.16 : 0.34 }) + $.glow(0, W * 0.9, H * 1.0, { r: Math.max(W, H) * 0.5, color: c.accent2, a: day ? 0.08 : 0.14 }) + $.vignette({ a: day ? 0.12 : 0.45 }));
}
