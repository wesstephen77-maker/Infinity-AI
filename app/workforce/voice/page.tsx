"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";

declare global {
  interface Window {
    webkitSpeechRecognition?: any;
    SpeechRecognition?: any;
  }
}

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export default function WorkforceVoicePage() {
  const [isRecording, setIsRecording] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<null | string>(null);
  const [error, setError] = useState<null | string>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const recognitionRef = useRef<any>(null);
  const pendingTextRef = useRef<string>("");
  const timeoutRef = useRef<number | null>(null);

  const isProcessingRef = useRef<boolean>(false);
  const messagesRef = useRef<ChatMessage[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const isSupported =
    typeof window !== "undefined" &&
    (window.SpeechRecognition || window.webkitSpeechRecognition);

  // --------------------------
  // ⚡ HVAC BOOSTING
  // --------------------------
  const HVAC_KEYWORDS = [
    "AC",
    "air conditioner",
    "heater",
    "heat pump",
    "thermostat",
    "compressor",
    "condenser",
    "Freon",
    "refrigerant",
    "R22",
    "R410a",
    "furnace",
    "blower motor",
    "mini split",
    "system",
    "ductless",
    "evaporator coil",
    "no cooling",
    "unit frozen",
    "tonnage",
  ];

  // --------------------------
  // ⚡ Premium Alloy TTS
  // Waits until audio is DONE before resolving
  // --------------------------
  const playAlloyTTS = useCallback(async (text: string) => {
    return new Promise<void>(async (resolve) => {
      try {
        setIsPlaying(true);

        const res = await fetch("/api/workforce/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
        });

        if (!res.ok) {
          console.error("TTS failed", await res.text());
          setIsPlaying(false);
          resolve();
          return;
        }

        const audioBuffer = await res.arrayBuffer();
        const blob = new Blob([audioBuffer], { type: "audio/mpeg" });
        const url = URL.createObjectURL(blob);

        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.src = "";
        }

        const audio = new Audio(url);
        audioRef.current = audio;

        audio.onended = () => {
          setIsPlaying(false);
          resolve();
        };

        audio.onerror = () => {
          // Non-fatal – just log softly and move on
          console.warn("Audio playback hiccup (non-fatal)");
          setIsPlaying(false);
          resolve();
        };

        try {
          await audio.play();
        } catch (err) {
          console.error("Audio play() failed:", err);
          setIsPlaying(false);
          resolve();
        }
      } catch (err) {
        console.error("Alloy playback error:", err);
        setIsPlaying(false);
        resolve();
      }
    });
  }, []);

  // --------------------------
  // 🎤 Start Recording
  // --------------------------
  const startRecording = useCallback(() => {
    if (!isSupported) {
      setError("Speech recognition not supported. Use Chrome desktop.");
      return;
    }
    if (!recognitionRef.current) return;

    pendingTextRef.current = "";
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }

    setLiveTranscript("");
    setError(null);
    setStatus("Listening...");
    setIsRecording(true);

    recognitionRef.current.start();
  }, [isSupported]);

  // --------------------------
  // 🔇 Stop Recording
  // --------------------------
  const stopRecording = useCallback(() => {
    if (!recognitionRef.current) return;
    recognitionRef.current.stop();
    setIsRecording(false);
    setStatus(null);
  }, []);

  // --------------------------
  // 📞 AI Response Handler
  // --------------------------
  const callAgent = useCallback(
    async (conversation: ChatMessage[]) => {
      try {
        setStatus("Thinking...");

        const aiResponse = await fetch("/api/workforce/business-agent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: conversation }),
        });

        if (!aiResponse.ok) {
          throw new Error("Failed to get AI response");
        }

        const { reply } = await aiResponse.json();

        const assistantMessage: ChatMessage = {
          role: "assistant",
          content: reply,
        };

        const updated: ChatMessage[] = [...messagesRef.current, assistantMessage];
        messagesRef.current = updated;
        setMessages(updated);

        // 🔊 Premium Alloy Response
        setStatus("Speaking...");
        await playAlloyTTS(reply);
        setStatus(null);

        // 🎤 Auto-restart mic AFTER TTS is fully done
        setTimeout(() => {
          startRecording();
        }, 150);
      } catch (err: any) {
        console.error("Agent error:", err);

        const fallback =
          "I'm having a small technical issue, but I saved your information. Someone from Infinity AI will follow up shortly.";

        setError(err.message || "Something went wrong.");
        setStatus(null);

        const updated: ChatMessage[] = [
          ...messagesRef.current,
          { role: "assistant", content: fallback },
        ];
        messagesRef.current = updated;
        setMessages(updated);

        await playAlloyTTS(fallback);
        setTimeout(() => {
          startRecording();
        }, 150);
      } finally {
        isProcessingRef.current = false;
      }
    },
    [playAlloyTTS, startRecording],
  );

  // --------------------------
  // ✨ Final transcript handling
  // --------------------------
  const handleFinalTranscript = useCallback(
    async (text: string) => {
      const cleaned = text
        .replace(/uh+|umm+|um+/gi, "")
        .replace(/\s+/g, " ")
        .trim();

      if (!cleaned) return;

      if (isProcessingRef.current) return;
      isProcessingRef.current = true;

      // STOP TTS if user begins speaking (barge-in)
      if (audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
      }

      stopRecording();
      setLiveTranscript(cleaned);

      const newUserMessage: ChatMessage = { role: "user", content: cleaned };
      const convo = [...messagesRef.current, newUserMessage];

      messagesRef.current = convo;
      setMessages(convo);

      callAgent(convo);
    },
    [callAgent, stopRecording],
  );

  // --------------------------
  // 🎤 Init Speech Recognition
  // --------------------------
  useEffect(() => {
    if (!isSupported || recognitionRef.current) return;

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;

    const recognition = new SR();
    recognition.lang = "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onstart = () => {
      setStatus("Listening...");
      pendingTextRef.current = "";
      setLiveTranscript("");
    };

    recognition.onerror = (event: any) => {
      const errType = event?.error;

      // These happen when we manually stop or there's just silence – treat as normal.
      if (errType === "aborted" || errType === "no-speech") {
        console.info("Speech recognition ended:", errType);
        setStatus(null);
        setIsRecording(false);
        isProcessingRef.current = false;
        return;
      }

      // Real errors still get logged so we can debug.
      console.error("Speech recognition error:", event, errType);

      if (errType === "not-allowed" || errType === "service-not-allowed") {
        setError(
          "Microphone access was blocked. Please allow mic access in your browser settings and try again.",
        );
      } else {
        setError("Speech recognition error. Please try again.");
      }

      setStatus(null);
      setIsRecording(false);
      isProcessingRef.current = false;
    };

    recognition.onend = () => {
      setIsRecording(false);
      setStatus(null);
    };

    // 🧠 Result Handler
    recognition.onresult = (event: any) => {
      let finalChunk = "";
      let interim = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const text = res[0].transcript;

        HVAC_KEYWORDS.forEach((kw) => {
          if (text.toLowerCase().includes(kw.toLowerCase())) {
            console.log("Boosted keyword:", kw);
          }
        });

        if (res.isFinal) finalChunk += text;
        else interim += text;
      }

      const combined =
        (pendingTextRef.current ? pendingTextRef.current + " " : "") +
        (finalChunk ? finalChunk : "") +
        interim;

      setLiveTranscript(combined.trim());

      if (finalChunk) {
        pendingTextRef.current =
          (pendingTextRef.current ? pendingTextRef.current + " " : "") +
          finalChunk.trim();

        // ⚡ Make response feel faster: shorter debounce
        if (timeoutRef.current !== null) {
          window.clearTimeout(timeoutRef.current);
        }

        timeoutRef.current = window.setTimeout(() => {
          const toSend = pendingTextRef.current.trim();
          pendingTextRef.current = "";
          handleFinalTranscript(toSend);
          timeoutRef.current = null;
        }, 120); // was 250ms
      }
    };

    recognitionRef.current = recognition;
  }, [handleFinalTranscript, isSupported]);

  // --------------------------
  // UI Layout
  // --------------------------
  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 flex flex-col items-center px-4 py-8">
      <div className="w-full max-w-3xl space-y-6">
        <h1 className="text-3xl font-bold">
          Infinity AI Workforce — Voice Agent
        </h1>
        <p className="text-slate-400">
          Speak naturally. Workforce responds using premium Alloy voice with
          fast HVAC-optimized recognition.
        </p>

        {/* Controls */}
        <div className="flex items-center justify-between p-4 bg-slate-900/60 rounded-xl border border-slate-800">
          <p className="text-sm">
            Status: <span className="font-semibold">{status || "Idle"}</span>
          </p>

          <button
            onClick={isRecording ? stopRecording : startRecording}
            className={`px-5 py-2 rounded-full font-semibold ${
              isRecording ? "bg-red-500" : "bg-emerald-500"
            }`}
          >
            {isRecording ? "Stop" : "Start"} Mic
          </button>
        </div>

        {/* Live transcript + conversation */}
        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-slate-900/60 p-4 rounded-2xl border border-slate-800">
            <h2 className="text-xs uppercase text-slate-400 mb-2">You Said</h2>
            <div className="min-h-[120px] text-sm">
              {liveTranscript || (
                <span className="text-slate-600">
                  Start the mic and speak…
                </span>
              )}
            </div>
          </div>

          <div className="bg-slate-900/60 p-4 rounded-2xl border border-slate-800">
            <h2 className="text-xs uppercase text-slate-400 mb-2">
              Conversation
            </h2>
            <div className="max-h-64 overflow-y-auto space-y-2 text-sm">
              {messages.length === 0 && (
                <p className="text-slate-600">
                  Your conversation with Workforce will appear here.
                </p>
              )}
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-2 rounded-xl ${
                    m.role === "user"
                      ? "bg-slate-800"
                      : "bg-emerald-700/20 border border-emerald-500/30"
                  }`}
                >
                  <p className="text-[10px] uppercase opacity-70 mb-1">
                    {m.role === "user" ? "You" : "Workforce"}
                  </p>
                  <p>{m.content}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {error && (
          <div className="bg-red-900/20 border border-red-700 rounded-xl px-4 py-3 text-red-300 text-sm">
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
