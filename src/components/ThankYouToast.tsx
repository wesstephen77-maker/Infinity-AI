"use client";
import { useEffect } from "react";
import { useToast } from "@/components/toast/ToastProvider";

export default function ThankYouToast() {
  const toast = useToast();
  useEffect(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      const ok = p.get("ok") === "1";
      const already = p.get("already") === "1";
      const error = p.get("error");
      if (ok) toast("You're on the list! 🎉");
      else if (already) toast("You're already on the list.");
      else if (error) toast(`Error: ${decodeURIComponent(error)}`);
    } catch {
      // ignore
    }
  }, [toast]);
  return null;
}
