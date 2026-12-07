function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H, A = safeArea($), M = motion($, t), tin = $.beat("in", 0.2), head = String(p.headline || ""), beside = A.wide && head, app = String(p.app || "");
  let s = stageOn($, M, { light: [beside ? 0.68 : 0.5, 0.46], depth: "rings" });
  const ps = phoneSize(Math.min(A.h * (head && !beside ? 0.8 : 0.98), (beside ? A.w * 0.4 : A.w * 0.84) * 2.06)), px = (beside ? A.x + A.w * 0.72 : W / 2) - ps.w / 2, py = H / 2 - ps.h / 2 + (head && !beside ? 60 * k : 0);
  // The beats, in order.
  const t0 = tin + 0.7, typed = t0 + app.length / 12, page = typed + 0.5, tap = page + 1.1, dl = tap + 0.25, got = dl + 1.4, tap2 = got + 0.7, open = tap2 + 0.25;
  const F = function (size, weight, role) { const f = $.font(role || "text"); return { family: f.family, weight: weight || f.weight, size: size }; };
  const iconTile = function (x, y, sz) { return $.media && $.media.photo ? $.image("photo", x, y, sz, sz, { r: sz * 0.23, fit: "cover" }) : $.rect(x, y, sz, sz, { r: sz * 0.23, fill: c.accent }) + $.icon(p.icon || "lock", x + sz * 0.22, y + sz * 0.22, sz * 0.56, { color: $.on(c.accent), sw: 2.2 }); };
  let m = $.rect(0, 0, 390, 844, { fill: c.surface }), btn = null;
  if (t < open) {
    const onPage = $.E.out3($.seg(t, page, page + 0.4)), q = app.slice(0, Math.max(0, Math.floor((t - t0) * 12)));
    // The search field, then the app's page sliding up under it.
    m += $.text("Search", Object.assign({}, F(34, 800, "display"), { x: 24, y: 70, fill: c.fg })) + $.rect(20, 124, 350, 48, { r: 14, fill: $.rgba(c.fg, 0.07) }) + $.icon("search", 32, 136, 24, { color: c.mute, sw: 2 }) + $.text(q || "Apps and games", Object.assign({}, F(19, 500), { x: 66, y: 137, fill: q ? c.fg : c.mute })) + (t < page && Math.floor(t * 2.6) % 2 === 0 ? $.rect(68 + $.measure(q, F(19, 500)), 134, 2, 28, { fill: c.accent }) : "");
    if (onPage > 0) {
      const y = 206 + (1 - onPage) * 60, g = $.seg(t, dl, got), have = t >= got, bx = 150, by = y + 78, bw = have ? 86 : 78, pressA = $.bump(t, tap, 0.06, 0.2), pressB = $.bump(t, tap2, 0.06, 0.2);
      let pg = iconTile(24, y, 110) + $.text(app, Object.assign({}, F(28, 800, "display"), { x: 150, y: y + 4, fill: c.fg })) + $.text(String(p.kind || ""), Object.assign({}, fitFont($, String(p.kind || ""), "text", 16, 216, { weight: 500 }), { x: 150, y: y + 42, fill: c.mute }));
      if (t >= dl && !have) pg += $.circle(bx + 20, by + 18, 15, { stroke: $.rgba(c.fg, 0.14), sw: 3.5 }) + $.ring(bx + 20, by + 18, 15, g, { color: c.accent, sw: 3.5, bg: "none" }) + $.rect(bx + 14, by + 12, 12, 12, { r: 2, fill: c.accent });
      else pg += $.g({ transform: $.tf({ s: 1 - 0.1 * (pressA + pressB), ox: bx + bw / 2, oy: by + 18 }) }, $.rect(bx, by, bw, 36, { r: 18, fill: have ? c.accent : $.rgba(c.accent, 0.16) }), $.text(have ? "OPEN" : "GET", Object.assign({}, F(16, 800), { x: bx + bw / 2, y: midY($, F(16, 800), by + 18), anchor: "middle", fill: have ? $.on(c.accent) : readable($, c.accent, c.surface) })));
      pg += $.line(24, y + 144, 366, y + 144, { stroke: c.line, sw: 1 });
      [["4.8", "RATING"], ["4+", "AGE"], ["No. 3", "UTILITIES"]].forEach(function (st, i) { pg += $.text(st[0], Object.assign({}, F(20, 800, "display"), { x: 82 + i * 114, y: y + 160, anchor: "middle", fill: c.fg })) + $.text(st[1], Object.assign({}, F(10, 700, "mono"), { x: 82 + i * 114, y: y + 190, anchor: "middle", fill: c.mute })); });
      for (let i = 0; i < 2; i++) pg += $.rect(24 + i * 178, y + 226, 164, 300, { r: 22, fill: $.mix(c.surface, i ? c.accent2 : c.accent, 0.22) }) + $.rect(44 + i * 178, y + 250, 90, 12, { r: 6, fill: $.rgba(c.fg, 0.2) }) + $.rect(44 + i * 178, y + 274, 124, 10, { r: 5, fill: $.rgba(c.fg, 0.1) });
      m += $.g({ op: onPage }, pg);
      btn = [bx + bw / 2, by + 18];
    }
  } else {
    // Opened: the icon, large, and the one thing it has to say.
    const a = $.E.out3($.seg(t, open, open + 0.5)), st = String(p.status || "");
    m += $.rect(0, 0, 390, 844, { fill: $.mix(c.surface, c.accent, 0.12) }) + $.g({ op: a, transform: $.tf({ s: 0.8 + 0.2 * Math.min(1.1, $.pop(t, open)), ox: 195, oy: 340 }) }, [0, 1, 2].map(function (i) { const u = (t * 0.5 + i / 3) % 1; return $.circle(195, 340, 90 + u * 110, { stroke: c.accent, sw: 3, op: 0.5 * (1 - u) }); }).join(""), iconTile(115, 260, 160)) +
      $.text(st, Object.assign({}, fitFont($, st, "display", 30, 330), { x: 195, y: 470, anchor: "middle", fill: c.fg, op: $.fadeIn(t, open + 0.35, 0.4) })) + $.g({ op: $.fadeIn(t, open + 0.6, 0.4) }, $.rect(115, 530, 160, 40, { r: 20, fill: c.green }), $.text("Connected", Object.assign({}, F(16, 800), { x: 195, y: midY($, F(16, 800), 550), anchor: "middle", fill: $.on(c.green) })));
  }
  s += M.part("phone", { at: tin, in: "rise", distance: 70, dur: 0.8, out: "fade", box: { x: px, y: py, w: ps.w, h: ps.h } }, phone($, px, py, ps.w, m, { screen: c.surface }));
  // The pointer: in for the first tap, back for the second.
  if (btn && t > page + 0.3 && t < open + 0.2) {
    const at = [px + ps.bez + btn[0] * ps.s, py + ps.bez + btn[1] * ps.s], home = [at[0] + 120 * k, at[1] + 190 * k], pos = t < tap + 0.4 ? glideTo($, t, page + 0.4, tap - 0.05, home, at) : t < tap2 - 0.5 ? glideTo($, t, tap + 0.5, tap + 1, at, [at[0] + 60 * k, at[1] + 90 * k]) : glideTo($, t, tap2 - 0.5, tap2 - 0.05, [at[0] + 60 * k, at[1] + 90 * k], at);
    s += M.part("cursor", { at: page + 0.3, in: "fade", dur: 0.25, out: "none" }, pointerAt($, t, pos, t < tap2 - 0.4 ? tap : tap2));
  }
  if (head) { const lay = setHeadline($, head, beside ? { x: A.x, y: H / 2 - 80 * k, maxW: A.w * 0.42, size: 96 * k, lines: 3, anchor: "start" } : { x: W / 2, y: A.y, maxW: A.w * 0.92, size: 76 * k, lines: 2 }); s += drawHeadline($, M, "headline", lay, tin + 0.4, {}); }
  return s;
}
function sound($) {
  const tin = $.beat("in", 0.2), app = String($.data.app || ""), t0 = tin + 0.7, typed = t0 + app.length / 12, page = typed + 0.5, tap = page + 1.1, got = tap + 1.65, tap2 = got + 0.7;
  return { cues: [{ at: t0, kind: "type", dur: Math.max(0.2, typed - t0), level: 0.7 }, { at: page, kind: "whoosh", dur: 0.35, level: 0.5 }, { at: tap, kind: "click" }, { at: tap + 0.25, kind: "riser", dur: 1.3, level: 0.4 }, { at: got, kind: "ding", note: "G5", level: 0.7 }, { at: tap2, kind: "click" }, { at: tap2 + 0.25, kind: "pop" }, { at: tap2 + 0.6, kind: "shimmer", dur: 1, level: 0.5 }], auto: false };
}
