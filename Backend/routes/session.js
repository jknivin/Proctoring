const express = require("express");
const multer = require("multer");
const Session = require("../models/Session");
const runDockerAnalysis = require("../services/dockerRunner");

const router = express.Router();

const upload = multer({ dest: "uploads/" });

router.post("/upload", upload.single("video"), async (req, res) => {
  const { detections, modelLoaded } = req.body;

  if (modelLoaded === "true") {
    // store frontend detections
    const session = await Session.create({
      videoPath: req.file.path,
      detections: JSON.parse(detections),
    });

    return res.json({ success: true, session });
  }

  // fallback -> docker analysis
  const result = await runDockerAnalysis(req.file.path);

  const session = await Session.create({
    videoPath: req.file.path,
    detections: result,
  });

  res.json({ success: true, session });
});

module.exports = router;
