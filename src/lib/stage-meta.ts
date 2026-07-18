import type { ServerSideStatus, SetupStage } from "./types";

/**
 * Setup pipeline per (conversion, platform):
 * strategist requests -> data team builds it in GTM -> dept head creates it on
 * the platform. Each stage names whose move it is next.
 */
export const STAGE_ORDER: SetupStage[] = ["requested", "gtm_done", "live"];

export const STAGE_META: Record<
  SetupStage,
  { label: string; short: string; tone: "warning" | "accent" | "success"; waitingOn: string }
> = {
  requested: {
    label: "Requested",
    short: "REQ",
    tone: "warning",
    waitingOn: "Waiting on the data team to build it in GTM",
  },
  gtm_done: {
    label: "GTM done",
    short: "GTM",
    tone: "accent",
    waitingOn: "In GTM — waiting on the dept head to create it on the platform",
  },
  live: {
    label: "Live",
    short: "LIVE",
    tone: "success",
    waitingOn: "Created on the platform — fully set up",
  },
};

export const SERVER_SIDE_META: Record<
  ServerSideStatus,
  { label: string; tone: "neutral" | "warning" | "success" }
> = {
  none: { label: "No server-side tracking", tone: "neutral" },
  pending: { label: "Server-side: pending", tone: "warning" },
  setup: { label: "Server-side: set up", tone: "success" },
};
