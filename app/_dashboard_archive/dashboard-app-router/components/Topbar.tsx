"use client";
import { Bell, Plus, Search, RotateCw } from "lucide-react";

export function Topbar({ onNewLead, onRefresh }: { onNewLead?: () => void; onRefresh?: () => void }) {
  return (
    <header className="sticky top-0 z-10 bg-white border-b">
      <div className="px-4 md:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-neutral-500">
          <span className="font-medium text-neutral-900">Dashboard</span>
          <span>•</span>
          <span>Infinity AI</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="hidden md:flex items-center gap-2 border rounded-xl px-3 h-10">
            <Search className="h-4 w-4" />
            <input className="outline-none text-sm w-64" placeholder="Search leads, notes, emails…" />
          </div>
          <button onClick={onRefresh} className="border rounded-xl h-10 px-3 flex items-center gap-2">
            <RotateCw className="h-4 w-4" /> Refresh
          </button>
          <button onClick={onNewLead} className="border rounded-xl h-10 px-3 flex items-center gap-2">
            <Plus className="h-4 w-4" /> New Lead
          </button>
          <button className="relative border rounded-xl h-10 w-10 flex items-center justify-center">
            <Bell className="h-4 w-4" />
            <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-black text-white text-[10px] flex items-center justify-center">3</span>
          </button>
        </div>
      </div>
    </header>
  );
}
