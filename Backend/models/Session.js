const mongoose = require("mongoose");

const DetectionSchema = new mongoose.Schema({
  object: String,
  confidence: Number,
  timestamp: Number,
  screenshot: String,
});

module.exports = mongoose.model("Session", {
  userId: String,
  videoPath: String,
  detections: [DetectionSchema],
  createdAt: { type: Date, default: Date.now },
});
