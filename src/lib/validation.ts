export const CANONICAL_MAX = 25;
export const CANONICAL_RE = /^[A-Za-z0-9_ ]+$/;

/** Hard rules for the canonical (sheet) name. Returns a list of errors; empty = valid. */
export function validateCanonicalName(name: string): string[] {
  const errors: string[] = [];
  if (name.length === 0) errors.push("Name is required.");
  if (name.length > CANONICAL_MAX) errors.push(`Max ${CANONICAL_MAX} characters (currently ${name.length}).`);
  if (name.length > 0 && !CANONICAL_RE.test(name))
    errors.push("Only letters, numbers, underscores and spaces — no special characters or parentheses.");
  if (name !== name.trim()) errors.push("No leading or trailing spaces.");
  return errors;
}

export type NameCheckLevel = "ok" | "info" | "warn";
export type NameCheck = { level: NameCheckLevel; messages: string[] };

const META_STANDARD_EVENTS = [
  "AddPaymentInfo",
  "AddToCart",
  "AddToWishlist",
  "CompleteRegistration",
  "Contact",
  "CustomizeProduct",
  "Donate",
  "FindLocation",
  "InitiateCheckout",
  "Lead",
  "Purchase",
  "Schedule",
  "Search",
  "StartTrial",
  "SubmitApplication",
  "Subscribe",
  "ViewContent",
];

const GA4_RESERVED_PREFIXES = ["google_", "ga_", "firebase_"];

/**
 * Soft, per-platform naming rules. Never blocks saving — historical names
 * that violate platform rules must remain storable. Returns warnings/hints.
 */
export function validatePlatformName(platformSlug: string, name: string): NameCheck {
  const messages: string[] = [];
  let level: NameCheckLevel = "ok";
  const warn = (m: string) => {
    messages.push(m);
    level = "warn";
  };
  const info = (m: string) => {
    messages.push(m);
    if (level === "ok") level = "info";
  };

  if (!name) return { level: "ok", messages: [] };

  switch (platformSlug) {
    case "ga4": {
      if (name.length > 40) warn(`GA4 event names are limited to 40 characters (currently ${name.length}).`);
      if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(name))
        warn("GA4 event names must start with a letter and contain only letters, numbers and underscores (no spaces).");
      const reserved = GA4_RESERVED_PREFIXES.find((p) => name.toLowerCase().startsWith(p));
      if (reserved) warn(`"${reserved}" is a reserved GA4 prefix.`);
      break;
    }
    case "meta": {
      if (name.length > 50) warn(`Meta event names should stay under 50 characters (currently ${name.length}).`);
      if (META_STANDARD_EVENTS.includes(name)) info(`Matches the Meta standard event "${name}" — usually intentional.`);
      break;
    }
    default: {
      if (name.length > 100) warn(`Keep platform names under 100 characters (currently ${name.length}).`);
    }
  }

  return { level, messages };
}
