"use client";
import { useRef, useState } from "react";

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const result = String(reader.result || "");
      const base64 = result.split(",")[1] || "";
      resolve(base64);
    };
    reader.readAsDataURL(blob);
  });
}

// Helper: safely choose a supported mime type
function getSupportedMime(): string {
  const preferred = ["audio/webm;codecs=opus", "audio/mp4", "audio/aac", "audio/mpeg"];
  for (const type of preferred) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return "audio/webm"; // fallback
}

export function VoiceChat() {
  const [recording, setRecording] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState("");
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const mimeTypeRef = useRef<string>("audio/webm");

  async function start() {
    setError(null);
    setTranscript("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = getSupportedMime();
      mimeTypeRef.current = mimeType;
      const mr = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];

      mr.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      mr.onstop = async () => {
        try {
          setThinking(true);
          const blob = new Blob(chunksRef.current, { type: mimeTypeRef.current });
          const base64 = await blobToBase64(blob);
          const res = await fetch("/api/speech", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              audioBase64: base64,
              sampleRateHz: 48000,
              languageCode: "en-US",
            }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data?.error || "Transcription failed");
          setTranscript(data.transcript || "");
        } catch (e: any) {
          setError(e?.message || "Transcription failed");
        } finally {
          setThinking(false);
        }
      };

      mr.start();
      mediaRecorderRef.current = mr;
      setRecording(true);
    } catch (e: any) {
      setError(e?.message || "Mic permission denied");
    }
  }

  function stop() {
    const mr = mediaRecorderRef.current;
    if (mr && mr.state !== "inactive") {
      mr.stop();
      mr.stream.getTracks().forEach((t) => t.stop());
    }
    setRecording(false);
  }

  return (
    <div className="bg-white rounded-2xl border shadow-sm p-5 space-y-3 min-w-0">
      <div className="text-sm text-neutral-500">Voice to Infinity AI</div>
      <div className="flex items-center gap-3">
        {!recording ? (
          <button
            onClick={start}
            className="h-10 px-4 rounded-xl border hover:bg-neutral-50"
            aria-label="Start recording"
          >
            🎙️ Start
          </button>
        ) : (
          <button
            onClick={stop}
            className="h-10 px-4 rounded-xl border bg-red-50 hover:bg-red-100"
            aria-label="Stop recording"
          >
            ⏹ Stop
          </button>
        )}
        {thinking ? <span className="text-sm text-neutral-500">Transcribing…</span> : null}
      </div>

      {error ? <div className="text-sm text-red-700">{error}</div> : null}

      <div className="text-sm">
        <div className="font-medium mb-1">Transcript</div>
        <div className="rounded-lg border bg-neutral-50 p-3 min-h-20 whitespace-pre-wrap">
          {transcript || "—"}
        </div>
      </div>
      <p className="text-xs text-neutral-400">
        Tip: Works in Chrome, Edge, and Safari (auto-detects supported format).
      </p>
    </div>
  );
}
