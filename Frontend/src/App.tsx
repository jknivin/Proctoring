import ProctorCamera from "./components/ProctorCamera";
import RF from "./components/RF.js"
import OnnxDetector from "./components/TensorFlowYOLO.js";
import YoloDetector from "./components/YoloDetector.js";

export default function App() {
  return (
    <div style={{ padding: 16 }}>
      {/* <h2>Proctoring – Prediction Only</h2> */}
      <ProctorCamera />
      {/* <RF/> */}
      {/* <YoloDetector/> */}
      {/* <OnnxDetector/> */}
    </div>
  );
}
