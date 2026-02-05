export default function DisabledTier({ title }: { title: string }) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-6">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="text-[11px] uppercase tracking-[0.18em] text-slate-500">
          Infinity AI Workforce
        </div>
        <h1 className="mt-2 text-lg font-semibold text-slate-900">{title}</h1>
        <p className="mt-2 text-sm text-slate-600">
          This section is currently unavailable for your account.
        </p>
      </div>
    </div>
  );
}
