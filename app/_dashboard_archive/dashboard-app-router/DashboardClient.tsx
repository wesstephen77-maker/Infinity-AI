"use client";

import React from "react";
import { LeadsTable } from "./components/LeadsTable";

export default function DashboardClient() {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-6">
        <h1 className="text-xl font-semibold text-white">Infinity AI Dashboard</h1>
        <p className="mt-2 text-sm text-neutral-400">
          Admin metrics and lead controls are being upgraded. For now, your primary focus is the new Infinity AI
          landing experience and core flows.
        </p>
      </div>
      <LeadsTable />
    </div>
  );
}
