"use client";
import { useState } from "react";

export function EmailDialog({
  open,
  onClose,
  leadId,
  defaultPrompt,
}: {
  open: boolean;
  onClose: () => void;
  leadId: string;
  defaultPrompt?: string;
}) {
  const [message, setMessage] = useState(defaultPrompt || "Draft a friendly follow-up email for this lead.");
  const [result, setResult] = useState<string>("");
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  async function generate() {
    setSending(true); setErr(null);
    try {
      const res = await fetch("/api/generate-response", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId, message }),
      });
      if (!res.ok) throw new Error(`POST /api/generate-response ${res.status}`);
      const data = await res.json();
      const text = data?.response ?? JSON.stringify(data);
      setResult(text);
    } catch (e: any) {
      setErr(e?.message ?? "Failed to generate.");
    } finally { setSending(false); }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-white rounded-2xl border shadow-lg">
        <div className="p-4 border-b flex items-center justify-between">
          <div className="text-sm font-medium">Generate Email</div>
          <button onClick={onClose} className="text-neutral-500 text-sm">Close</button>
        </div>
        <div className="p-4 space-y-3">
          {err ? <div className="text-sm text-amber-700">{err}</div> : null}
          <textarea
            value={message}
            onChange={(e)=>setMessage(e.target.value)}
            className="w-full h-24 border rounded-xl px-3 py-2 text-sm"
          />
          <div className="flex items-center justify-end gap-2">
            <button onClick={generate} disabled={sending} className="border rounded-xl h-10 px-3 text-sm bg-black text-white">
              {sending ? "Generating…" : "Generate"}
            </button>
          </div>
          {result ? (
            <div className="border rounded-xl p-3 bg-neutral-50">
              <pre className="whitespace-pre-wrap text-sm">{result}</pre>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
