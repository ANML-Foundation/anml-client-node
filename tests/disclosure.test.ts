import { describe, it, expect } from "vitest";
import {
  ConsentStore,
  evaluateDisclosure,
  evaluateAllAsks,
  getPendingConsents,
} from "../src/disclosure.js";
import { AllowAllTrustPolicy, AllowListTrustPolicy, DenyAllTrustPolicy } from "../src/config.js";
import { DisclosureRequirement } from "../src/types.js";
import type { AnmlDocument } from "../src/types.js";

function makeDocument(
  disclosures: Array<{ field: string; requires: string }>,
  asks: Array<{ field: string; required?: boolean }> = [],
): AnmlDocument {
  return {
    anml: "1.0",
    constraints: {
      disclosure: disclosures.map((d) => ({
        field: d.field,
        requires: d.requires as DisclosureRequirement,
      })),
    },
    knowledge: {
      ask: asks.map((a) => ({
        field: a.field,
        required: a.required,
      })),
    },
  };
}

describe("ConsentStore", () => {
  it("grants and checks consent", () => {
    const store = new ConsentStore();
    store.grant("email", "example.com", DisclosureRequirement.ExplicitConsent);

    expect(store.hasConsent("email", "example.com")).toBe(true);
    expect(store.hasConsent("email", "other.com")).toBe(false);
    expect(store.hasConsent("name", "example.com")).toBe(false);
  });

  it("revokes consent", () => {
    const store = new ConsentStore();
    store.grant("email", "example.com", DisclosureRequirement.ExplicitConsent);
    store.revoke("email", "example.com");

    expect(store.hasConsent("email", "example.com")).toBe(false);
  });

  it("handles expired consent", () => {
    const store = new ConsentStore();
    const pastDate = new Date(Date.now() - 1000);
    store.grant(
      "email",
      "example.com",
      DisclosureRequirement.ExplicitConsent,
      pastDate,
    );

    expect(store.hasConsent("email", "example.com")).toBe(false);
  });

  it("clears all grants", () => {
    const store = new ConsentStore();
    store.grant("email", "example.com", DisclosureRequirement.ExplicitConsent);
    store.grant("name", "example.com", DisclosureRequirement.ExplicitConsent);
    store.clear();

    expect(store.hasConsent("email", "example.com")).toBe(false);
    expect(store.hasConsent("name", "example.com")).toBe(false);
  });

  it("lists all active grants", () => {
    const store = new ConsentStore();
    store.grant("email", "example.com", DisclosureRequirement.ExplicitConsent);
    store.grant("name", "example.com", DisclosureRequirement.ExplicitConsent);

    expect(store.allGrants()).toHaveLength(2);
  });
});

describe("evaluateDisclosure", () => {
  it("allows disclosure when no constraints exist", () => {
    const doc = makeDocument([]);
    const store = new ConsentStore();
    const policy = new AllowAllTrustPolicy();

    const result = evaluateDisclosure(doc, "email", "example.com", store, policy);
    expect(result.allowed).toBe(true);
  });

  it("allows disclosure when requirement is none", () => {
    const doc = makeDocument([{ field: "email", requires: "none" }]);
    const store = new ConsentStore();
    const policy = new AllowAllTrustPolicy();

    const result = evaluateDisclosure(doc, "email", "example.com", store, policy);
    expect(result.allowed).toBe(true);
  });

  it("denies disclosure when domain is not trusted", () => {
    const doc = makeDocument([
      { field: "email", requires: "explicit-consent" },
    ]);
    const store = new ConsentStore();
    const policy = new DenyAllTrustPolicy();

    const result = evaluateDisclosure(doc, "email", "example.com", store, policy);
    expect(result.allowed).toBe(false);
  });

  it("allows implicit consent when domain is trusted", () => {
    const doc = makeDocument([
      { field: "email", requires: "implicit-consent" },
    ]);
    const store = new ConsentStore();
    const policy = new AllowListTrustPolicy(["example.com"]);

    const result = evaluateDisclosure(doc, "email", "example.com", store, policy);
    expect(result.allowed).toBe(true);
  });

  it("denies explicit consent without grant", () => {
    const doc = makeDocument([
      { field: "email", requires: "explicit-consent" },
    ]);
    const store = new ConsentStore();
    const policy = new AllowAllTrustPolicy();

    const result = evaluateDisclosure(doc, "email", "example.com", store, policy);
    expect(result.allowed).toBe(false);
    if (!result.allowed) {
      expect(result.requirement).toBe(DisclosureRequirement.ExplicitConsent);
    }
  });

  it("allows explicit consent with grant", () => {
    const doc = makeDocument([
      { field: "email", requires: "explicit-consent" },
    ]);
    const store = new ConsentStore();
    store.grant("email", "example.com", DisclosureRequirement.ExplicitConsent);
    const policy = new AllowAllTrustPolicy();

    const result = evaluateDisclosure(doc, "email", "example.com", store, policy);
    expect(result.allowed).toBe(true);
  });
});

describe("evaluateAllAsks", () => {
  it("evaluates all asks in a document", () => {
    const doc = makeDocument(
      [
        { field: "email", requires: "explicit-consent" },
        { field: "name", requires: "none" },
      ],
      [{ field: "email" }, { field: "name" }],
    );
    const store = new ConsentStore();
    const policy = new AllowAllTrustPolicy();

    const results = evaluateAllAsks(doc, "example.com", store, policy);
    expect(results.size).toBe(2);
    expect(results.get("email")?.allowed).toBe(false);
    expect(results.get("name")?.allowed).toBe(true);
  });
});

describe("getPendingConsents", () => {
  it("returns asks that need consent", () => {
    const doc = makeDocument(
      [
        { field: "email", requires: "explicit-consent" },
        { field: "name", requires: "none" },
      ],
      [{ field: "email" }, { field: "name" }],
    );
    const store = new ConsentStore();
    const policy = new AllowAllTrustPolicy();

    const pending = getPendingConsents(doc, "example.com", store, policy);
    expect(pending).toHaveLength(1);
    expect(pending[0].field).toBe("email");
  });
});
