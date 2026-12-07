function frame(t, $) {
  return bubbleMap($, motion($, t), t, $.data, function (box) { return regionMap($, "us", box); });
}
