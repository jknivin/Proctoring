// // import { useRef, useState } from "react";
// // import { connectors, webrtc, streams } from "@roboflow/inference-sdk";

// // export default function WorkflowStream() {
// //     const videoRef = useRef(null);
// //     const connectionRef = useRef(null);
// //     const [streaming, setStreaming] = useState(false);
// //     const [connecting, setConnecting] = useState(false);

// //     async function start() {
// //         setConnecting(true);
// //         // ⚠️ Testing only - exposes API key in frontend. Use a backend proxy in production (see Step 4)
// //         const connector = connectors.withApiKey("I894YWCRvjSYgFgUF8d4", { serverUrl: "https://serverless.roboflow.com" });
// //         const stream = await streams.useCamera({ video: { facingMode: "environment" } });

// //         connectionRef.current = await webrtc.useStream({
// //             source: stream,
// //             connector,
// //             wrtcParams: {
// //                 workspaceName: "nivin",
// //                 workflowId: "detect-count-and-visualize",
// //                 streamOutputNames: ["output_image"],
// //                 dataOutputNames: ["count_objects","predictions"],
// //                 processingTimeout: 600,
// //                 requestedPlan: "webrtc-gpu-medium",  // Options: webrtc-gpu-small, webrtc-gpu-medium, webrtc-gpu-large
// //                 requestedRegion: "us"  // Options: us, eu, ap
// //             },
// //             onData: (data) => console.log("Predictions:", data)
// //         });

// //         videoRef.current.srcObject = await connectionRef.current.remoteStream();
// //         setStreaming(true);
// //         setConnecting(false);
// //     }

// //     function stop() {
// //         connectionRef.current?.cleanup();
// //         videoRef.current.srcObject = null;
// //         setStreaming(false);
// //     }

// //     return (
// //         <div>
// //             <video ref={videoRef} autoPlay playsInline muted style={{ width: 640, height: 480 }} />
// //             <button onClick={streaming ? stop : start} disabled={connecting}>
// //                 {connecting ? "Connecting..." : streaming ? "Stop" : "Start"}
// //             </button>
// //         </div>
// //     );
// // }



// import { useRef, useState } from "react";
// import { connectors, webrtc, streams } from "@roboflow/inference-sdk";

// export default function WorkflowStream() {
//     const videoRef = useRef(null);
//     const connectionRef = useRef(null);
//     const [streaming, setStreaming] = useState(false);
//     const [connecting, setConnecting] = useState(false);

//     async function start() {
//         setConnecting(true);

//         console.log("Starting connection...");

//         const connector = connectors.withApiKey(
//             "I894YWCRvjSYgFgUF8d4",
//             { serverUrl: "https://serverless.roboflow.com" }
//         );

//         const stream = await streams.useCamera({
//             video: { facingMode: "environment" }
//         });

//         connectionRef.current = await webrtc.useStream({
//             source: stream,
//             connector,
//             wrtcParams: {
//                 workspaceName: "nivin",
//                 workflowId: "detect-count-and-visualize",
//                 streamOutputNames: ["output_image"],
//                 dataOutputNames: ["count_objects", "predictions"],
//                 processingTimeout: 600,
//                 requestedPlan: "webrtc-gpu-medium",
//                 requestedRegion: "us"
//             },
//             onData: (data) => {
//                 const count = data?.count_objects ?? 0;

//                 if (count > 0) {
//                     console.log(`Object detected: ${count}`);
//                 }
//             }
//         });

//         videoRef.current.srcObject =
//             await connectionRef.current.remoteStream();

//         console.log("Connection started successfully");

//         setStreaming(true);
//         setConnecting(false);
//     }

//     function stop() {
//         connectionRef.current?.cleanup();
//         videoRef.current.srcObject = null;

//         console.log("Connection ended");

//         setStreaming(false);
//     }

//     return (
//         <div>
//             <video
//                 ref={videoRef}
//                 autoPlay
//                 playsInline
//                 muted
//                 style={{ width: 640, height: 480 }}
//             />
//             <button
//                 onClick={streaming ? stop : start}
//                 disabled={connecting}
//             >
//                 {connecting
//                     ? "Connecting..."
//                     : streaming
//                     ? "Stop"
//                     : "Start"}
//             </button>
//         </div>
//     );
// }


import { useRef, useState } from "react";
import { connectors, webrtc, streams } from "@roboflow/inference-sdk";

export default function WorkflowStream() {
    const videoRef = useRef(null);
    const connectionRef = useRef(null);
    const [streaming, setStreaming] = useState(false);
    const [connecting, setConnecting] = useState(false);

    async function start() {
        setConnecting(true);
        // ⚠️ Testing only - exposes API key in frontend. Use a backend proxy in production (see Step 4)
        const connector = connectors.withApiKey("I894YWCRvjSYgFgUF8d4", { serverUrl: "https://serverless.roboflow.com" });
        const stream = await streams.useCamera({ video: { facingMode: "environment" } });

        connectionRef.current = await webrtc.useStream({
            source: stream,
            connector,
            wrtcParams: {
                workspaceName: "nivin",
                workflowId: "detect-count-and-visualize-2",
                streamOutputNames: ["output_image"],
                dataOutputNames: ["count_objects","predictions"],
                processingTimeout: 600,
                requestedPlan: "webrtc-gpu-medium",  // Options: webrtc-gpu-small, webrtc-gpu-medium, webrtc-gpu-large
                requestedRegion: "us"  // Options: us, eu, ap
            },
            onData: (data) => console.log("Predictions:", data)
        });

        videoRef.current.srcObject = await connectionRef.current.remoteStream();
        setStreaming(true);
        setConnecting(false);
    }

    function stop() {
        connectionRef.current?.cleanup();
        videoRef.current.srcObject = null;
        setStreaming(false);
    }

    return (
        <div>
            <video ref={videoRef} autoPlay playsInline muted style={{ width: 640, height: 480 }} />
            <button onClick={streaming ? stop : start} disabled={connecting}>
                {connecting ? "Connecting..." : streaming ? "Stop" : "Start"}
            </button>
        </div>
    );
}
