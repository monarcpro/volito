function frame(t, $) {
  return flowMap($, motion($, t), t, $.data, function (box) { return regionMap($, "india", box); }, "india", "Map © DataMeet India community");
}
