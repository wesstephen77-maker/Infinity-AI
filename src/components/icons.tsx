"use client";
import * as React from "react";

/** Minimal, client-safe SVG icons (no external deps) */
function SvgBase(props: React.SVGProps<SVGSVGElement>) {
  return <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" {...props} />;
}

export function IconBot(props: React.SVGProps<SVGSVGElement>) {
  return (
    <SvgBase {...props}>
      <path d="M12 2v2m-6 6h12M6 10v6a4 4 0 0 0 4 4h4a4 4 0 0 0 4-4v-6H6Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="9" cy="13" r="1" fill="currentColor" />
      <circle cx="15" cy="13" r="1" fill="currentColor" />
    </SvgBase>
  );
}

export function IconPhone(props: React.SVGProps<SVGSVGElement>) {
  return (
    <SvgBase {...props}>
      <path d="M3 5c0-1.1.9-2 2-2h2l2 5-2 1a14 14 0 0 0 6 6l1-2 5 2v2c0 1.1-.9 2-2 2A16 16 0 0 1 3 5Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    </SvgBase>
  );
}

export function IconMail(props: React.SVGProps<SVGSVGElement>) {
  return (
    <SvgBase {...props}>
      <path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" fill="none" stroke="currentColor" strokeWidth="1.5"/>
      <path d="M5 8l7 5 7-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    </SvgBase>
  );
}

export function IconCalendar(props: React.SVGProps<SVGSVGElement>) {
  return (
    <SvgBase {...props}>
      <rect x="3" y="5" width="18" height="16" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5"/>
      <path d="M8 3v4M16 3v4M3 9h18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    </SvgBase>
  );
}

export function IconChart(props: React.SVGProps<SVGSVGElement>) {
  return (
    <SvgBase {...props}>
      <path d="M4 20V4M4 20h16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
      <rect x="6" y="12" width="3" height="6" rx="1" fill="currentColor"/>
      <rect x="11" y="9" width="3" height="9" rx="1" fill="currentColor"/>
      <rect x="16" y="6" width="3" height="12" rx="1" fill="currentColor"/>
    </SvgBase>
  );
}

export function IconPipeline(props: React.SVGProps<SVGSVGElement>) {
  return (
    <SvgBase {...props}>
      <circle cx="6" cy="12" r="2" fill="currentColor"/>
      <circle cx="12" cy="12" r="2" fill="currentColor"/>
      <circle cx="18" cy="12" r="2" fill="currentColor"/>
      <path d="M8 12h2M14 12h2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    </SvgBase>
  );
}
