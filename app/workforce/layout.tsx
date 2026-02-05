"use client";

import { ReactNode, useEffect, useState } from "react";

function WorkforceWaitlistEnhancer() {
  const [status, setStatus] = useState<null | "success" | "error">(null);
  const [message, setMessage] = useState<string>("");

  useEffect(() => {
    // Try to find the email input anywhere on the page
    const emailInput =
      document.querySelector<HTMLInputElement>('input[type="email"]') ||
      document.querySelector<HTMLInputElement>('input[name*="email" i]') ||
      document.querySelector<HTMLInputElement>('input[id*="email" i]');

    if (!emailInput) {
      console.warn("WorkforceWaitlistEnhancer: no email input found.");
      return;
    }

    // Prefer the form that contains the email input
    let form = emailInput.closest("form") as HTMLFormElement | null;
    if (!form) {
      form = document.querySelector<HTMLFormElement>("form");
    }
    if (!form) {
      console.warn("WorkforceWaitlistEnhancer: no form found.");
      return;
    }

    const handleSubmit = async (event: Event) => {
      event.preventDefault();
      setStatus(null);
      setMessage("");

      const email = (emailInput.value || "").trim();

      if (!email) {
        setStatus("error");
        setMessage("Please enter a valid email address.");
        return;
      }

      // Build FormData from the existing form so we capture anything else
      const formData = new FormData(form);

      // Force email + source so the leads dashboard can distinguish these
      formData.set("email", email);
      if (!formData.get("name")) {
        formData.set("name", "");
      }
      formData.set("source", "workforce-waitlist");

      try {
        const res = await fetch("/api/leads", {
          method: "POST",
          body: formData,
        });

        // If the API returns JSON, we can read it, but we don't depend on success flag
        let data: any = null;
        try {
          data = await res.json();
        } catch {
          // ignore JSON parse errors – some implementations may not return JSON
        }

        if (!res.ok) {
          const apiError =
            (data && (data.error || data.message)) ||
            `Request failed with status ${res.status}`;
          throw new Error(apiError);
        }

        // At this point, the lead should be created/updated in the DB
        setStatus("success");
        setMessage(
          "You’re on the Infinity AI Workforce waitlist. We’ll be in touch soon."
        );
        form.reset();
      } catch (err: any) {
        console.error("Error submitting workforce lead:", err);
        setStatus("error");
        setMessage(
          err?.message ||
            "Something went wrong submitting your info. Please try again."
        );
      }
    };

    form.addEventListener("submit", handleSubmit);
    return () => {
      form.removeEventListener("submit", handleSubmit);
    };
  }, []);

  if (!status) return null;

  return (
    <div className="mx-auto max-w-3xl px-4 mt-4">
      <div
        className={
          status === "success"
            ? "rounded-lg border border-emerald-500/60 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200"
            : "rounded-lg border border-rose-500/60 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        }
      >
        {message}
      </div>
    </div>
  );
}

export default function WorkforceLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <WorkforceWaitlistEnhancer />
    </>
  );
}
