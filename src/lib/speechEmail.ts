// lib/speechEmail.ts

export function isValidEmail(email: string | null | undefined): email is string {
  if (!email) return false;
  const trimmed = email.trim().toLowerCase();
  const re = /^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/;
  return re.test(trimmed);
}

/**
 * Try to recover a real email from a full transcript or phrase.
 * Handles things like:
 *   - "djstatikaz at yahoo dot com"
 *   - "D J S T A T I K A Z at yahoo dot com"
 *   - "my email is dj s t a t i k a z@yahoo.com"
 */
export function normalizeSpokenEmail(transcriptRaw: string): string | null {
  if (!transcriptRaw) return null;

  let text = transcriptRaw
    .toLowerCase()
    .replace(/\n+/g, " ")
    .replace(/\s+/g, " ");

  // Common spoken substitutions
  text = text
    .replace(/\bat sign\b/g, "@")
    .replace(/\bat symbol\b/g, "@")
    .replace(/\bat\b/g, "@")
    .replace(/\s*@\s*/g, " @ ")
    .replace(/\bdot com\b/g, ".com")
    .replace(/\bdot net\b/g, ".net")
    .replace(/\bdot org\b/g, ".org")
    .replace(/\bdot\b/g, ".")
    .replace(/\bperiod\b/g, ".")
    .replace(/\bunderscore\b/g, "_")
    .replace(/\bdash\b/g, "-")
    .replace(/\bhyphen\b/g, "-")
    .replace(/,/g, " ");

  // Domain cleanups
  text = text
    .replace(/\bg mail\b/g, "gmail")
    .replace(/\bgee mail\b/g, "gmail")
    .replace(/\byahoo mail\b/g, "yahoo.com")
    .replace(/\boutlook mail\b/g, "outlook.com")
    .replace(/\bhotmail mail\b/g, "hotmail.com");

  // Try to zoom in around "my email is..."
  const emailPhraseMatch = text.match(
    /(email (address )?(is|at)|my email is|it's|it is)\s+([a-z0-9._%+\-\s@.]+)/,
  );

  let candidate = text;
  if (emailPhraseMatch && emailPhraseMatch[4]) {
    candidate = emailPhraseMatch[4];
  }

  const emailRegex = /([a-z0-9._%+\-\s]+)\s*@\s*([a-z0-9.\-]+\s*\.[a-z]{2,})/;
  const m = candidate.match(emailRegex);
  if (!m) {
    const globalMatch = text.match(emailRegex);
    if (!globalMatch) return null;
    return buildEmail(globalMatch[1], globalMatch[2]);
  }

  return buildEmail(m[1], m[2]);
}

function buildEmail(localRaw: string, domainRaw: string): string | null {
  const local = localRaw.replace(/\s+/g, "");
  const domain = domainRaw.replace(/\s+/g, "");
  const email = `${local}@${domain}`.toLowerCase();
  if (!isValidEmail(email)) return null;
  return email;
}
