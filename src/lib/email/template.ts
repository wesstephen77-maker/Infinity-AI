/**
 * Safe template shim.
 * Backward compatible:
 *  - applyLeadTemplate({ subject?, body, leadName?, businessName? }) => { subject?, body }
 *  - applyLeadTemplate("text", leadCtx) => "rendered text"
 */
export function applyLeadTemplate(input: {
  subject?: string;
  body: string;
  leadName?: string | null;
  businessName?: string | null;
}): { subject?: string; body: string };

export function applyLeadTemplate(template: string, leadCtx?: any): string;

export function applyLeadTemplate(a: any, b?: any): any {
  // 1) New form: (templateString, leadCtx) => string
  if (typeof a === "string") {
    const template = a;
    const leadCtx = b ?? {};
    const leadName = String(
      (leadCtx.leadName ?? leadCtx.name ?? leadCtx.fullName ?? "") || ""
    ).trim();
    const biz = String(
      (leadCtx.businessName ?? leadCtx.bizName ?? leadCtx.company ?? "") || ""
    ).trim();

    return template
      .replace(/\{\{\s*leadName\s*\}\}/gi, leadName || "")
      .replace(/\{\{\s*businessName\s*\}\}/gi, biz || "");
  }

  // 2) Legacy form: ({ subject?, body, leadName?, businessName? }) => { subject?, body }
  const input = a as {
    subject?: string;
    body: string;
    leadName?: string | null;
    businessName?: string | null;
  };

  const leadName = input.leadName?.trim();
  const biz = input.businessName?.trim();

  const body = String(input.body || "")
    .replace(/\{\{\s*leadName\s*\}\}/gi, leadName || "")
    .replace(/\{\{\s*businessName\s*\}\}/gi, biz || "");

  return { subject: input.subject, body };
}
