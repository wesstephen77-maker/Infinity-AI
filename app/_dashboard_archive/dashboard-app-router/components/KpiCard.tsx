"use client";
interface Props { title: string; value: string; subtitle?: string; }
export function KpiCard({ title, value, subtitle }: Props) {
  return (
    <div className="bg-white rounded-2xl p-5 border shadow-sm">
      <div className="text-sm text-neutral-500">{title}</div>
      <div className="mt-1 text-3xl font-semibold tracking-tight">{value}</div>
      {subtitle ? (<div className="mt-1 text-xs text-neutral-400">{subtitle}</div>) : null}
    </div>
  );
}
