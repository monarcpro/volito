function frame(t, $) {
  var p = $.data, k = $.k, M = motion($, t), pro = p.look === "pro", T = codeTheme($, pro ? "pro" : "midnight"), tin = $.beat("in", 0.2);
  var steps = (p.steps || []).slice(0, 5), b = codeBox($), win = codeWindow($, b.x, b.y, b.w, b.h, T, { plain: pro }), body = win.body, pr = String(p.prompt || "$") + " ";
  var s = codeGround($, M), tf = Object.assign({}, $.font("mono"), { size: Math.max(22 * k, win.bar * 0.42), weight: 500 });
  s += M.part("window", { at: tin, "in": "rise", distance: 50, dur: 0.7, ease: "expo", out: "none", box: b }, win.m + $.text(String(p.title || ""), Object.assign({}, tf, { x: b.x + b.w / 2, y: midY($, tf, b.y + win.bar / 2), anchor: "middle", fill: T.mute })));
  // Lay the whole session out first, so the type size fits it; then reveal it by time.
  var rows = [], at = tin + 0.8;
  steps.forEach(function (st) {
    var cmd = String(st.cmd || ""), outs = String(st.out || "").split(";").map(function (q) { return q.trim(); }).filter(Boolean);
    rows.push({ k: "cmd", t: cmd, at: at }); at += cmd.length / p.speed + 0.45;
    outs.forEach(function (o) { rows.push({ k: "out", t: o, at: at }); at += 0.28; });
    at += 0.35;
  });
  rows.push({ k: "cmd", t: "", at: at });
  var G = codeGrid($, rows.map(function (r) { return (r.k === "cmd" ? pr : "") + r.t; }), body, { gutter: false, top: true, pad: body.h * 0.07, max: 44 * k, rows: Math.max(rows.length, 7) }), m = "";
  rows.forEach(function (r, i) {
    if (t < r.at) return;
    var y = G.y + i * G.lh, ty = y + (G.lh - G.font.size) / 2;
    if (r.k === "cmd") {
      var n = Math.max(0, Math.min(r.t.length, Math.floor((t - r.at) * p.speed))), last = i === rows.length - 1, typing = n < r.t.length;
      m += $.text(pr.trim(), Object.assign({}, G.font, { x: G.x, y: ty, fill: pro ? T.fg : T.str })) + $.text(r.t.slice(0, n), Object.assign({}, G.font, { x: G.x + pr.length * G.cw, y: ty, fill: T.fn }));
      var next = rows[i + 1];
      if (!next || t < next.at) m += codeCaret($, T, G, pr.length + n, y, t, { block: true, blink: !typing || last });
      if (r.t) $.typed(t, r.at, r.t, p.speed);
    } else { m += $.text(r.t, Object.assign({}, G.font, { x: G.x, y: ty, fill: /^(ok|done|success|✓)/i.test(r.t) ? T.str : T.mute, op: $.fadeIn(t, r.at, 0.12) })); $.bump(t, r.at); }
  });
  return s + M.part("session", { at: tin + 0.5, "in": "fade", dur: 0.3, out: "none", vary: false, box: body }, $.clip(body.x, body.y, body.w, body.h, 0, m));
}
