"use client";

import { useMemo } from "react";
import type { Lead } from "@/types";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";

type SalesChartProps = {
  leads: Lead[];
};

export function SalesChart({ leads }: SalesChartProps) {
  const data = useMemo(() => {
    const now = new Date();
    const days: { day: string; leads: number }[] = [];

    for (let i = 0; i < 14; i++) {
      const d = new Date();
      d.setDate(now.getDate() - (13 - i));
      const key = d.toISOString().slice(0, 10); // YYYY-MM-DD

      const count = leads.filter((l) => {
        if (!l.createdAt) return false;

        const date =
          typeof l.createdAt === "string"
            ? new Date(l.createdAt)
            : (l.createdAt as Date);

        if (Number.isNaN(date.getTime())) return false;

        const createdKey = date.toISOString().slice(0, 10);
        return createdKey === key;
      }).length;

      days.push({
        day: key.slice(5), // MM-DD for display
        leads: count,
      });
    }

    return days;
  }, [leads]);

  return (
    <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-white">Leads (last 14 days)</h3>
        <span className="text-xs text-neutral-500">
          Total: {leads.length}
        </span>
      </div>
      <div className="h-52">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <XAxis
              dataKey="day"
              tick={{ fontSize: 10, fill: "#a3a3a3" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 10, fill: "#a3a3a3" }}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#0a0a0a",
                border: "1px solid #262626",
                borderRadius: "0.75rem",
                fontSize: "0.75rem",
              }}
              cursor={{ fill: "rgba(255,255,255,0.03)" }}
            />
            <Bar dataKey="leads" radius={[8, 8, 2, 2]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
