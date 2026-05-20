import { describe, it, expect } from "vitest";
import { AnmlClient } from "../src/client.js";
import { AllowListTrustPolicy, DenyAllTrustPolicy } from "../src/config.js";

describe("AnmlClient.builder()", () => {
  it("creates a client with default configuration", () => {
    const client = AnmlClient.builder().build();
    const config = client.getConfig();

    expect(config.enforceHttps).toBe(true);
    expect(config.verifySri).toBe(true);
    expect(config.userAgent).toContain("@anml-foundation/client");
  });

  it("configures base URL", () => {
    const client = AnmlClient.builder()
      .baseUrl("https://example.com")
      .build();

    const config = client.getConfig();
    expect(config.baseUrl).toBe("https://example.com");
  });

  it("configures allow-list trust policy", () => {
    const client = AnmlClient.builder()
      .allowDomains(["example.com", "trusted.org"])
      .build();

    const config = client.getConfig();
    expect(config.trustPolicy.isTrusted("example.com")).toBe(true);
    expect(config.trustPolicy.isTrusted("trusted.org")).toBe(true);
    expect(config.trustPolicy.isTrusted("evil.com")).toBe(false);
  });

  it("configures deny-all trust policy", () => {
    const client = AnmlClient.builder().denyAll().build();

    const config = client.getConfig();
    expect(config.trustPolicy.isTrusted("example.com")).toBe(false);
  });

  it("configures custom user agent", () => {
    const client = AnmlClient.builder()
      .userAgent("MyAgent/1.0")
      .build();

    const config = client.getConfig();
    expect(config.userAgent).toBe("MyAgent/1.0");
  });

  it("configures timeouts", () => {
    const client = AnmlClient.builder()
      .timeouts({ requestMs: 5000, discoveryMs: 2000 })
      .build();

    const config = client.getConfig();
    expect(config.timeouts.requestMs).toBe(5000);
    expect(config.timeouts.discoveryMs).toBe(2000);
  });

  it("configures resource limits", () => {
    const client = AnmlClient.builder()
      .resourceLimits({ maxPaginationDepth: 50 })
      .build();

    const config = client.getConfig();
    expect(config.resourceLimits.maxPaginationDepth).toBe(50);
  });

  it("allows insecure transport", () => {
    const client = AnmlClient.builder().allowInsecure().build();

    const config = client.getConfig();
    expect(config.enforceHttps).toBe(false);
  });

  it("adds custom headers", () => {
    const client = AnmlClient.builder()
      .header("X-Custom", "value")
      .build();

    const config = client.getConfig();
    expect(config.defaultHeaders["X-Custom"]).toBe("value");
  });
});

describe("AnmlClient", () => {
  it("rejects insecure URLs when enforceHttps is true", async () => {
    const client = AnmlClient.builder()
      .baseUrl("https://example.com")
      .build();

    await expect(
      client.fetchUrl("http://example.com/.well-known/anml"),
    ).rejects.toThrow("Insecure transport");
  });

  it("provides access to consent store", () => {
    const client = AnmlClient.builder().build();
    const store = client.getConsentStore();
    expect(store).toBeDefined();
  });
});

describe("Trust Policies", () => {
  it("AllowListTrustPolicy is case-insensitive", () => {
    const policy = new AllowListTrustPolicy(["Example.COM"]);
    expect(policy.isTrusted("example.com")).toBe(true);
    expect(policy.isTrusted("EXAMPLE.COM")).toBe(true);
  });

  it("DenyAllTrustPolicy denies everything", () => {
    const policy = new DenyAllTrustPolicy();
    expect(policy.isTrusted("example.com")).toBe(false);
    expect(policy.isTrusted("localhost")).toBe(false);
  });
});
