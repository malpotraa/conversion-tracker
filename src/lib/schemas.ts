import { z } from "zod";

export const SERVER_SIDE_STATUSES = ["none", "pending", "setup"] as const;

// The only client types the app accepts — enforced here and rendered as a
// fixed dropdown in the client dialogs.
export const CLIENT_TYPES = ["Lead Gen", "E-commerce", "Hybrid"] as const;

export const clientCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  clientType: z.enum(CLIENT_TYPES),
  accountLead: z.string().trim().min(1).max(60),
  website: z.string().trim().max(300).optional().nullable(),
  secondaryDomains: z.array(z.string().trim().min(1).max(300)).default([]),
  notes: z.string().max(2000).optional().nullable(),
  serverSideStatus: z.enum(SERVER_SIDE_STATUSES).default("none"),
});

// NOTE: update schemas are written out (not .partial() of the create schema) —
// zod's .partial() still applies .default() values for missing keys, which
// would make a status-only PATCH silently reset defaulted fields.
export const clientUpdateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  clientType: z.enum(CLIENT_TYPES).optional(),
  accountLead: z.string().trim().min(1).max(60).optional(),
  website: z.string().trim().max(300).nullable().optional(),
  secondaryDomains: z.array(z.string().trim().min(1).max(300)).optional(),
  notes: z.string().max(2000).nullable().optional(),
  serverSideStatus: z.enum(SERVER_SIDE_STATUSES).optional(),
  status: z.enum(["active", "archived"]).optional(),
});

export const CONVERSION_STATUSES = ["planned", "active", "paused", "archived"] as const;

// Setup pipeline per (conversion, platform): strategist requests -> data team
// builds it in GTM -> dept head creates it on the platform (live).
export const SETUP_STAGES = ["requested", "gtm_done", "live"] as const;

export const platformNameEntrySchema = z.object({
  platformId: z.string().min(1),
  platformName: z.string().trim().max(200),
  setupStage: z.enum(SETUP_STAGES).default("requested"),
  notes: z.string().max(1000).optional().nullable(),
});

export const conversionCreateSchema = z.object({
  canonicalName: z.string(),
  description: z.string().max(2000).optional().nullable(),
  isPrimary: z.boolean().default(false),
  inMetaBundle: z.boolean().default(false),
  status: z.enum(CONVERSION_STATUSES).default("active"),
  platformNames: z.array(platformNameEntrySchema).default([]),
});

export const conversionUpdateSchema = z.object({
  canonicalName: z.string().optional(),
  description: z.string().max(2000).nullable().optional(),
  isPrimary: z.boolean().optional(),
  inMetaBundle: z.boolean().optional(),
  status: z.enum(CONVERSION_STATUSES).optional(),
  platformNames: z.array(platformNameEntrySchema).optional(),
});

export const clientPlatformAddSchema = z.object({
  platformId: z.string().min(1),
  notes: z.string().max(1000).optional().nullable(),
});

export const platformCreateSchema = z.object({
  name: z.string().trim().min(1).max(60),
  category: z.enum(["ad_platform", "analytics", "call_tracking", "other"]).default("other"),
});
