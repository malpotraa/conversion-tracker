/** Per-platform brand hue + short label, keyed by slug with a fallback. */
const PLATFORM_COLORS: Record<string, string> = {
  meta: "var(--p-meta)",
  "google-ads": "var(--p-google-ads)",
  ga4: "var(--p-ga4)",
  linkedin: "var(--p-linkedin)",
  x: "var(--p-x)",
  callrail: "var(--p-callrail)",
};

export function platformColor(slug: string): string {
  return PLATFORM_COLORS[slug] ?? "var(--p-default)";
}

const SHORT_LABELS: Record<string, string> = {
  "google-ads": "GAds",
  linkedin: "LI",
  callrail: "CR",
};

export function platformShortLabel(slug: string, name: string): string {
  return SHORT_LABELS[slug] ?? name;
}
