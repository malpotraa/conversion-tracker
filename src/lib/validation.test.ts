import { describe, expect, it } from "vitest";
import {
  CANONICAL_MAX,
  validateCanonicalName,
  validatePlatformName,
} from "./validation";

describe("validateCanonicalName (hard rules)", () => {
  it("accepts a typical sheet-style name", () => {
    expect(validateCanonicalName("contact_form_submission")).toEqual([]);
  });

  it("accepts letters, digits, underscores and spaces", () => {
    expect(validateCanonicalName("Inquiry form 2")).toEqual([]);
  });

  it("accepts a name at exactly the 25-char limit", () => {
    expect(validateCanonicalName("a".repeat(CANONICAL_MAX))).toEqual([]);
  });

  it("rejects an empty name", () => {
    expect(validateCanonicalName("")).toContain("Name is required.");
  });

  it("rejects a name over 25 chars", () => {
    const errors = validateCanonicalName("a".repeat(CANONICAL_MAX + 1));
    expect(errors.some((e) => e.includes(`Max ${CANONICAL_MAX} characters`))).toBe(true);
  });

  it("rejects special characters and parentheses", () => {
    for (const bad of ["form (v2)", "lead-gen", "purchase!", "café_lead", "a.b"]) {
      expect(validateCanonicalName(bad).length, bad).toBeGreaterThan(0);
    }
  });

  it("rejects leading/trailing whitespace", () => {
    expect(validateCanonicalName(" lead")).toContain("No leading or trailing spaces.");
    expect(validateCanonicalName("lead ")).toContain("No leading or trailing spaces.");
  });

  it("reports multiple violations at once", () => {
    const errors = validateCanonicalName(" " + "a!".repeat(15));
    expect(errors.length).toBeGreaterThanOrEqual(2);
  });
});

describe("validatePlatformName (soft rules)", () => {
  it("returns ok for an empty name on any platform", () => {
    expect(validatePlatformName("ga4", "")).toEqual({ level: "ok", messages: [] });
    expect(validatePlatformName("meta", "")).toEqual({ level: "ok", messages: [] });
  });

  describe("ga4", () => {
    it("accepts a snake_case event name", () => {
      expect(validatePlatformName("ga4", "generate_lead").level).toBe("ok");
    });

    it("warns on names over 40 chars", () => {
      const res = validatePlatformName("ga4", "a".repeat(41));
      expect(res.level).toBe("warn");
      expect(res.messages.some((m) => m.includes("40 characters"))).toBe(true);
    });

    it("warns on spaces / not starting with a letter", () => {
      expect(validatePlatformName("ga4", "form submit").level).toBe("warn");
      expect(validatePlatformName("ga4", "2nd_visit").level).toBe("warn");
      expect(validatePlatformName("ga4", "_lead").level).toBe("warn");
    });

    it("warns on reserved prefixes, case-insensitively", () => {
      for (const name of ["google_lead", "ga_click", "firebase_event", "Google_lead"]) {
        const res = validatePlatformName("ga4", name);
        expect(res.level, name).toBe("warn");
        expect(res.messages.some((m) => m.includes("reserved"))).toBe(true);
      }
    });

    it("collects multiple warnings", () => {
      const res = validatePlatformName("ga4", "ga_" + "x ".repeat(25));
      expect(res.level).toBe("warn");
      expect(res.messages.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe("meta", () => {
    it("accepts an ordinary custom event name", () => {
      expect(validatePlatformName("meta", "FormSubmit_v2").level).toBe("ok");
    });

    it("shows an info hint for Meta standard events", () => {
      for (const name of ["Lead", "Purchase", "CompleteRegistration", "AddToCart", "Subscribe", "Contact"]) {
        const res = validatePlatformName("meta", name);
        expect(res.level, name).toBe("info");
        expect(res.messages.some((m) => m.includes("standard event")), name).toBe(true);
      }
    });

    it("does not flag a near-miss of a standard event", () => {
      expect(validatePlatformName("meta", "lead").level).toBe("ok");
    });

    it("warns on names over 50 chars", () => {
      expect(validatePlatformName("meta", "a".repeat(51)).level).toBe("warn");
    });
  });

  describe("default rule (google-ads, linkedin, x, callrail, custom)", () => {
    it("accepts anything reasonable, including spaces and dashes", () => {
      expect(validatePlatformName("google-ads", "Contact Form - Website").level).toBe("ok");
      expect(validatePlatformName("callrail", "Phone Call (Main Line)").level).toBe("ok");
      expect(validatePlatformName("some-custom-platform", "whatever works").level).toBe("ok");
    });

    it("warns only past 100 chars", () => {
      expect(validatePlatformName("linkedin", "a".repeat(100)).level).toBe("ok");
      expect(validatePlatformName("linkedin", "a".repeat(101)).level).toBe("warn");
    });
  });
});
