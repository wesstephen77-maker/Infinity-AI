export default function GlassPanel({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return <div className={`ia-glass ia-ring rounded-2xl ${className}`}>{children}</div>;
}
