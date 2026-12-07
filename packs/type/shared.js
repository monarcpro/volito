// Kinetic type on the brand's ground (and its pattern). Text sits inside the title-safe area.
function ground(M, $, t) {
  return M.part("ground", { in: "none", out: "fade", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: $.W, h: $.H } }));
}
/** Words with *marks* → [{ word, marked }]. */
function markedWords(str) {
  const out = [];
  String(str || "").split(/\s+/).filter(Boolean).forEach(function (w) {
    const m = /^\*(.*)\*([.,!?;:]*)$/.exec(w);
    out.push(m ? { word: m[1] + m[2], marked: true } : { word: w.replace(/\*/g, ""), marked: false });
  });
  return out;
}
/** A lit ground for type: the brand's ground, one soft light behind the words and darker edges. o: x, y (0–1 of the frame), tone, strength, reach. */
function litGround(M, $, t, o) {
  o = o || {};
  var W = $.W, H = $.H, c = $.c, day = $.style.mode === "light";
  var lx = (o.x === undefined ? 0.5 : o.x) * W, ly = (o.y === undefined ? 0.46 : o.y) * H, R = Math.max(W, H) * (o.reach || 0.6), tone = o.tone || c.accent, st = o.strength === undefined ? 1 : o.strength;
  var a = $.uid("lg"), b = $.uid("lv"), dark = day ? c.ink : "#000000";
  $.def('<radialGradient id="' + a + '" gradientUnits="userSpaceOnUse" cx="' + $.fx(lx) + '" cy="' + $.fx(ly) + '" r="' + $.fx(R) + '"><stop offset="0" stop-color="' + tone + '" stop-opacity="' + $.fx((day ? 0.2 : 0.4) * st) + '"/><stop offset="0.45" stop-color="' + tone + '" stop-opacity="' + $.fx((day ? 0.07 : 0.15) * st) + '"/><stop offset="1" stop-color="' + tone + '" stop-opacity="0"/></radialGradient>');
  $.def('<radialGradient id="' + b + '" gradientUnits="userSpaceOnUse" cx="' + $.fx(W / 2) + '" cy="' + $.fx(H / 2) + '" r="' + $.fx(Math.hypot(W, H) * 0.56) + '"><stop offset="0.5" stop-color="' + dark + '" stop-opacity="0"/><stop offset="1" stop-color="' + dark + '" stop-opacity="' + (day ? 0.09 : 0.5) + '"/></radialGradient>');
  var r = '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="url(#', rings = "";
  // A quiet layer of depth round the light: rings that thin out as they widen.
  if (o.rings !== false) for (var i = 1; i <= 6; i++) rings += '<circle cx="' + $.fx(lx) + '" cy="' + $.fx(ly) + '" r="' + $.fx(R * 0.17 * i) + '" fill="none" stroke="' + $.rgba(c.fg, (day ? 0.07 : 0.085) * (1 - i / 8)) + '" stroke-width="' + $.fx(1.5 * $.k) + '"/>';
  return M.part("ground", { "in": "none", out: "none", vary: false }, $.panel(t, { box: { x: 0, y: 0, w: W, h: H }, glow: false, grid: false }) + r + a + ')"/>' + rings + r + b + ')"/>');
}
/** The accent as type on a lit ground: it must read even where the light (the same hue) is brightest. */
function accentInk($) { return readable($, $.c.accent, $.mix($.c.bg, $.c.accent, 0.4), 3.4); }
/** A small label over a headline: a square in the accent, then tracked capitals in the mono face. Returns { m, w, h }; anchor "middle" centres it on x. */
function kickerLabel($, str, x, y, o) {
  o = o || {};
  var size = o.size || 30 * $.k, f = Object.assign({}, $.font("mono"), { size: size, ls: 0.14 });
  var text = String(str || "").toUpperCase(), tw = $.measure(text, f) + f.ls * size * text.length, sq = size * 0.5, gap = size * 0.55;
  var w = sq + gap + tw, left = (o.anchor || "middle") === "middle" ? x - w / 2 : x;
  var mid = y + capSize($, f) / 2;
  return { m: $.rect(left, mid - sq / 2, sq, sq, { r: sq * 0.2, fill: o.color || $.c.accent }) + $.text(text, Object.assign({}, f, { x: left + sq + gap, y: capTopY($, f, y), fill: o.fill || $.c.mute })), w: w, h: capSize($, f), x: left };
}
