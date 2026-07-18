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

  // ---- Client 1: Abode Crafted Wood Furnishings (from the sheet) ----
  const abode = await prisma.client.upsert({
    where: { name: "Abode Crafted Wood Furnishings" },
    update: { serverSideStatus: "setup" },
    create: {
      name: "Abode Crafted Wood Furnishings",
      clientType: "Lead Gen",
      accountLead: "Hannah",
      website: "https://abodecraftedwood.com",
      secondaryDomains: JSON.stringify(["https://abode-quotes.com"]),
      notes: "Squeeze page for quote campaigns on secondary domain.",
      serverSideStatus: "setup",
    },
  });

  for (const slug of ["meta", "google-ads", "ga4"]) {
    await prisma.clientPlatform.upsert({
      where: { clientId_platformId: { clientId: abode.id, platformId: platforms[slug] } },
      update: {},
      create: { clientId: abode.id, platformId: platforms[slug] },
    });
  }

  type SeedConv = {
    name: string;
    isPrimary?: boolean;
    inMetaBundle?: boolean;
    status?: string;
    names?: Record<string, { n: string; stage?: string; notes?: string }>;
  };

  const abodeConversions: SeedConv[] = [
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
  for (const c of abodeConversions) {
    const conv = await prisma.conversion.upsert({
      where: { clientId_canonicalName: { clientId: abode.id, canonicalName: c.name } },
      update: {},
      create: {
        clientId: abode.id,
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

  // ---- Client 2: Peak Performance HVAC (lead gen + CallRail) ----
  const peak = await prisma.client.upsert({
    where: { name: "Peak Performance HVAC" },
    update: { serverSideStatus: "pending" },
    create: {
      name: "Peak Performance HVAC",
      clientType: "Lead Gen",
      accountLead: "Brad",
      website: "https://peakhvac.com",
      notes: "CallRail listed per service agreement — closing team (Brad).",
      serverSideStatus: "pending",
    },
  });
  for (const slug of ["google-ads", "ga4", "callrail"]) {
    await prisma.clientPlatform.upsert({
      where: { clientId_platformId: { clientId: peak.id, platformId: platforms[slug] } },
      update: {},
      create: {
        clientId: peak.id,
        platformId: platforms[slug],
        notes: slug === "callrail" ? "Per service agreement — closing team (Brad)" : undefined,
      },
    });
  }
  const peakConvs: SeedConv[] = [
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
  for (const c of peakConvs) {
    const conv = await prisma.conversion.upsert({
      where: { clientId_canonicalName: { clientId: peak.id, canonicalName: c.name } },
      update: {},
      create: {
        clientId: peak.id,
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

  // ---- Client 3: Lumen & Oak (e-commerce) ----
  const lumen = await prisma.client.upsert({
    where: { name: "Lumen & Oak" },
    update: {},
    create: {
      name: "Lumen & Oak",
      clientType: "E-commerce",
      accountLead: "Hannah",
      website: "https://lumenandoak.com",
    },
  });
  for (const slug of ["meta", "google-ads", "ga4", "linkedin"]) {
    await prisma.clientPlatform.upsert({
      where: { clientId_platformId: { clientId: lumen.id, platformId: platforms[slug] } },
      update: {},
      create: { clientId: lumen.id, platformId: platforms[slug] },
    });
  }
  const lumenConvs: SeedConv[] = [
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
  for (const c of lumenConvs) {
    const conv = await prisma.conversion.upsert({
      where: { clientId_canonicalName: { clientId: lumen.id, canonicalName: c.name } },
      update: {},
      create: {
        clientId: lumen.id,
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
