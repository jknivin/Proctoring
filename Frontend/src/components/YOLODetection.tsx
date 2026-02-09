import { useRef, useState, useEffect, useCallback } from 'react';
import * as ort from 'onnxruntime-web';

// Type definitions
export interface Detection {
  class: string;
  confidence: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DetectionStats {
  phone: number;
  watch: number;
  tab: number;
  book: number;
  laptop: number;
}

interface YOLODetectionProps {
  modelUrl?: string;
  wasmPath?: string;
  className?: string;
  onDetectionUpdate?: (detections: Detection[], stats: DetectionStats) => void;
}

interface PreprocessResult {
  tensor: ort.Tensor;
  scale: number;
  xOffset: number;
  yOffset: number;
}

const YOLODetection: React.FC<YOLODetectionProps> = ({
  modelUrl = '/best.onnx',
  wasmPath = '/',
  className = '',
  onDetectionUpdate
}) => {
  // Refs
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const detectionCanvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);
  const lastFpsUpdateRef = useRef<number>(0);
  const frameCountRef = useRef<number>(0);
  
  // State
  const [isDetecting, setIsDetecting] = useState<boolean>(false);
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [detections, setDetections] = useState<Detection[]>([]);
  const [fps, setFps] = useState<number>(0);
  const [session, setSession] = useState<ort.InferenceSession | null>(null);
  const [error, setError] = useState<string>('');
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [confidenceThreshold, setConfidenceThreshold] = useState<number>(0.6);
  const [iouThreshold, setIouThreshold] = useState<number>(0.45);
  const [detectionStats, setDetectionStats] = useState<DetectionStats>({
    phone: 0,
    watch: 0,
    tab: 0,
    book: 0,
    laptop: 0
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  
  // Configuration
  const IMG_SIZE: number = 640;
  
  const CLASS_NAMES: string[] = ['phone', 'watch', 'tab', 'book', 'laptop'];
  
  const CLASS_COLORS: Record<string, string> = {
    'phone': '#3B82F6',
    'watch': '#10B981',
    'tab': '#8B5CF6',
    'book': '#F59E0B',
    'laptop': '#EF4444'
  };

  // Load ONNX model
  useEffect(() => {
    const loadModel = async () => {
      try {
        setError('');
        setIsLoading(true);
        console.log('Loading ONNX model from:', modelUrl);
        
        // Configure ONNX Runtime
        ort.env.wasm.wasmPaths = wasmPath;
        
        // Load model from URL
        const newSession = await ort.InferenceSession.create(modelUrl, {
          executionProviders: ['wasm'],
          graphOptimizationLevel: 'all',
        });
        
        setSession(newSession);
        console.log('Model loaded successfully');
      } catch (err: any) {
        console.error('Failed to load model:', err);
        setError(`Failed to load model: ${err.message}. 
          1. Ensure the model exists at ${modelUrl}
          2. Check browser console for WASM loading errors
          3. Make sure .wasm files are in public folder`);
      } finally {
        setIsLoading(false);
      }
    };

    loadModel();

    // Cleanup
    return () => {
      if (session) {
        session.release();
      }
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
      stopWebcam();
    };
  }, [modelUrl, wasmPath]);

  // Start webcam
  const startWebcam = useCallback(async () => {
    try {
      setError('');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'environment'
        },
        audio: false
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          if (videoRef.current) {
            videoRef.current.play().catch(console.error);
          }
        };
        setIsStreaming(true);
        console.log('Webcam started');
      }
    } catch (err: any) {
      console.error('Error accessing webcam:', err);
      setError(`Webcam error: ${err.message}. Please allow camera access.`);
    }
  }, []);

  // Stop webcam
  const stopWebcam = useCallback(() => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      const tracks = stream.getTracks();
      tracks.forEach(track => track.stop());
      videoRef.current.srcObject = null;
      setIsStreaming(false);
      setIsDetecting(false);
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
    }
  }, []);

  // Preprocess image for YOLO
  const preprocess = (ctx: CanvasRenderingContext2D, width: number, height: number): PreprocessResult => {
    const imageData = ctx.getImageData(0, 0, width, height);
    const { data } = imageData;
    
    // Create tensor for YOLO input: [1, 3, 640, 640]
    const input = new Float32Array(1 * 3 * IMG_SIZE * IMG_SIZE);
    
    // Calculate scaling factors
    const scale = Math.min(IMG_SIZE / width, IMG_SIZE / height);
    const newWidth = width * scale;
    const newHeight = height * scale;
    const xOffset = (IMG_SIZE - newWidth) / 2;
    const yOffset = (IMG_SIZE - newHeight) / 2;
    
    // Normalize and rearrange pixels
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const srcIndex = (y * width + x) * 4;
        
        // Calculate destination coordinates
        const dx = Math.floor(x * scale + xOffset);
        const dy = Math.floor(y * scale + yOffset);
        
        if (dx >= 0 && dx < IMG_SIZE && dy >= 0 && dy < IMG_SIZE) {
          const dstIndex = dy * IMG_SIZE + dx;
          
          // Normalize to [0, 1] and reorder to RGB
          input[dstIndex] = data[srcIndex + 0] / 255.0;         // R
          input[dstIndex + IMG_SIZE * IMG_SIZE] = data[srcIndex + 1] / 255.0; // G
          input[dstIndex + 2 * IMG_SIZE * IMG_SIZE] = data[srcIndex + 2] / 255.0; // B
        }
      }
    }
    
    return {
      tensor: new ort.Tensor('float32', input, [1, 3, IMG_SIZE, IMG_SIZE]),
      scale,
      xOffset,
      yOffset
    };
  };

  // Calculate Intersection over Union
  const calculateIOU = (box1: { x: number, y: number, width: number, height: number }, 
                       box2: { x: number, y: number, width: number, height: number }): number => {
    const x1 = Math.max(box1.x, box2.x);
    const y1 = Math.max(box1.y, box2.y);
    const x2 = Math.min(box1.x + box1.width, box2.x + box2.width);
    const y2 = Math.min(box1.y + box1.height, box2.y + box2.height);
    
    const intersection = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
    const area1 = box1.width * box1.height;
    const area2 = box2.width * box2.height;
    const union = area1 + area2 - intersection;
    
    return intersection / union;
  };

  // Non-Maximum Suppression
  const nonMaximumSuppression = (boxes: Array<{x: number, y: number, width: number, height: number}>, 
                                scores: number[], 
                                iouThreshold: number): number[] => {
    const sortedIndices = scores
      .map((score, index) => ({ score, index }))
      .sort((a, b) => b.score - a.score)
      .map(item => item.index);
    
    const selected: number[] = [];
    
    while (sortedIndices.length > 0) {
      const current = sortedIndices.shift()!;
      selected.push(current);
      
      for (let i = sortedIndices.length - 1; i >= 0; i--) {
        const idx = sortedIndices[i];
        const iou = calculateIOU(boxes[current], boxes[idx]);
        
        if (iou > iouThreshold) {
          sortedIndices.splice(i, 1);
        }
      }
    }
    
    return selected;
  };

  // Run detection on a single frame
  const detectFrame = useCallback(async () => {
    if (!session || !videoRef.current || !isDetecting || !canvasRef.current || !detectionCanvasRef.current) return;
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const detectionCtx = detectionCanvasRef.current.getContext('2d');
    
    if (!detectionCtx || video.videoWidth === 0) return;
    
    // Draw video frame to canvas
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    // Preprocess
    const { tensor, scale, xOffset, yOffset } = preprocess(ctx, canvas.width, canvas.height);
    
    try {
      // Run inference
      const inputName = session.inputNames[0];
      const feeds = { [inputName]: tensor };
      const results = await session.run(feeds);
      const outputName = session.outputNames[0];
      const output = results[outputName];
      
      // Process detections
      const boxes: Array<{x: number, y: number, width: number, height: number}> = [];
      const scores: number[] = [];
      const tempDetections: Detection[] = [];
      
      // Assuming YOLO output shape: [1, 5+num_classes, 8400]
      const numClasses = 5;
      const outputData = output.data as Float32Array;
      
      for (let i = 0; i < 8400; i++) {
        const baseIndex = i * (5 + numClasses);
        const x_center = outputData[baseIndex];
        const y_center = outputData[baseIndex + 1];
        const width = outputData[baseIndex + 2];
        const height = outputData[baseIndex + 3];
        const objectness = outputData[baseIndex + 4];
        
        if (objectness > confidenceThreshold) {
          // Find class with max probability
          let maxProb = 0;
          let classId = 0;
          
          for (let c = 0; c < numClasses; c++) {
            const prob = outputData[baseIndex + 5 + c];
            if (prob > maxProb) {
              maxProb = prob;
              classId = c;
            }
          }
          
          const confidence = objectness * maxProb;
          
          if (confidence > confidenceThreshold) {
            // Convert from normalized coordinates to pixel coordinates
            const x = (x_center - width / 2 - xOffset) / scale;
            const y = (y_center - height / 2 - yOffset) / scale;
            const w = width / scale;
            const h = height / scale;
            
            boxes.push({ x, y, width: w, height: h });
            scores.push(confidence);
            
            tempDetections.push({
              class: CLASS_NAMES[classId],
              confidence,
              x, y, width: w, height: h
            });
          }
        }
      }
      
      // Apply NMS
      const selectedIndices = nonMaximumSuppression(boxes, scores, iouThreshold);
      const filteredDetections = selectedIndices.map(idx => tempDetections[idx]);
      
      // Update detection stats
      const newStats: DetectionStats = { phone: 0, watch: 0, tab: 0, book: 0, laptop: 0 };
      filteredDetections.forEach(det => {
        if (newStats.hasOwnProperty(det.class)) {
          newStats[det.class as keyof DetectionStats]++;
        }
      });
      
      setDetectionStats(newStats);
      setDetections(filteredDetections);
      
      // Call callback if provided
      if (onDetectionUpdate) {
        onDetectionUpdate(filteredDetections, newStats);
      }
      
      // Draw detections
      drawDetections(detectionCtx, filteredDetections, canvas.width, canvas.height);
      
    } catch (err: any) {
      console.error('Detection error:', err);
    }
    
    // Calculate FPS
    frameCountRef.current++;
    const now = performance.now();
    if (now - lastFpsUpdateRef.current > 1000) {
      setFps(Math.round((frameCountRef.current * 1000) / (now - lastFpsUpdateRef.current)));
      frameCountRef.current = 0;
      lastFpsUpdateRef.current = now;
    }
    
    // Continue detection loop
    if (isDetecting) {
      animationRef.current = requestAnimationFrame(detectFrame);
    }
  }, [session, isDetecting, confidenceThreshold, iouThreshold, onDetectionUpdate]);

  // Draw detections on canvas
  const drawDetections = (ctx: CanvasRenderingContext2D, 
                         detections: Detection[], 
                         videoWidth: number, 
                         videoHeight: number) => {
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.lineWidth = 3;
    ctx.font = 'bold 16px Arial';
    ctx.textBaseline = 'top';
    
    detections.forEach(det => {
      const { x, y, width, height, class: className, confidence } = det;
      
      // Draw bounding box
      ctx.strokeStyle = CLASS_COLORS[className] || '#FFFFFF';
      ctx.fillStyle = CLASS_COLORS[className] || '#FFFFFF';
      ctx.strokeRect(x, y, width, height);
      
      // Draw label background
      const label = `${className} ${(confidence * 100).toFixed(1)}%`;
      const textWidth = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.fillRect(x - 1, y - 22, textWidth + 10, 20);
      
      // Draw label text
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(label, x + 4, y - 20);
    });
  };

  // Start/stop detection
  const toggleDetection = useCallback(() => {
    if (!isStreaming) {
      startWebcam();
      return;
    }
    
    if (!isDetecting) {
      setIsDetecting(true);
      frameCountRef.current = 0;
      lastFpsUpdateRef.current = performance.now();
      detectFrame();
    } else {
      setIsDetecting(false);
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
    }
  }, [isStreaming, isDetecting, startWebcam, detectFrame]);

  // Component rendering
  return (
    <div className={`bg-gray-900 text-white rounded-xl shadow-2xl overflow-hidden ${className}`}>
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-900 to-purple-900 p-4">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold">Object Detection</h1>
            <p className="text-blue-200 text-sm">Detecting: phone, watch, tablet, book, laptop</p>
          </div>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="p-2 bg-gray-800 hover:bg-gray-700 rounded-lg transition"
          >
            ⚙️ Settings
          </button>
        </div>
      </div>
      
      {/* Error Display */}
      {error && (
        <div className="bg-red-900/50 border border-red-700 m-4 p-4 rounded-lg">
          <p className="font-semibold">⚠️ Error:</p>
          <p className="text-sm">{error}</p>
          <div className="mt-2 text-xs text-gray-300">
            <p>Ensure:</p>
            <ul className="list-disc ml-4 mt-1">
              <li>Model file exists at <code>{modelUrl}</code></li>
              <li>WASM files (*.wasm) are in public folder</li>
              <li>Server serves .wasm files with correct MIME type</li>
            </ul>
          </div>
        </div>
      )}
      
      {/* Settings Panel */}
      {showSettings && (
        <div className="bg-gray-800 p-4 m-4 rounded-lg border border-gray-700">
          <h3 className="font-bold mb-3">Detection Settings</h3>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm mb-1">
                Confidence Threshold: {confidenceThreshold.toFixed(2)}
              </label>
              <input
                type="range"
                min="0.1"
                max="0.9"
                step="0.05"
                value={confidenceThreshold}
                onChange={(e) => setConfidenceThreshold(parseFloat(e.target.value))}
                className="w-full accent-blue-500"
              />
            </div>
            
            <div>
              <label className="block text-sm mb-1">
                IOU Threshold: {iouThreshold.toFixed(2)}
              </label>
              <input
                type="range"
                min="0.1"
                max="0.9"
                step="0.05"
                value={iouThreshold}
                onChange={(e) => setIouThreshold(parseFloat(e.target.value))}
                className="w-full accent-purple-500"
              />
            </div>
          </div>
        </div>
      )}
      
      {/* Main Content */}
      <div className="p-4">
        {/* Stats Bar */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-2 mb-4">
          <div className="bg-gray-800 p-3 rounded-lg text-center">
            <div className="text-2xl font-bold">{fps}</div>
            <div className="text-xs text-gray-400">FPS</div>
          </div>
          {Object.entries(detectionStats).map(([classId, count]) => (
            <div 
              key={classId} 
              className="p-3 rounded-lg text-center"
              style={{ backgroundColor: `${CLASS_COLORS[classId]}20` }}
            >
              <div className="text-xl font-bold">{count}</div>
              <div 
                className="text-xs font-semibold uppercase"
                style={{ color: CLASS_COLORS[classId] }}
              >
                {classId}
              </div>
            </div>
          ))}
        </div>
        
        {/* Video and Canvas Container */}
        <div className="relative bg-black rounded-lg overflow-hidden">
          <video
            ref={videoRef}
            className="w-full h-auto"
            autoPlay
            playsInline
            muted
          />
          <canvas
            ref={canvasRef}
            className="hidden"
            width="640"
            height="480"
          />
          <canvas
            ref={detectionCanvasRef}
            className="absolute top-0 left-0 w-full h-full"
            width="640"
            height="480"
          />
          
          {/* Overlay when not streaming */}
          {!isStreaming && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-900/80">
              <div className="text-5xl mb-4">📷</div>
              <p className="text-xl mb-2">Camera Not Active</p>
              <p className="text-gray-400">Click "Start Detection" to begin</p>
            </div>
          )}
          
          {/* Loading overlay */}
          {isLoading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-900/80">
              <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500 mb-4"></div>
              <p className="text-lg">Loading Model...</p>
            </div>
          )}
        </div>
        
        {/* Controls */}
        <div className="flex flex-wrap gap-3 mt-4">
          <button
            onClick={toggleDetection}
            disabled={isLoading || !session}
            className={`flex-1 py-3 px-6 rounded-lg font-bold transition ${
              isLoading || !session
                ? 'bg-gray-700 cursor-not-allowed'
                : isDetecting 
                ? 'bg-red-600 hover:bg-red-700' 
                : isStreaming 
                ? 'bg-yellow-600 hover:bg-yellow-700'
                : 'bg-green-600 hover:bg-green-700'
            }`}
          >
            {isLoading ? 'Loading Model...' : 
             !session ? 'Model Not Loaded' :
             !isStreaming ? '🎥 Start Detection' : 
             isDetecting ? '⏸️ Stop Detection' : '▶️ Resume Detection'}
          </button>
          
          {isStreaming && (
            <button
              onClick={stopWebcam}
              className="py-3 px-6 bg-gray-700 hover:bg-gray-600 rounded-lg font-bold transition"
            >
              ⏹️ Stop Camera
            </button>
          )}
        </div>
        
        {/* Detection List */}
        {detections.length > 0 && (
          <div className="mt-6">
            <h3 className="font-bold mb-2 text-lg">Current Detections:</h3>
            <div className="bg-gray-800 rounded-lg p-4 max-h-40 overflow-y-auto">
              {detections.map((det, idx) => (
                <div 
                  key={idx} 
                  className="flex items-center justify-between py-2 border-b border-gray-700 last:border-0"
                >
                  <div className="flex items-center">
                    <div 
                      className="w-3 h-3 rounded-full mr-3"
                      style={{ backgroundColor: CLASS_COLORS[det.class] }}
                    />
                    <span className="font-medium capitalize">{det.class}</span>
                  </div>
                  <div className="text-sm text-gray-400">
                    {(det.confidence * 100).toFixed(1)}% confidence
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        
        {/* Model Status */}
        <div className="mt-4 text-sm text-gray-400">
          <div className="flex items-center">
            <div className={`w-2 h-2 rounded-full mr-2 ${session ? 'bg-green-500' : 'bg-yellow-500'}`} />
            {session ? 'Model loaded and ready' : 'Loading model...'}
          </div>
          <div className="mt-1 text-xs">
            Input shape: 640×640 | Classes: {CLASS_NAMES.join(', ')}
          </div>
        </div>
      </div>
    </div>
  );
};

export default YOLODetection;