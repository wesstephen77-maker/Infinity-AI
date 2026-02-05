export function appendEmailSignature(body: string, signature: string) {
  const b = (body || "").trimEnd();
  const s = (signature || "").trim();
  if (!s) return b;
  if (b.includes(s)) return b;
  return `${b}\n\n${s}\n`;
}
