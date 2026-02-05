export function digitsOnly(input: string): string {
  return (input || "").replace(/\D+/g, "");
}

export function normalizeUsDigits10(input: string): string {
  const d = digitsOnly(input);
  if (d.length === 11 && d.startsWith("1")) return d.slice(1);
  if (d.length === 10) return d;
  return d.slice(-10);
}

export function normalizeUsE164(input: string): string {
  const d10 = normalizeUsDigits10(input);
  return d10 ? `+1${d10}` : "";
}
