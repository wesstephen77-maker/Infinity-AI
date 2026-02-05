"use client";
import { Home, BarChart3, Users2, Settings, MessageSquareMore, PhoneCall } from "lucide-react";
import Link from "next/link";

export function Sidebar() {
  const items = [
    { href: "/dashboard", label: "Overview", icon: Home },
    { href: "/dashboard#leads", label: "Leads", icon: Users2 },
    { href: "/dashboard#metrics", label: "Metrics", icon: BarChart3 },
    { href: "/dashboard#comms", label: "Comms", icon: MessageSquareMore },
    { href: "/dashboard#calls", label: "Calls", icon: PhoneCall },
    { href: "/settings", label: "Settings", icon: Settings },
  ];
  return (
    <div className="h-full p-4 md:p-6">
      <div className="mb-6">
        <div className="text-xl font-bold tracking-tight">Infinity AI</div>
        <div className="text-xs text-neutral-500">Personal Sales Assistant</div>
      </div>
      <nav className="space-y-1">
        {items.map((it) => (
          <Link key={it.href} href={it.href} className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-neutral-100 text-sm">
            <it.icon className="h-4 w-4" /> {it.label}
          </Link>
        ))}
      </nav>
      <div className="mt-8 text-xs text-neutral-500">v0.9-beta</div>
    </div>
  );
}
