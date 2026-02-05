"use client";
import { useState } from "react";
import type { Lead } from "@/types";

export function NewLeadModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (lead: Lead) => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [source, setSource] = useState("");
  const [value, setValue] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          source: source || "Manual",
          value: value ? Number(value) : undefined,
        }),
      });
      if (!res.ok) {
        const t = await res.text();
        throw new Error(`POST /api/leads ${res.status} — ${t}`);
      }
      const lead = (await res.json()) as Lead;
      onCreated(lead);
      setName(""); setEmail(""); setSource(""); setValue("");
    } catch (e: any) {
      setErr(e?.message ?? "Failed to create lead.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border shadow-lg">
        <div className="p-4 border-b flex items-center justify-between">
          <div className="text-sm font-medium">New Lead</div>
          <button onClick={onClose} className="text-neutral-500 text-sm">Close</button>
        </div>
        <form onSubmit={submit} className="p-4 space-y-3">
          {err ? <div className="text-sm text-amber-700">{err}</div> : null}
          <div className="space-y-1">
            <label className="text-xs text-neutral-500">Name</label>
            <input value={name} onChange={(e)=>setName(e.target.value)} required className="border rounded-xl px-3 py-2 w-full text-sm" placeholder="Full name" />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-neutral-500">Email</label>
            <input value={email} onChange={(e)=>setEmail(e.target.value)} type="email" required className="border rounded-xl px-3 py-2 w-full text-sm" placeholder="name@example.com" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-neutral-500">Source</label>
              <input value={source} onChange={(e)=>setSource(e.target.value)} className="border rounded-xl px-3 py-2 w-full text-sm" placeholder="Landing Page / Manual / …" />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-neutral-500">Value (USD)</label>
              <input value={value} onChange={(e)=>setValue(e.target.value)} inputMode="numeric" className="border rounded-xl px-3 py-2 w-full text-sm" placeholder="0" />
            </div>
          </div>
          <div className="pt-1 flex items-center justify-end gap-2">
            <button type="button" onClick={onClose} className="border rounded-xl h-10 px-3 text-sm">Cancel</button>
            <button disabled={submitting} className="border rounded-xl h-10 px-3 text-sm bg-black text-white">
              {submitting ? "Saving…" : "Create Lead"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
