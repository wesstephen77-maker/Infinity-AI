"use client";

import { useEffect, useState } from "react";

type EmailDraft = {
  id: string;
  leadId: string;
  subject: string | null;
  body: string | null;
  status: string | null; // "pending" | "sent" | "archived"
  createdAt?: string;

  // Returned by GET /api/workforce/email-drafts (include: { lead: true })
  lead?: {
    id: string;
    name: string | null;
    email: string | null;
    phone: string | null;
  };
};

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function isSyntheticLeadEmail(email?: string | null) {
  if (!email) return false;
  const e = String(email).toLowerCase();
  // We use synthetic emails for phone-only leads, e.g. office-<digits>@infinityai.local
  return e.endsWith("@infinityai.local") || e.startsWith("office-unknown@") || e.startsWith("office-");
}

export function PendingRepliesSection({
  containerClassName,
}: {
  containerClassName?: string;
}) {
  const isLight = !containerClassName || (containerClassName ?? "").includes("bg-white") || (containerClassName ?? "").includes("bg-sky-") || (containerClassName ?? "").includes("bg-slate-");

  const [drafts, setDrafts] = useState<EmailDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionStatus, setActionStatus] = useState<string | null>(null);

  // Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editSubject, setEditSubject] = useState("");
  const [editBody, setEditBody] = useState("");

  async function loadDrafts() {
    setLoading(true);
    setActionStatus(null);
    try {
      const res = await fetch("/api/workforce/email-drafts", { cache: "no-store" });
      if (!res.ok) throw new Error(`email-drafts ${res.status}`);
      const data = await res.json();

      // Support either { drafts: [...] } or direct array
      const list: EmailDraft[] = Array.isArray(data) ? data : (data?.drafts ?? []);

      // Keep only pending-ish drafts by default
      const pending = list.filter((d) => {
        const st = (d.status ?? "").toLowerCase();
        return !st || st === "pending" || st === "draft";
      });

      setDrafts(pending);
    } catch (e: any) {
      setActionStatus(e?.message ? `Error: ${e.message}` : "Error loading drafts");
      setDrafts([]);
    } finally {
      setLoading(false);
    }
  }

  function startEdit(d: EmailDraft) {
    setEditingId(d.id);
    setEditSubject(d.subject ?? "");
    setEditBody(d.body ?? "");
    setActionStatus(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditSubject("");
    setEditBody("");
  }

  async function saveEdit(id: string) {
    setActionStatus(null);
    try {
      const res = await fetch("/api/workforce/email-drafts/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, subject: editSubject, body: editBody }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || `update ${res.status}`);
      setActionStatus("Saved ✅");
      cancelEdit();
      await loadDrafts();
    } catch (e: any) {
      setActionStatus(e?.message ? `Error: ${e.message}` : "Error saving draft");
    }
  }

  async function sendDraft(id: string) {
    setActionStatus(null);
    try {
      const res = await fetch("/api/workforce/email-drafts/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || `send ${res.status}`);
      setActionStatus("Sent ✅");
      await loadDrafts();
    } catch (e: any) {
      setActionStatus(e?.message ? `Error: ${e.message}` : "Error sending draft");
    }
  }

  async function archiveDraft(id: string) {
    setActionStatus(null);
    try {
      const res = await fetch("/api/workforce/email-drafts/archive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || `archive ${res.status}`);
      setActionStatus("Archived ✅");
      await loadDrafts();
    } catch (e: any) {
      setActionStatus(e?.message ? `Error: ${e.message}` : "Error archiving draft");
    }
  }

  useEffect(() => {
    loadDrafts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={containerClassName ?? "rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"}>
      {/* Header */}
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <div
            className={cn(
              "text-base font-semibold",
              isLight ? "text-slate-900" : "text-white"
            )}
          >
            Pending Replies{" "}
            <span
              className={cn(
                "text-sm font-medium",
                isLight ? "text-slate-900" : "text-white/60"
              )}
            >
              ({drafts.length})
            </span>
          </div>
          <div className={cn("text-sm", isLight ? "text-slate-600" : "text-white/60")}>
            AI-written drafts waiting for review and sending.
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={loadDrafts}
            className={cn(
              "rounded-xl px-3 py-2 text-sm font-medium",
              isLight
                ? "border border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
                : "border border-white/10 bg-white/5 text-white hover:bg-white/10"
            )}
          >
            Refresh
          </button>
        </div>
      </div>

      {actionStatus ? (
        <div
          className={cn(
            "mt-3 rounded-xl border px-3 py-2 text-sm",
            isLight
              ? "border-slate-200 bg-slate-50 text-slate-700"
              : "border-white/10 bg-black/30 text-white/70"
          )}
        >
          {actionStatus}
        </div>
      ) : null}

      {/* Body */}
      <div className="mt-4">
        {loading ? (
          <div className={cn("text-sm", isLight ? "text-slate-600" : "text-white/70")}>Loading…</div>
        ) : drafts.length === 0 ? (
          <div className={cn("text-sm", isLight ? "text-slate-600" : "text-white/70")}>
            No pending replies right now.
          </div>
        ) : (
          <div className="space-y-3">
            {drafts.map((d) => {
              const leadEmail = d.lead?.email || null;
              const leadPhone = d.lead?.phone || null;
              const realEmail = (leadEmail && !isSyntheticLeadEmail(leadEmail)) ? leadEmail : null;
              const toLabel = realEmail || "(no email on file)";


              const isEditing = editingId === d.id;

              return (
                <div
                  key={d.id}
                  className={cn(
                    "rounded-xl border p-3",
                    isLight ? "border-slate-200 bg-white" : "border-white/10 bg-white/5"
                  )}
                >
                  <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                    <div className="min-w-0 flex-1">
                      {!isEditing ? (
                        <>
                          <div className={cn("text-sm font-semibold", isLight ? "text-slate-900" : "text-white")}>
                            {d.subject || "(No subject)"}
                          </div>
                          <div className={cn("mt-1 text-sm", isLight ? "text-slate-600" : "text-white/70")}>
                            To: {toLabel}
                          </div>
                          {d.body ? (
                            <div className={cn("mt-2 whitespace-pre-wrap text-sm", isLight ? "text-slate-700" : "text-white/70")}>
                              {d.body.length > 500 ? d.body.slice(0, 500) + "…" : d.body}
                            </div>
                          ) : null}
                        </>
                      ) : (
                        <>
                          <div className={cn("text-sm font-semibold", isLight ? "text-slate-900" : "text-white")}>
                            Edit Draft
                          </div>

                          <div className={cn("mt-2 text-xs", isLight ? "text-slate-900" : "text-white/50")}>
                            To: {toLabel}
                          </div>

                          <input
                            value={editSubject}
                            onChange={(e) => setEditSubject(e.target.value)}
                            placeholder="Subject"
                            className={cn(
                              "mt-2 w-full rounded-xl border px-3 py-2 text-sm outline-none",
                              isLight
                                ? "border-slate-200 bg-white text-slate-900"
                                : "border-white/10 bg-black/30 text-white"
                            )}
                          />

                          <textarea
                            value={editBody}
                            onChange={(e) => setEditBody(e.target.value)}
                            placeholder="Draft body"
                            rows={6}
                            className={cn(
                              "mt-2 w-full rounded-xl border px-3 py-2 text-sm outline-none",
                              isLight
                                ? "border-slate-200 bg-white text-slate-900"
                                : "border-white/10 bg-black/30 text-white"
                            )}
                          />
                        </>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap gap-2">
                      {!isEditing ? (
                        <>
                          <button
                            onClick={() => startEdit(d)}
                            className={cn(
                              "rounded-xl px-3 py-2 text-sm font-medium",
                              isLight
                                ? "border border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
                                : "border border-white/10 bg-white/5 text-white hover:bg-white/10"
                            )}
                          >
                            Edit
                          </button>

                          <button
                            onClick={() => sendDraft(d.id)}
                            className="rounded-xl bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
                          >
                            Send
                          </button>

                          <button
                            onClick={() => archiveDraft(d.id)}
                            className={cn(
                              "rounded-xl px-3 py-2 text-sm font-medium",
                              isLight
                                ? "border border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
                                : "border border-white/10 bg-white/5 text-white hover:bg-white/10"
                            )}
                          >
                            Archive
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => saveEdit(d.id)}
                            className="rounded-xl bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
                          >
                            Save
                          </button>
                          <button
                            onClick={cancelEdit}
                            className={cn(
                              "rounded-xl px-3 py-2 text-sm font-medium",
                              isLight
                                ? "border border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
                                : "border border-white/10 bg-white/5 text-white hover:bg-white/10"
                            )}
                          >
                            Cancel
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
