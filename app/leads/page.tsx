"use client";

import React, { useEffect, useState } from "react";

type Lead = {
  id: string;
  name?: string;
  email: string;
  phone?: string;
  message?: string;
  source?: string;
  createdAt: string;
};

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasMounted, setHasMounted] = useState(false);

  useEffect(() => {
    setHasMounted(true);
  }, []);

  useEffect(() => {
    const loadLeads = async () => {
      try {
        const res = await fetch("/api/admin/leads");
        if (!res.ok) throw new Error("Failed to fetch leads");
        const data = await res.json();

        // Normalize shape: either [ ... ] or { leads: [ ... ] }
        let normalized: Lead[] = [];
        if (Array.isArray(data)) {
          normalized = data;
        } else if (Array.isArray((data as any).leads)) {
          normalized = (data as any).leads;
        } else {
          console.warn("Unexpected leads payload shape:", data);
          normalized = [];
        }

        setLeads(normalized);
      } catch (err: any) {
        setError(err.message || "Error loading leads");
      } finally {
        setLoading(false);
      }
    };
    loadLeads();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center">
        <p>Loading leads…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-950 text-red-300 flex items-center justify-center">
        <p>{error}</p>
      </div>
    );
  }

  const formatDate = (iso: string) => {
    if (!hasMounted) return "—";
    try {
      return new Date(iso).toLocaleString();
    } catch {
      return iso;
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 p-8">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold mb-2">Leads Dashboard</h1>
        <p className="text-slate-400 mb-8">
          All leads captured from Infinity AI Cashflow, Workforce voice calls, and other forms.
        </p>

        {(!leads || leads.length === 0) ? (
          <div className="text-slate-400">No leads found yet.</div>
        ) : (
          <div className="space-y-4">
            {leads.map((lead) => (
              <div
                key={lead.id}
                className="border border-slate-800 bg-slate-900/60 rounded-2xl p-5 shadow-sm hover:shadow-md transition"
              >
                <div className="flex justify-between items-center mb-2">
                  <div>
                    <h2 className="text-lg font-semibold text-emerald-400">
                      {lead.name || "Unnamed Lead"}
                    </h2>
                    <p className="text-sm text-slate-400">
                      {lead.email || "No email"}
                    </p>
                  </div>
                  <span className="text-xs text-slate-400">
                    {formatDate(lead.createdAt)}
                  </span>
                </div>

                <div className="grid md:grid-cols-3 gap-2 text-sm mb-3">
                  <p>
                    <span className="text-slate-400">Phone:</span>{" "}
                    <span className="text-slate-100">
                      {lead.phone || "—"}
                    </span>
                  </p>
                  <p>
                    <span className="text-slate-400">Source:</span>{" "}
                    <span className="text-slate-100">
                      {lead.source || "Website / Unknown"}
                    </span>
                  </p>
                  <p>
                    <span className="text-slate-400">ID:</span>{" "}
                    <span className="text-slate-500 text-xs">
                      {lead.id}
                    </span>
                  </p>
                </div>

                {lead.message && (
                  <div className="mt-2 text-sm text-slate-200 bg-slate-950/50 rounded-lg p-3 border border-slate-800">
                    <p className="text-slate-400 text-xs mb-1">Notes</p>
                    {lead.message}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
