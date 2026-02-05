export function buildBestRegardsSignature(args?: {
  name?: string | null;
  businessName?: string | null;
  phone?: string | null;
  email?: string | null;
}) {
  const lines: string[] = [];
  lines.push("Best regards,");
  if (args?.name) lines.push(args.name);
  if (args?.businessName) lines.push(args.businessName);
  if (args?.phone) lines.push(args.phone);
  if (args?.email) lines.push(args.email);
  return lines.join("\n");
}
