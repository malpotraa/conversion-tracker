import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const PLATFORMS = [
  { name: "Meta", slug: "meta", category: "ad_platform", sortOrder: 1 },
  { name: "Google Ads", slug: "google-ads", category: "ad_platform", sortOrder: 2 },
  { name: "GA4", slug: "ga4", category: "analytics", sortOrder: 3 },
  { name: "LinkedIn", slug: "linkedin", category: "ad_platform", sortOrder: 4 },
  { name: "X", slug: "x", category: "ad_platform", sortOrder: 5 },
  { name: "CallRail", slug: "callrail", category: "call_tracking", sortOrder: 6 },
];

async function main() {
  const platforms: Record<string, string> = {};
  for (const p of PLATFORMS) {
    const row = await prisma.platform.upsert({
      where: { slug: p.slug },
      update: {},
      create: { ...p, isBuiltIn: true },
    });
    platforms[p.slug] = row.id;
  }

  // Production seeds platforms only — real data arrives via the CSV import wizard.
  if (process.env.SEED_PLATFORMS_ONLY) {
    console.log("Seed complete (platforms only).");
    return;
  }

  // ---- Client 1: Acme Home Services (lead gen) ----
  const acme = await prisma.client.upsert({
    where: { name: "Acme Home Services" },
    update: { serverSideStatus: "setup" },
    create: {
      name: "Acme Home Services",
      clientType: "Lead Gen",
      accountLead: "Alex",
      website: "https://acme-home.example.com",
      secondaryDomains: JSON.stringify(["https://quotes.acme-home.example.com"]),
      notes: "Squeeze page for quote campaigns on secondary domain.",
      serverSideStatus: "setup",
    },
  });

  for (const slug of ["meta", "google-ads", "ga4"]) {
    await prisma.clientPlatform.upsert({
      where: { clientId_platformId: { clientId: acme.id, platformId: platforms[slug] } },
      update: {},
      create: { clientId: acme.id, platformId: platforms[slug] },
    });
  }

  type SeedConv = {
    name: string;
    isPrimary?: boolean;
    inMetaBundle?: boolean;
    status?: string;
    names?: Record<string, { n: string; stage?: string; notes?: string }>;
  };

  const acmeConversions: SeedConv[] = [
    {
      name: "contact_form_submission",
      isPrimary: true,
      inMetaBundle: true,
      names: {
        meta: { n: "Lead" },
        "google-ads": { n: "Contact Form - Website" },
        ga4: { n: "generate_lead" },
      },
    },
    {
      name: "Inquiry_form_submission",
      isPrimary: true,
      inMetaBundle: true,
      names: {
        meta: { n: "CompleteRegistration", notes: "Historic setup, cannot rename" },
        "google-ads": { n: "Inquiry_Form_2022" },
        ga4: { n: "inquiry_submit" },
      },
    },
    {
      name: "newsletter_subscription",
      names: {
        meta: { n: "Subscribe" },
        "google-ads": { n: "Newsletter Signup" },
        ga4: { n: "newsletter_signup", stage: "gtm_done" },
      },
    },
    {
      name: "click_to_call",
      inMetaBundle: true,
      names: {
        meta: { n: "Contact" },
        "google-ads": { n: "Clicks to Call", stage: "requested", notes: "Paused Q1 2026" },
        ga4: { n: "click_to_call" },
      },
    },
    {
      name: "click_to_email",
      names: {
        meta: { n: "click_to_email" },
        "google-ads": { n: "Email Clicks" },
        ga4: { n: "click_to_email" },
      },
    },
    { name: "add_to_cart", status: "planned" },
    { name: "begin_checkout", status: "planned" },
    { name: "purchase", status: "planned" },
    { name: "click_to_map", status: "planned" },
  ];

  let order = 0;
  for (const c of acmeConversions) {
    const conv = await prisma.conversion.upsert({
      where: { clientId_canonicalName: { clientId: acme.id, canonicalName: c.name } },
      update: {},
      create: {
        clientId: acme.id,
        canonicalName: c.name,
        isPrimary: c.isPrimary ?? false,
        inMetaBundle: c.inMetaBundle ?? false,
        status: c.status ?? "active",
        sortOrder: order++,
      },
    });
    for (const [slug, v] of Object.entries(c.names ?? {})) {
      await prisma.conversionPlatformName.upsert({
        where: { conversionId_platformId: { conversionId: conv.id, platformId: platforms[slug] } },
        update: { setupStage: v.stage ?? "live" },
        create: {
          conversionId: conv.id,
          platformId: platforms[slug],
          platformName: v.n,
          setupStage: v.stage ?? "live",
          notes: v.notes,
        },
      });
    }
  }

  // ---- Client 2: Northwind HVAC (lead gen + CallRail) ----
  const northwind = await prisma.client.upsert({
    where: { name: "Northwind HVAC" },
    update: { serverSideStatus: "pending" },
    create: {
      name: "Northwind HVAC",
      clientType: "Lead Gen",
      accountLead: "Jordan",
      website: "https://northwind-hvac.example.com",
      notes: "CallRail listed per service agreement — closing team (Jordan).",
      serverSideStatus: "pending",
    },
  });
  for (const slug of ["google-ads", "ga4", "callrail"]) {
    await prisma.clientPlatform.upsert({
      where: { clientId_platformId: { clientId: northwind.id, platformId: platforms[slug] } },
      update: {},
      create: {
        clientId: northwind.id,
        platformId: platforms[slug],
        notes: slug === "callrail" ? "Per service agreement — closing team (Jordan)" : undefined,
      },
    });
  }
  const northwindConvs: SeedConv[] = [
    {
      name: "quote_request",
      isPrimary: true,
      names: {
        "google-ads": { n: "Quote Request Form" },
        ga4: { n: "generate_lead" },
        callrail: { n: "First Time Caller", notes: "CallRail qualified call" },
      },
    },
    {
      name: "phone_call_lead",
      isPrimary: true,
      names: {
        "google-ads": { n: "Calls from Ads" },
        callrail: { n: "Qualified Call 60s" },
      },
    },
    {
      name: "service_booking",
      names: {
        "google-ads": { n: "Book Service", stage: "gtm_done" },
        ga4: { n: "service_booking", stage: "requested" },
      },
    },
  ];
  order = 0;
  for (const c of northwindConvs) {
    const conv = await prisma.conversion.upsert({
      where: { clientId_canonicalName: { clientId: northwind.id, canonicalName: c.name } },
      update: {},
      create: {
        clientId: northwind.id,
        canonicalName: c.name,
        isPrimary: c.isPrimary ?? false,
        inMetaBundle: c.inMetaBundle ?? false,
        status: c.status ?? "active",
        sortOrder: order++,
      },
    });
    for (const [slug, v] of Object.entries(c.names ?? {})) {
      await prisma.conversionPlatformName.upsert({
        where: { conversionId_platformId: { conversionId: conv.id, platformId: platforms[slug] } },
        update: { setupStage: v.stage ?? "live" },
        create: {
          conversionId: conv.id,
          platformId: platforms[slug],
          platformName: v.n,
          setupStage: v.stage ?? "live",
          notes: v.notes,
        },
      });
    }
  }

  // ---- Client 3: Cedar & Sage (e-commerce) ----
  const cedar = await prisma.client.upsert({
    where: { name: "Cedar & Sage" },
    update: {},
    create: {
      name: "Cedar & Sage",
      clientType: "E-commerce",
      accountLead: "Alex",
      website: "https://cedarandsage.example.com",
    },
  });
  for (const slug of ["meta", "google-ads", "ga4", "linkedin"]) {
    await prisma.clientPlatform.upsert({
      where: { clientId_platformId: { clientId: cedar.id, platformId: platforms[slug] } },
      update: {},
      create: { clientId: cedar.id, platformId: platforms[slug] },
    });
  }
  const cedarConvs: SeedConv[] = [
    {
      name: "purchase",
      isPrimary: true,
      inMetaBundle: true,
      names: {
        meta: { n: "Purchase" },
        "google-ads": { n: "Purchases - Shopify" },
        ga4: { n: "purchase" },
      },
    },
    {
      name: "add_to_cart",
      names: {
        meta: { n: "AddToCart" },
        "google-ads": { n: "Add To Cart 2021", notes: "Legacy name, do not rename" },
        ga4: { n: "add_to_cart" },
      },
    },
    {
      name: "begin_checkout",
      names: {
        meta: { n: "InitiateCheckout" },
        ga4: { n: "begin_checkout" },
      },
    },
    {
      name: "b2b_catalog_download",
      names: {
        linkedin: { n: "Catalog Download - LI", stage: "gtm_done" },
        ga4: { n: "file_download" },
      },
    },
  ];
  order = 0;
  for (const c of cedarConvs) {
    const conv = await prisma.conversion.upsert({
      where: { clientId_canonicalName: { clientId: cedar.id, canonicalName: c.name } },
      update: {},
      create: {
        clientId: cedar.id,
        canonicalName: c.name,
        isPrimary: c.isPrimary ?? false,
        inMetaBundle: c.inMetaBundle ?? false,
        status: c.status ?? "active",
        sortOrder: order++,
      },
    });
    for (const [slug, v] of Object.entries(c.names ?? {})) {
      await prisma.conversionPlatformName.upsert({
        where: { conversionId_platformId: { conversionId: conv.id, platformId: platforms[slug] } },
        update: { setupStage: v.stage ?? "live" },
        create: {
          conversionId: conv.id,
          platformId: platforms[slug],
          platformName: v.n,
          setupStage: v.stage ?? "live",
          notes: v.notes,
        },
      });
    }
  }

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
