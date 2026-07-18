export type PlatformLite = {
  id: string;
  name: string;
  slug: string;
  category?: string;
  notes?: string | null;
};

export type PlatformFull = {
  id: string;
  name: string;
  slug: string;
  category: string;
  isBuiltIn: boolean;
  sortOrder: number;
  clientCount: number;
  nameCount: number;
};

export type ClientRow = {
  id: string;
  name: string;
  clientType: string;
  accountLead: string;
  website: string | null;
  secondaryDomains: string[];
  status: string;
  serverSideStatus: ServerSideStatus;
  updatedAt: string;
  platforms: PlatformLite[];
  conversionCount: number;
  primaryCount: number;
};

export type ClientsResponse = {
  clients: ClientRow[];
  clientTypes: string[];
  accountLeads: string[];
};

export type SetupStage = "requested" | "gtm_done" | "live";
export type ServerSideStatus = "none" | "pending" | "setup";

export type PlatformNameEntry = {
  platformId: string;
  platformSlug: string;
  platformName: string;
  setupStage: SetupStage;
  notes: string | null;
};

export type ConversionDetail = {
  id: string;
  canonicalName: string;
  description: string | null;
  isPrimary: boolean;
  inMetaBundle: boolean;
  status: string;
  sortOrder: number;
  updatedAt: string;
  platformNames: PlatformNameEntry[];
};

export type ClientDetail = {
  id: string;
  name: string;
  clientType: string;
  accountLead: string;
  website: string | null;
  secondaryDomains: string[];
  notes: string | null;
  status: string;
  serverSideStatus: ServerSideStatus;
  createdAt: string;
  updatedAt: string;
  platforms: PlatformLite[];
  conversions: ConversionDetail[];
};

export type AuditEntry = {
  id: string;
  entityType: string;
  entityId: string;
  clientId: string | null;
  action: string;
  changes: Record<string, { from: unknown; to: unknown }>;
  actor: string;
  createdAt: string;
};

export type PipelineItem = {
  clientId: string;
  clientName: string;
  conversionId: string;
  canonicalName: string;
  conversionStatus: string;
  platformId: string;
  platformName: string;
  platform: { name: string; slug: string };
  updatedAt: string;
};

export type PipelineResponse = {
  gtmQueue: PipelineItem[];
  platformQueue: PipelineItem[];
  serverSidePending: Array<{ id: string; name: string; accountLead: string; clientType: string }>;
  liveCount: number;
};

export type SearchResults = {
  clients: Array<{ id: string; name: string; clientType: string; accountLead: string; status: string }>;
  conversions: Array<{
    id: string;
    canonicalName: string;
    status: string;
    client: { id: string; name: string };
    matchedCanonical: boolean;
    matchedAliases: Array<{ platform: string; platformSlug: string; name: string }>;
  }>;
};
