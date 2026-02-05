"use client";
import type { Lead } from "@/types";

export function RecentActivity({ leads, loading, error }: { leads: Lead[]; loading: boolean; error: string | null }) {
  const items = [...leads]
    .sort((a, b) => new Date(b.lastActivityAt ?? b.createdAt).getTime() - new Date(a.lastActivityAt ?? a.createdAt).getTime())
    .slice(0, 6)
    .map((l) => ({
      id: l.id,
      title: `${l.name} — ${l.status}`,
      ts: new Date(l.lastActivityAt ?? l.createdAt).toLocaleString(),
      subtitle: l.email,
    }));

  return (
    <div className="bg-white rounded-2xl p-5 border shadow-sm h-full">
      <div className="text-sm text-neutral-500 mb-3">Recent Activity</div>
      {loading ? (
        <div className="text-sm text-neutral-400">Loading…</div>
      ) : error ? (
        <div className="text-sm text-amber-600">{error}</div>
      ) : items.length === 0 ? (
        <div className="text-sm text-neutral-400">No activity yet.</div>
      ) : (
        <ul className="space-y-3">
          {items.map((it) => (
            <li key={it.id} className="border rounded-xl p-3">
              <div className="text-sm font-medium">{it.title}</div>
              <div className="text-xs text-neutral-500">{it.subtitle}</div>
              <div className="text-[11px] text-neutral-400 mt-1">{it.ts}</div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
