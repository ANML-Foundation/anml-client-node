/**
 * Client Configuration
 *
 * Builder pattern for constructing AnmlClient instances with
 * trust policies, timeouts, retry logic, and resource limits.
 */

// ─── Trust Policies ──────────────────────────────────────────────────────────

/** Trust policy interface: determines whether a domain is trusted */
export interface TrustPolicy {
  /** Returns true if the domain is trusted */
  isTrusted(domain: string): boolean;
}

/** Allow-list trust policy: only specified domains are trusted */
export class AllowListTrustPolicy implements TrustPolicy {
  private readonly domains: Set<string>;

  constructor(domains: string[]) {
    this.domains = new Set(domains.map((d) => d.toLowerCase()));
  }

  isTrusted(domain: string): boolean {
    return this.domains.has(domain.toLowerCase());
  }

  /** Add a domain to the allow list */
  addDomain(domain: string): void {
    this.domains.add(domain.toLowerCase());
  }

  /** Remove a domain from the allow list */
  removeDomain(domain: string): void {
    this.domains.delete(domain.toLowerCase());
  }
}

/** Deny-all trust policy: no domains are trusted */
export class DenyAllTrustPolicy implements TrustPolicy {
  isTrusted(_domain: string): boolean {
    return false;
  }
}

/** Allow-all trust policy: all domains are trusted (use with caution) */
export class AllowAllTrustPolicy implements TrustPolicy {
  isTrusted(_domain: string): boolean {
    return true;
  }
}

// ─── Timeout Configuration ───────────────────────────────────────────────────

/** Timeout configuration for various operations */
export interface TimeoutConfig {
  /** Connection timeout in milliseconds */
  connectMs: number;
  /** Request timeout in milliseconds */
  requestMs: number;
  /** Discovery timeout in milliseconds */
  discoveryMs: number;
}

/** Default timeout values */
export const DEFAULT_TIMEOUTS: TimeoutConfig = {
  connectMs: 5_000,
  requestMs: 30_000,
  discoveryMs: 10_000,
};

// ─── Retry Policy ────────────────────────────────────────────────────────────

/** Retry policy for failed requests */
export interface RetryPolicy {
  /** Maximum number of retry attempts */
  maxRetries: number;
  /** Base delay between retries in milliseconds */
  baseDelayMs: number;
  /** Maximum delay between retries in milliseconds */
  maxDelayMs: number;
  /** Whether to use exponential backoff */
  exponentialBackoff: boolean;
}

/** Default retry policy */
export const DEFAULT_RETRY_POLICY: RetryPolicy = {
  maxRetries: 3,
  baseDelayMs: 1_000,
  maxDelayMs: 30_000,
  exponentialBackoff: true,
};

// ─── Resource Limits ─────────────────────────────────────────────────────────

/** Resource limits to prevent abuse */
export interface ResourceLimits {
  /** Maximum document size in bytes */
  maxDocumentSizeBytes: number;
  /** Maximum number of actions per document */
  maxActionsPerDocument: number;
  /** Maximum pagination depth */
  maxPaginationDepth: number;
  /** Maximum nesting depth for JSON parsing */
  maxNestingDepth: number;
}

/** Default resource limits */
export const DEFAULT_RESOURCE_LIMITS: ResourceLimits = {
  maxDocumentSizeBytes: 1_048_576, // 1 MB
  maxActionsPerDocument: 100,
  maxPaginationDepth: 100,
  maxNestingDepth: 32,
};

// ─── Client Configuration ────────────────────────────────────────────────────

/** Full client configuration */
export interface ClientConfig {
  /** Base URL for relative path resolution */
  baseUrl?: string;
  /** Trust policy for domain verification */
  trustPolicy: TrustPolicy;
  /** Timeout configuration */
  timeouts: TimeoutConfig;
  /** Retry policy */
  retryPolicy: RetryPolicy;
  /** Resource limits */
  resourceLimits: ResourceLimits;
  /** User-Agent header value */
  userAgent: string;
  /** Whether to enforce HTTPS */
  enforceHttps: boolean;
  /** Whether to verify SRI hashes */
  verifySri: boolean;
  /** Custom headers to include in all requests */
  defaultHeaders: Record<string, string>;
}

/** Default client configuration */
export const DEFAULT_CLIENT_CONFIG: ClientConfig = {
  trustPolicy: new AllowAllTrustPolicy(),
  timeouts: DEFAULT_TIMEOUTS,
  retryPolicy: DEFAULT_RETRY_POLICY,
  resourceLimits: DEFAULT_RESOURCE_LIMITS,
  userAgent: "@anml-foundation/client/0.1.0",
  enforceHttps: true,
  verifySri: true,
  defaultHeaders: {
    Accept: "application/anml+xml;q=0.9, application/anml+json;q=1.0",
  },
};

// ─── Client Config Builder ───────────────────────────────────────────────────

/** Builder for constructing ClientConfig instances */
export class ClientConfigBuilder {
  private config: ClientConfig;

  constructor() {
    this.config = { ...DEFAULT_CLIENT_CONFIG };
  }

  /** Set the base URL for relative path resolution */
  baseUrl(url: string): this {
    this.config.baseUrl = url;
    return this;
  }

  /** Set the trust policy */
  trustPolicy(policy: TrustPolicy): this {
    this.config.trustPolicy = policy;
    return this;
  }

  /** Set an allow-list trust policy with the given domains */
  allowDomains(domains: string[]): this {
    this.config.trustPolicy = new AllowListTrustPolicy(domains);
    return this;
  }

  /** Set a deny-all trust policy */
  denyAll(): this {
    this.config.trustPolicy = new DenyAllTrustPolicy();
    return this;
  }

  /** Set timeout configuration */
  timeouts(timeouts: Partial<TimeoutConfig>): this {
    this.config.timeouts = { ...this.config.timeouts, ...timeouts };
    return this;
  }

  /** Set retry policy */
  retryPolicy(policy: Partial<RetryPolicy>): this {
    this.config.retryPolicy = { ...this.config.retryPolicy, ...policy };
    return this;
  }

  /** Set resource limits */
  resourceLimits(limits: Partial<ResourceLimits>): this {
    this.config.resourceLimits = { ...this.config.resourceLimits, ...limits };
    return this;
  }

  /** Set the User-Agent header */
  userAgent(agent: string): this {
    this.config.userAgent = agent;
    return this;
  }

  /** Disable HTTPS enforcement (for development only) */
  allowInsecure(): this {
    this.config.enforceHttps = false;
    return this;
  }

  /** Disable SRI verification */
  skipSriVerification(): this {
    this.config.verifySri = false;
    return this;
  }

  /** Add a default header */
  header(name: string, value: string): this {
    this.config.defaultHeaders[name] = value;
    return this;
  }

  /** Build the final configuration */
  build(): ClientConfig {
    return { ...this.config };
  }
}
