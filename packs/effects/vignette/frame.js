function frame(t, $) {
  const p = $.data, D = $.dur, fade = Number(p.fade), life = (fade > 0 ? $.E.out3($.seg(t, 0, fade)) : 1) * (1 - $.seg(t, D - Math.min(0.5, D * 0.2), D));
  return $.vignette({ color: p.tint || "#000000", a: Number(p.strength) * life * (1 + Number(p.breathe) * 0.25 * Math.sin(t * 1.4)), inner: Number(p.reach) });
}
