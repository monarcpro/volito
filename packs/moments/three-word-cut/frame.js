// Words, one per cut: each fills the frame on its own ground; the last stays, marked, with a line under it.
function frame(t, $) {
  const p = $.data, c = $.c, k = $.k, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const tin = $.beat("in", 0), pace = Math.max(0.25, Number(p.pace) || 0.55);
  const words = rowsText(p.words, 5).map(function (w) { return $.case(w); });
  if (!words.length) return "";
  const n = words.length, i = Math.min(n - 1, Math.max(0, Math.floor((t - tin) / pace)));
  const since = t - tin - i * pace, last = i === n - 1, line = String(p.line || "").trim();
  // Grounds take turns — the accent, the reverse — and the last word lands on the lit stage.
  const kind = last ? 0 : i % 2 === 0 ? 1 : 2;
  const ground = kind === 1 ? c.accent : c.fg, ink = kind === 0 ? c.fg : kind === 1 ? $.on(c.accent) : c.bg;
  let s = kind === 0 ? stage($, { light: [0.5, 0.5], depth: "rings", strength: 1.1 }) : $.rect(0, 0, W, H, { fill: ground });
  // One size for every word (the longest sets it), so the cuts change the word and nothing else.
  const disp = Object.assign({}, $.font("display"), { ls: -0.05 });
  let size = Math.min(A.h * (A.tall ? 0.2 : 0.46), 560 * k), widest = 1;
  words.forEach(function (w) { widest = Math.max(widest, $.measure(w, Object.assign({}, disp, { size: 100 })) / 100); });
  size = Math.min(size, (A.w * 0.94) / widest);
  const f = Object.assign({}, disp, { size: size });
  const lf = Object.assign({}, $.font("text"), { size: (A.tall ? 46 : 52) * k, weight: 500 });
  const ll = last && line ? $.wrap(line, A.w * 0.9, lf).slice(0, 2) : [];
  const cap = capSize($, f), block = cap + (ll.length ? 64 * k + ll.length * lf.size * 1.25 : 0);
  const cy = H / 2 - block / 2 + cap / 2;
  // The cut: the word arrives a touch large and settles within three frames.
  const settle = 1 + 0.07 * (1 - $.E.out3($.clamp(since / 0.16)));
  $.pop(t, tin + i * pace);
  const word = textMid($, words[i], Object.assign({}, f, { x: W / 2, cy: cy, anchor: "middle", fill: ink }));
  s += M.part("word", { in: "none", out: "none" }, '<g transform="' + $.tf({ s: settle, ox: W / 2, oy: cy }) + '">' + word + "</g>");
  if (last) {
    const w = $.measure(words[i], f);
    s += $.underline(t, tin + i * pace + 0.14, W / 2 - w * 0.46, cy + cap / 2 + size * 0.07, w * 0.92, { color: c.accent2, sw: Math.max(8 * k, size * 0.04), dur: 0.4 });
    if (ll.length) s += M.text("line", Object.assign({ at: tin + i * pace + 0.3, in: "rise", split: "lines", distance: 18, dur: 0.5 }, lf, { x: W / 2, y: cy + cap / 2 + 64 * k, anchor: "middle", fill: c.mute, lh: 1.25 }), ll.join("\n"));
  }
  // A two-frame flash on every cut but the first.
  if (i > 0 && since < 0.07) s += $.rect(0, 0, W, H, { fill: "#FFFFFF", op: 0.3 * (1 - since / 0.07) });
  return s;
}

function sound($) {
  const n = Math.min(5, ($.data.words || []).length), pace = Math.max(0.25, Number($.data.pace) || 0.55), tin = $.beat("in", 0), cues = [];
  for (let i = 0; i < n; i++) cues.push(i === n - 1 ? { at: tin + i * pace, kind: "hit", level: 1.1 } : { at: tin + i * pace, kind: "pop", pitch: i * 2 });
  if (n) cues.push({ at: tin + (n - 1) * pace, kind: "sub", level: 0.8 });
  return { cues: cues };
}
