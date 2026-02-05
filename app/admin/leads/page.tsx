"use client";

import { useEffect, useState } from "react";

type Lead = {
  id: string;
  email: string;
  createdAt: string;
};

export default function AdminLeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/admin/leads");
        const data = await res.json();
        setLeads(data.leads || []);
      } catch (err) {
        console.error("Error loading leads:", err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <div>
      <h1 className="text-3xl font-semibold mb-6">Leads</h1>

      {loading ? (
        <p className="text-neutral-500">Loading leads...</p>
      ) : leads.length === 0 ? (
        <p className="text-neutral-500">No leads yet.</p>
      ) : (
        <div className="space-y-3">
          {leads.map((lead) => (
            <div
              key={lead.id}
              className="border border-neutral-800 rounded-xl p-4 bg-neutral-900"
            >
              <p className="font-medium">{lead.email}</p>
              <p className="text-xs text-neutral-500">
                Created: {new Date(lead.createdAt).toLocaleString()}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
