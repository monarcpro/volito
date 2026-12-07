function frame(t, $) {
  const p = $.data, c = $.c, W = $.W, H = $.H;
  const A = safeArea($), M = motion($, t);
  const k = $.k * (A.tall ? 1.25 : 1.2);
  const tin = landOn($, p.name, $.beat("in", 0.15));
  const right = p.side === "right", side = right ? "right" : "left";
  const name = String(p.name || "").toUpperCase(), role = String(p.role || "").toUpperCase();
  const ground = "#0E1014", ink = "#FFFFFF";
  const maxW = A.w * (A.tall ? 0.92 : 0.56);
  const padX = 36 * k;
  const nf = fitFont($, name, "display", 84 * k, maxW - padX * 2, { ls: -0.01 });
  const bw = $.measure(name, nf) + padX * 2, bh = capSize($, nf) + 56 * k;
  // The tag is a tab on the block's top edge: never wider than the block it sits on.
  const tf = fitFont($, role, "mono", 26 * k, (bw - 32 * k) / (1 + 0.1 * 1.7), { ls: 0.1, weight: 700 });
  const tw = role ? Math.min(bw, $.measure(role, tf) + tf.size * 0.1 * role.length + 32 * k) : 0, th = tf.size * 1.9;
  const y = (A.tall ? H * 0.66 : A.square ? H * 0.74 : H * 0.78) - bh / 2;
  const x = right ? W - A.x - bw : A.x;
  const tx = right ? x + bw - tw : x, ty = y - th;
  const leave = { out: "wipe", outFrom: side, outDur: 0.3 };
  let s = M.part("block", Object.assign({ at: tin, in: "wipe", from: side, dur: 0.4, ease: "expo", box: { x: x, y: y, w: bw, h: bh } }, leave), $.rect(x, y, bw, bh, { fill: ground, shadow: "lg" }));
  s += $.clip(x, y, bw, bh, 0, M.text("name", Object.assign({ at: tin + 0.16, in: "slide", from: "down", distance: 120, dur: 0.42, ease: "back" }, leave, nf, { x: right ? x + bw - padX : x + padX, y: midY($, nf, y + bh / 2), anchor: right ? "end" : "start", fill: ink }), name));
  if (role) s += M.part("tag", { at: tin + 0.42, in: "pop", origin: side, out: "pop", box: { x: tx, y: ty, w: tw, h: th } }, $.rect(tx, ty, tw, th, { fill: c.accent }) + $.text(role, Object.assign({}, tf, { x: tx + tw / 2, y: midY($, tf, ty + th / 2), anchor: "middle", fill: $.on(c.accent) })));
  return s;
}
