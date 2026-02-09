import React, { useEffect, useRef, useState } from "react";
import * as ort from "onnxruntime-web";

ort.env.wasm.numThreads = 1; 

const MODEL_URL = "/best1.onnx";
const CLASSES = ["book", "laptop", "phone", "tab", "watch"];
const SIZE = 640;

const OnnxDetector: React.FC = () => {
  const sessionRef = useRef<ort.InferenceSession | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  const [loading, setLoading] = useState(true);
  const [isWebcam, setIsWebcam] = useState(false);
  const [results, setResults] = useState<string[]>([]);

  // Load Model
  useEffect(() => {
    const load = async () => {
      try {
        sessionRef.current = await ort.InferenceSession.create(MODEL_URL, {
          executionProviders: ["wasm"],
        });
        setLoading(false);
        console.log("Model loaded successfully");
      } catch (e) {
        console.error("Failed to load model:", e);
      }
    };
    load();
  }, []);

  // Setup Webcam with explicit play() call
  const toggleWebcam = async () => {
    if (isWebcam) {
      const stream = videoRef.current?.srcObject as MediaStream;
      stream?.getTracks().forEach(track => track.stop());
      setIsWebcam(false);
      setResults([]);
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: { width: SIZE, height: SIZE, facingMode: "environment" } 
        });
        
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          // Ensure video plays once loaded
          videoRef.current.onloadedmetadata = () => {
            videoRef.current?.play();
          };
          setIsWebcam(true);
        }
      } catch (err) {
        alert("Camera access denied or not found");
        console.error(err);
      }
    }
  };

  // Preprocessing for YOLO (NCHW format)
  const preprocess = (source: HTMLVideoElement) => {
    const tempCanvas = document.createElement("canvas");
    tempCanvas.width = SIZE;
    tempCanvas.height = SIZE;
    const ctx = tempCanvas.getContext("2d")!;
    ctx.drawImage(source, 0, 0, SIZE, SIZE);

    const { data } = ctx.getImageData(0, 0, SIZE, SIZE);
    const floatData = new Float32Array(3 * SIZE * SIZE);

    for (let i = 0; i < SIZE * SIZE; i++) {
      floatData[i] = data[i * 4] / 255; // R
      floatData[i + SIZE * SIZE] = data[i * 4 + 1] / 255; // G
      floatData[i + 2 * SIZE * SIZE] = data[i * 4 + 2] / 255; // B
    }
    return new ort.Tensor("float32", floatData, [1, 3, SIZE, SIZE]);
  };

  const detectFrame = async () => {
    if (!sessionRef.current || !videoRef.current || !canvasRef.current || !isWebcam) return;

    if (videoRef.current.readyState === 4) {
      const inputTensor = preprocess(videoRef.current);
      const feeds = { [sessionRef.current.inputNames[0]]: inputTensor };
      
      const output = await sessionRef.current.run(feeds);
      const data = output[sessionRef.current.outputNames[0]].data as Float32Array;

      const boxes = 8400;
      let detections: any[] = [];
      const threshold = 0.4;

      for (let i = 0; i < boxes; i++) {
        let maxScore = 0;
        let classId = -1;
        for (let c = 0; c < CLASSES.length; c++) {
          const score = data[(4 + c) * boxes + i];
          if (score > maxScore) {
            maxScore = score;
            classId = c;
          }
        }

        if (maxScore > threshold) {
          const xc = data[0 * boxes + i];
          const yc = data[1 * boxes + i];
          const w = data[2 * boxes + i];
          const h = data[3 * boxes + i];
          detections.push({
            box: [xc - w / 2, yc - h / 2, w, h],
            score: maxScore,
            label: CLASSES[classId],
          });
        }
      }
      renderCanvas(detections);
    }
    
    if (isWebcam) requestAnimationFrame(detectFrame);
  };

  // Start/Stop detection loop
  useEffect(() => {
    if (isWebcam) {
      requestAnimationFrame(detectFrame);
    }
  }, [isWebcam]);

  const renderCanvas = (detections: any[]) => {
    const canvas = canvasRef.current!;
    const video = videoRef.current!;
    const ctx = canvas.getContext("2d")!;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const scaleX = canvas.width / SIZE;
    const scaleY = canvas.height / SIZE;

    setResults([...new Set(detections.map(d => d.label))]);

    detections.forEach((d) => {
      const [x, y, w, h] = d.box;
      ctx.strokeStyle = "#39FF14"; // Neon green
      ctx.lineWidth = 3;
      ctx.strokeRect(x * scaleX, y * scaleY, w * scaleX, h * scaleY);
      
      ctx.fillStyle = "#39FF14";
      ctx.font = "bold 16px Inter, sans-serif";
      ctx.fillText(`${d.label} ${(d.score * 100).toFixed(0)}%`, x * scaleX, y * scaleY - 10);
    });
  };

  return (
    <div className="min-h-screen bg-black text-white p-10 flex flex-col items-center font-sans">
      <h2 className="text-4xl font-black mb-8 tracking-tighter uppercase italic">
        Object Vision <span className="text-blue-500">v1.0</span>
      </h2>

      <button
        onClick={toggleWebcam}
        className={`px-10 py-4 rounded-xl font-bold uppercase tracking-widest transition-all ${
          isWebcam ? "bg-red-600 hover:bg-red-700" : "bg-blue-600 hover:bg-blue-700"
        }`}
      >
        {isWebcam ? "Stop Camera" : "Launch Camera"}
      </button>

      <div className="relative mt-10 rounded-2xl overflow-hidden shadow-[0_0_50px_rgba(59,130,246,0.3)] border border-white/10">
        <video
          ref={videoRef}
          muted
          playsInline
          className={`w-[640px] h-[480px] object-cover transition-opacity duration-500 ${isWebcam ? "opacity-100" : "opacity-0"}`}
        />
        <canvas
          ref={canvasRef}
          className="absolute top-0 left-0 w-full h-full pointer-events-none"
        />
        {!isWebcam && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-900/80 text-gray-500 italic">
            Camera is offline
          </div>
        )}
      </div>

      <div className="mt-8 flex gap-4">
        {results.map((r, i) => (
          <div key={i} className="px-6 py-2 bg-white/5 border border-white/10 rounded-full text-blue-400 font-bold uppercase text-xs">
            Detected: {r}
          </div>
        ))}
      </div>
    </div>
  );
};

export default OnnxDetector;