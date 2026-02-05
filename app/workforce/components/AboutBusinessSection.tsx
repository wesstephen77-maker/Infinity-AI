"use client";

import { useState } from "react";

type AboutBusinessSectionProps = {
  initialValue?: string;
  onChange?: (value: string) => void;
};

export default function AboutBusinessSection({
  initialValue = "",
  onChange,
}: AboutBusinessSectionProps) {
  const [about, setAbout] = useState(initialValue);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setAbout(value);
    if (onChange) onChange(value);
  };

  return (
    <div className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold">
          About your business
        </h2>
        <p className="text-sm text-gray-500">
          Paste a short description of your business, who you serve,
          and what makes you different. The Infinity AI Workforce
          will use this to understand your brand and respond like 
          a real member of your team.
        </p>
      </div>

      <textarea
        value={about}
        onChange={handleChange}
        rows={6}
        className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
        placeholder={`Example:
We are a family-owned HVAC company based in Phoenix, AZ, serving homeowners and small businesses since 2008. We specialize in fast, honest A/C repair, new unit installs, and seasonal tune-ups. Our focus is transparency, no hidden fees, and educating customers so they can make the best decision for their home.`}
      />

      <p className="text-xs text-gray-400">
        Tip: 3–6 sentences is perfect. You can always update this later
        from your Workforce dashboard.
      </p>
    </div>
  );
}
