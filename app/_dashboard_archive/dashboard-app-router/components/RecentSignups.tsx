import { prisma } from "@/lib/prisma";

function maskEmail(e: string) {
  const [u, d] = e.split("@");
  if (!u || !d) return e;
  const maskedUser = u.length <= 3 ? u[0] + "***" : u.slice(0,3) + "***";
  return `${maskedUser}@${d}`;
}

export default async function RecentSignups() {
  const subs = await prisma.subscriber.findMany({
    orderBy: { createdAt: "desc" },
    take: 10,
    select: { id: true, email: true, createdAt: true },
  });

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-base font-semibold">Recent signups</h3>
        <span className="text-xs text-neutral-500">{subs.length} shown</span>
      </div>
      <ul className="divide-y divide-neutral-200">
        {subs.map((s) => (
          <li key={s.id} className="py-2 flex items-center justify-between">
            <span className="font-mono text-sm">{maskEmail(s.email)}</span>
            <span className="text-xs text-neutral-500">{new Date(s.createdAt).toLocaleString()}</span>
          </li>
        ))}
        {subs.length === 0 && (
          <li className="py-6 text-sm text-neutral-500">No signups yet.</li>
        )}
      </ul>
    </div>
  );
}
