// // import { useEffect, useRef, useState } from "react";
// // import * as tf from "@tensorflow/tfjs";

// // const YoloDetector = () => {
// //   const videoRef = useRef<HTMLVideoElement | null>(null);
// //   const canvasRef = useRef<HTMLCanvasElement | null>(null);

// //   const [model, setModel] = useState<tf.GraphModel | null>(null);

// //   /* Load model */
// //   useEffect(() => {
// //     const loadModel = async () => {
// //       const loaded = await tf.loadGraphModel(
// //         "/models/yolo/model.json"
// //       );
// //       setModel(loaded);
// //       console.log("Model loaded");
// //     };

// //     loadModel();
// //   }, []);

// //   /* Setup webcam */
// //   useEffect(() => {
// //     const setupCamera = async () => {
// //       const stream = await navigator.mediaDevices.getUserMedia({
// //         video: true,
// //       });

// //       if (!videoRef.current) return;

// //       videoRef.current.srcObject = stream;

// //       await new Promise<void>((resolve) => {
// //         videoRef.current!.onloadedmetadata = () => {
// //           videoRef.current!.play();
// //           resolve();
// //         };
// //       });
// //     };

// //     setupCamera();
// //   }, []);

// //   /* Detection loop */
// //   useEffect(() => {
// //     if (!model) return;

// //     const detect = async () => {
// //       const video = videoRef.current;
// //       const canvas = canvasRef.current;

// //       if (!video || !canvas) {
// //         requestAnimationFrame(detect);
// //         return;
// //       }

// //       // Wait until video ready
// //       if (video.videoWidth === 0 || video.videoHeight === 0) {
// //         requestAnimationFrame(detect);
// //         return;
// //       }

// //       const ctx = canvas.getContext("2d");
// //       if (!ctx) return;

// //       canvas.width = video.videoWidth;
// //       canvas.height = video.videoHeight;

// //       ctx.drawImage(video, 0, 0);

// //       const input = tf.browser
// //         .fromPixels(video)
// //         .resizeNearestNeighbor([640, 640])
// //         .expandDims(0)
// //         .toFloat()
// //         .div(255);

// //       const preds = await model.executeAsync(input);

// //       console.log(preds);

// //       tf.dispose(input);

// //       requestAnimationFrame(detect);
// //     };

// //     detect();
// //   }, [model]);

// //   return (
// //     <div>
// //       <h2>Live Proctoring Detection</h2>

// //       <video
// //         ref={videoRef}
// //         autoPlay
// //         muted
// //         style={{ width: "640px" }}
// //       />

// //       <canvas ref={canvasRef} />
// //     </div>
// //   );
// // };

// // export default YoloDetector;


// import { useEffect, useRef, useState } from "react";
// import * as tf from "@tensorflow/tfjs";

// const YoloDetector = () => {
//   const videoRef = useRef<HTMLVideoElement | null>(null);
//   const canvasRef = useRef<HTMLCanvasElement | null>(null);

//   const [model, setModel] = useState<tf.GraphModel | null>(null);
//   const [detectedObjects, setDetectedObjects] = useState<string[]>([]);

//   /* Load model */
//   useEffect(() => {
//     const loadModel = async () => {
//       const loaded = await tf.loadGraphModel("/models/yolo/model.json");
//       setModel(loaded);
//       console.log("Model loaded");
//     };
//     loadModel();
//   }, []);

//   /* Setup webcam */
//   useEffect(() => {
//     const setupCamera = async () => {
//       const stream = await navigator.mediaDevices.getUserMedia({
//         video: true,
//       });

//       if (!videoRef.current) return;

//       videoRef.current.srcObject = stream;

//       await new Promise<void>((resolve) => {
//         videoRef.current!.onloadedmetadata = () => {
//           videoRef.current!.play();
//           resolve();
//         };
//       });
//     };

//     setupCamera();
//   }, []);

//   /* Detection loop */
//   useEffect(() => {
//     if (!model) return;

//     const detect = async () => {
//       const video = videoRef.current;
//       const canvas = canvasRef.current;

//       if (!video || !canvas) {
//         requestAnimationFrame(detect);
//         return;
//       }

//       if (video.videoWidth === 0 || video.videoHeight === 0) {
//         requestAnimationFrame(detect);
//         return;
//       }

//       const ctx = canvas.getContext("2d");
//       if (!ctx) return;

//       canvas.width = video.videoWidth;
//       canvas.height = video.videoHeight;

//       ctx.drawImage(video, 0, 0);

//       const input = tf.browser
//         .fromPixels(video)
//         .resizeNearestNeighbor([640, 640])
//         .expandDims(0)
//         .toFloat()
//         .div(255);

//       const preds = await model.executeAsync(input);

//       /*
//         YOLO output decoding needed here.
//         For now we simulate detection names.
//         Replace later with real decoding.
//       */

//       const simulatedObjects = ["phone"]; // replace later

//       setDetectedObjects(simulatedObjects);

//       tf.dispose(input);

//       requestAnimationFrame(detect);
//     };

//     detect();
//   }, [model]);

//   return (
//     <div>
//       <h2>Live Proctoring Detection</h2>

//       <video
//         ref={videoRef}
//         autoPlay
//         muted
//         style={{ width: "640px" }}
//       />

//       <canvas ref={canvasRef} />

//       <div style={{ marginTop: "10px" }}>
//         <h3>Detected Objects</h3>
//         {detectedObjects.length === 0 ? (
//           <p>No objects detected</p>
//         ) : (
//           detectedObjects.map((obj, i) => <p key={i}>{obj}</p>)
//         )}
//       </div>
//     </div>
//   );
// };

// export default YoloDetector;


import { useEffect, useRef, useState } from "react";
import * as tf from "@tensorflow/tfjs";

type Message = {
  id: number;
  text: string;
};

const CLASS_NAMES = [
  "Smartwatch",
  "Tablet",
  "book",
  "ipad",
  "iphone",
  "laptop",
  "macbook",
  "smart watch",
];

const CONF_THRESHOLD = 0.7;

const YoloDetector = () => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [model, setModel] = useState<tf.GraphModel | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);

  const messageId = useRef(0);
  const lastObjectsRef = useRef<string[]>([]);

  /* ---------------- Load Model ---------------- */
  useEffect(() => {
    const loadModel = async () => {
      const loaded = await tf.loadGraphModel("/models/yolo/model.json");
      setModel(loaded);
      console.log("Model ready");
    };
    loadModel();
  }, []);

  /* ---------------- Webcam Setup ---------------- */
  useEffect(() => {
    const setupCamera = async () => {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
      });

      if (!videoRef.current) return;

      videoRef.current.srcObject = stream;

      await new Promise<void>((resolve) => {
        videoRef.current!.onloadedmetadata = () => {
          videoRef.current!.play();
          resolve();
        };
      });
    };

    setupCamera();
  }, []);

  /* ---------------- Detection Loop ---------------- */
  useEffect(() => {
    if (!model) return;

    let running = true;

    const detect = async () => {
      if (!running) return;

      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (!video || !canvas || video.videoWidth === 0) {
        requestAnimationFrame(detect);
        return;
      }

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      ctx.drawImage(video, 0, 0);

      /* ---------- Input Tensor ---------- */
      const input = tf.tidy(() =>
        tf.browser
          .fromPixels(video)
          .resizeNearestNeighbor([640, 640])
          .expandDims(0)
          .toFloat()
          .div(255)
      );

      /* ---------- Model Execution ---------- */
      const preds = model.execute(input) as tf.Tensor;

      const data = await preds.array();
      const output = data[0]; // remove batch dim

      const detected: string[] = [];

      // YOLO output: [channels, predictions]
      const numPredictions = output[0].length;

      for (let i = 0; i < numPredictions; i++) {
        let maxScore = 0;
        let classIndex = -1;

        for (let c = 4; c < output.length; c++) {
          const score = output[c][i];

          if (score > maxScore) {
            maxScore = score;
            classIndex = c - 4;
          }
        }

        if (maxScore > CONF_THRESHOLD && classIndex >= 0) {
          const label = CLASS_NAMES[classIndex];

          if (label && !detected.includes(label)) {
            detected.push(label);
          }
        }
      }

      /* ---------- Update Chat Feed ---------- */
      if (
        detected.length &&
        JSON.stringify(detected) !==
          JSON.stringify(lastObjectsRef.current)
      ) {
        lastObjectsRef.current = detected;

        setMessages((prev) => [
          ...prev,
          ...detected.map((obj) => ({
            id: messageId.current++,
            text: `${obj} detected`,
          })),
        ]);
      }

      tf.dispose([input, preds]);

      setTimeout(() => {
        requestAnimationFrame(detect);
      }, 120);
    };

    detect();

    return () => {
      running = false;
    };
  }, [model]);

  /* ---------------- UI ---------------- */
  return (
    <div className="flex flex-col items-center p-6 gap-4 bg-gray-900 text-white min-h-screen">
      <h1 className="text-2xl font-bold">Live Proctoring Detection</h1>

      <video
        ref={videoRef}
        autoPlay
        muted
        className="rounded-xl shadow-lg w-[640px]"
      />

      <canvas ref={canvasRef} className="hidden" />

      <div className="w-[640px] bg-gray-800 rounded-xl shadow-lg p-4 h-56 overflow-y-auto">
        <h2 className="font-semibold mb-2">Detection Feed</h2>

        {messages.length === 0 ? (
          <p className="text-gray-400">Waiting for detections...</p>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className="bg-blue-600 px-3 py-2 rounded-lg mb-2 w-fit"
            >
              {msg.text}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default YoloDetector;
