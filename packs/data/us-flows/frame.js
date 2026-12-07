function frame(t, $) {
  return flowMap($, motion($, t), t, $.data, function (box) { return regionMap($, "us", box); }, "us");
}
