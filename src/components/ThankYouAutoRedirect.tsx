"use client";
import { useEffect } from "react";

export default function ThankYouAutoRedirect({ ms = 2500 }: { ms?: number }) {
  useEffect(() => {
    const t = setTimeout(() => {
      const url = new URL(window.location.href);
      const hasEmail = !!url.searchParams.get("email");
      // go home and keep a tiny flag if you want to trigger a toast there later
      window.location.href = hasEmail ? "/?subscribed=1" : "/";
    }, ms);
    return () => clearTimeout(t);
  }, [ms]);

  return null;
}
