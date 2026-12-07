function frame(t, $) {
  return bubbleMap($, motion($, t), t, $.data, function (box) { return regionMap($, "india", box); }, "Map © DataMeet India community");
}
