"use client";

import { useEffect, useState } from "react";

type Payment = {
  id: string;
  name: string | null;
  email: string | null;
  amount: number | string;
  status: string;
  source: string;
  createdAt: string;
};

type Lead = {
  id: string;
  name: string | null;
  email: string;
  phone: string | null;
  source: string | null;
  createdAt: string;
};

function formatDate(value: any) {
  if (!value) return "—";
  try {
    const d = new Date(value);
    if (isNaN(d.getTime())) return String(value);
    return d.toLocaleString();
  } catch {
    return String(value);
  }
}

function formatAmount(value: any) {
  if (value == null) return "$0.00";
  const num = typeof value === "number" ? value : Number(value);
  if (isNaN(num)) return String(value);
  return `$${(num / 100).toFixed(2)}`;
}

export default function OverviewDashboard() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [paymentsError, setPaymentsError] = useState<string | null>(null);
  const [leadsError, setLeadsError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/payments")
      .then((res) => {
        if (!res.ok) throw new Error(`Payments API ${res.status}`);
        return res.json();
      })
      .then((data) => {
        setPayments(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        console.error("Payments fetch error:", err);
        setPaymentsError(err.message || "Error loading payments");
      });
  }, []);

  useEffect(() => {
    fetch("/api/admin/leads")
      .then((res) => {
        if (!res.ok) throw new Error(`Leads API ${res.status}`);
        return res.json();
      })
      .then((data) => {
        setLeads(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        console.error("Leads fetch error:", err);
        setLeadsError(err.message || "Error loading leads");
      });
  }, []);

  return (
    <div className="p-10 space-y-12">
      {/* PAYMENTS SECTION */}
      <section className="bg-white rounded-2xl shadow-lg p-8 border border-gray-100">
        <h2 className="text-3xl font-semibold mb-8">Payments Dashboard</h2>

        {paymentsError && (
          <div className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-700">
            {paymentsError}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-gray-100 border-b">
                <th className="p-4">ID</th>
                <th className="p-4">Name</th>
                <th className="p-4">Email</th>
                <th className="p-4">Amount</th>
                <th className="p-4">Status</th>
                <th className="p-4">Source</th>
                <th className="p-4">Created</th>
              </tr>
            </thead>

            <tbody>
              {payments.length === 0 && !paymentsError ? (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-gray-500">
                    No payments yet.
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id} className="border-b hover:bg-gray-50">
                    <td className="p-4">{p.id}</td>
                    <td className="p-4">{p.name || "N/A"}</td>
                    <td className="p-4">{p.email || "N/A"}</td>
                    <td className="p-4">{formatAmount(p.amount)}</td>
                    <td className="p-4">{p.status}</td>
                    <td className="p-4">{p.source}</td>
                    <td className="p-4">{formatDate(p.createdAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* LEADS SECTION */}
      <section className="bg-white rounded-2xl shadow-lg p-8 border border-gray-100">
        <h2 className="text-3xl font-semibold mb-8">Leads Dashboard</h2>

        {leadsError && (
          <div className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-700">
            {leadsError}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-gray-100 border-b">
                <th className="p-4">ID</th>
                <th className="p-4">Name</th>
                <th className="p-4">Email</th>
                <th className="p-4">Phone</th>
                <th className="p-4">Source</th>
                <th className="p-4">Created</th>
              </tr>
            </thead>

            <tbody>
              {leads.length === 0 && !leadsError ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-gray-500">
                    No leads found.
                  </td>
                </tr>
              ) : (
                leads.map((l) => (
                  <tr key={l.id} className="border-b hover:bg-gray-50">
                    <td className="p-4">{l.id}</td>
                    <td className="p-4">{l.name || "N/A"}</td>
                    <td className="p-4">{l.email}</td>
                    <td className="p-4">{l.phone || "N/A"}</td>
                    <td className="p-4">{l.source || "N/A"}</td>
                    <td className="p-4">{formatDate(l.createdAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
