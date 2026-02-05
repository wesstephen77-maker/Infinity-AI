"use client";

import { useState } from "react";

type ApiResult =
  | { ok: true; id?: string | null }
  | { ok: false; error?: string };

export default function TestEmailPage() {
  // Pre-fill with your address for speed; change anytime in the form.
  const [to, setTo] = useState("westdemon77@gmail.com");
  const [subject, setSubject] = useState("Test from Infinity AI");
  const [text, setText] = useState("This is a test email from the web form.");
  const [html, setHtml] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ApiResult | null>(null);

  const canSend = () =>
    to.trim().length > 0 &&
    subject.trim().length > 0 &&
    (text.trim().length > 0 || html.trim().length > 0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSend()) return;

    setLoading(true);
    setResult(null);

    try {
      const payload: Record<string, string> = {
        to: to.trim(),
        subject: subject.trim(),
      };
      if (html.trim()) payload.html = html;
      if (text.trim() && !html.trim()) payload.text = text; // prefer html if both present

      const res = await fetch("/api/test-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as ApiResult;
      setResult(json);
    } catch (err) {
      setResult({ ok: false, error: err instanceof Error ? err.message : "Unknown error" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-6">
      <div className="w-full max-w-xl space-y-6">
        <h1 className="text-2xl font-semibold">Send a Test Email</h1>
        <p className="text-sm text-gray-600">
          This posts to <code className="px-1 py-0.5 bg-gray-100 rounded">/api/test-email</code>.
          Provide either <b>Text</b> or <b>HTML</b> (HTML wins if both are filled).
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">To</label>
            <input
              type="email"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              required
              className="w-full rounded-xl border px-3 py-2"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Subject</label>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
              className="w-full rounded-xl border px-3 py-2"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between">
                <label className="block text-sm font-medium mb-1">Text</label>
                <span className="text-xs text-gray-500">Plain text</span>
              </div>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={6}
                className="w-full rounded-xl border px-3 py-2"
                placeholder="Plain text body"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-sm font-medium mb-1">HTML</label>
                <span className="text-xs text-gray-500">Optional</span>
              </div>
              <textarea
                value={html}
                onChange={(e) => setHtml(e.target.value)}
                rows={6}
                className="w-full rounded-xl border px-3 py-2 font-mono"
                placeholder="<p>Hello from Infinity AI</p>"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || !canSend()}
            className="rounded-xl px-4 py-2 bg-black text-white disabled:opacity-50"
          >
            {loading ? "Sending…" : "Send Test Email"}
          </button>
        </form>

        {result && (
          <div
            className={`p-3 rounded-xl text-sm ${
              result.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"
            }`}
          >
            {result.ok ? (
              <div>
                <div className="font-medium">Email queued successfully.</div>
                {"id" in result && result.id && <div>id: {result.id}</div>}
              </div>
            ) : (
              <div>
                <div className="font-medium">Failed to send</div>
                {"error" in result && result.error && <div>error: {result.error}</div>}
              </div>
            )}
          </div>
        )}

        <div className="text-xs text-gray-500">
          Tip: Ensure the “from” sender in <code>/api/test-email</code> matches a verified Resend domain.
        </div>
      </div>
    </div>
  );
}
