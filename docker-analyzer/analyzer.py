import sys
import json
import cv2
import onnxruntime as ort

video_path = sys.argv[1]

session = ort.InferenceSession("model.onnx")

cap = cv2.VideoCapture(video_path)

detections = []

frame_id = 0

while cap.isOpened():
    ret, frame = cap.read()
    if not ret:
        break

    # run inference here
    # dummy detection example
    if frame_id % 100 == 0:
        detections.append({
            "object": "phone",
            "confidence": 0.92,
            "timestamp": frame_id
        })

    frame_id += 1

print(json.dumps(detections))
