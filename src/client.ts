/**
 * ANML Client
 *
 * Main client class with builder pattern for interacting with
 * ANML 1.0 services. Provides fetch, discovery, action execution,
 * and pagination capabilities.
 */

import type { AnmlDocument } from "./types.js";
import type { ClientConfig } from "./config.js";
import {
  ClientConfigBuilder,
  DEFAULT_CLIENT_CONFIG,
} from "./config.js";
import { parseAnml } from "./parser.js";
import { discoverWellKnown, discoverLinkHeader } from "./discovery.js";
import { executeAction as execAction } from "./action.js";
import { paginateAnml } from "./pagination.js";
import { MiddlewareChain } from "./middleware.js";
import type { HttpMiddleware } from "./middleware.js";
import { TransportInsecureError, ParseError } from "./errors.js";
import { ConsentStore } from "./disclosure.js";

/**
 * Builder for constructing AnmlClient instances.
 */
export class AnmlClientBuilder {
  private configBuilder: ClientConfigBuilder;
  private middlewareChain: MiddlewareChain;
  private consentStore: ConsentStore;

  constructor() {
    this.configBuilder = new ClientConfigBuilder();
    this.middlewareChain = new MiddlewareChain();
    this.consentStore = new ConsentStore();
  }

  /** Set the base URL for relative path resolution */
  baseUrl(url: string): this {
    this.configBuilder.baseUrl(url);
    return this;
  }

  /** Set an allow-list trust policy */
  allowDomains(domains: string[]): this {
    this.configBuilder.allowDomains(domains);
    return this;
  }

  /** Set a deny-all trust policy */
  denyAll(): this {
    this.configBuilder.denyAll();
    return this;
  }

  /** Set the User-Agent header */
  userAgent(agent: string): this {
    this.configBuilder.userAgent(agent);
    return this;
  }

  /** Disable HTTPS enforcement (development only) */
  allowInsecure(): this {
    this.configBuilder.allowInsecure();
    return this;
  }

  /** Set timeout configuration */
  timeouts(timeouts: { connectMs?: number; requestMs?: number; discoveryMs?: number }): this {
    this.configBuilder.timeouts(timeouts);
    return this;
  }

  /** Set retry policy */
  retryPolicy(policy: { maxRetries?: number; baseDelayMs?: number }): this {
    this.configBuilder.retryPolicy(policy);
    return this;
  }

  /** Set resource limits */
  resourceLimits(limits: { maxDocumentSizeBytes?: number; maxPaginationDepth?: number }): this {
    this.configBuilder.resourceLimits(limits);
    return this;
  }

  /** Add a default header */
  header(name: string, value: string): this {
    this.configBuilder.header(name, value);
    return this;
  }

  /** Add HTTP middleware */
  middleware(mw: HttpMiddleware): this {
    this.middlewareChain.use(mw);
    return this;
  }

  /** Set a custom consent store */
  consent(store: ConsentStore): this {
    this.consentStore = store;
    return this;
  }

  /** Disable SRI verification */
  skipSriVerification(): this {
    this.configBuilder.skipSriVerification();
    return this;
  }

  /** Build the AnmlClient instance */
  build(): AnmlClient {
    const config = this.configBuilder.build();
    return new AnmlClient(config, this.middlewareChain, this.consentStore);
  }
}

/**
 * ANML 1.0 Client
 *
 * The main entry point for interacting with ANML services.
 * Use `AnmlClient.builder()` to construct instances.
 *
 * @example
 * ```typescript
 * const client = AnmlClient.builder()
 *   .baseUrl("https://example.com")
 *   .allowDomains(["example.com"])
 *   .build();
 *
 * const doc = await client.fetch("/.well-known/anml");
 * ```
 */
export class AnmlClient {
  private readonly config: ClientConfig;
  private readonly middlewareChain: MiddlewareChain;
  private readonly consentStore: ConsentStore;

  constructor(
    config?: ClientConfig,
    middlewareChain?: MiddlewareChain,
    consentStore?: ConsentStore,
  ) {
    this.config = config ?? { ...DEFAULT_CLIENT_CONFIG };
    this.middlewareChain = middlewareChain ?? new MiddlewareChain();
    this.consentStore = consentStore ?? new ConsentStore();
  }

  /** Create a new builder for constructing an AnmlClient */
  static builder(): AnmlClientBuilder {
    return new AnmlClientBuilder();
  }

  /**
   * Fetch an ANML document from a relative path.
   *
   * The path is resolved against the configured base URL.
   *
   * @param path - Relative path (e.g., "/.well-known/anml")
   * @returns Parsed ANML document
   */
  async fetch(path: string): Promise<AnmlDocument> {
    if (!this.config.baseUrl) {
      throw new ParseError("No base URL configured; use fetchUrl() instead");
    }
    const url = new URL(path, this.config.baseUrl).toString();
    return this.fetchUrl(url);
  }

  /**
   * Fetch an ANML document from an absolute URL.
   *
   * @param url - Absolute URL to fetch
   * @returns Parsed ANML document
   */
  async fetchUrl(url: string): Promise<AnmlDocument> {
    // Enforce HTTPS
    if (this.config.enforceHttps && !url.startsWith("https://")) {
      throw new TransportInsecureError(url);
    }

    // Build request context
    let context: { url: string; method: string; headers: Record<string, string>; body?: string | FormData } = {
      url,
      method: "GET",
      headers: {
        Accept: "application/anml+json;q=1.0, application/anml+xml;q=0.9",
        "User-Agent": this.config.userAgent,
        ...this.config.defaultHeaders,
      },
    };

    // Process through middleware
    context = await this.middlewareChain.processRequest(context);

    // Execute fetch with timeout
    const response = await fetch(context.url, {
      method: context.method,
      headers: context.headers,
      signal: AbortSignal.timeout(this.config.timeouts.requestMs),
    });

    // Process response through middleware
    const processedResponse =
      await this.middlewareChain.processResponse(response);

    if (!processedResponse.ok) {
      throw new ParseError(
        `HTTP ${processedResponse.status}: ${processedResponse.statusText}`,
      );
    }

    const contentType = processedResponse.headers.get("content-type") ?? "";
    const text = await processedResponse.text();

    // Check document size
    if (
      text.length > this.config.resourceLimits.maxDocumentSizeBytes
    ) {
      throw new ParseError(
        `Document exceeds maximum size of ${this.config.resourceLimits.maxDocumentSizeBytes} bytes`,
      );
    }

    return parseAnml(text, contentType);
  }

  /**
   * Discover ANML support for a base URL.
   *
   * Tries the well-known URI discovery mechanism.
   *
   * @param baseUrl - The base URL to discover (e.g., "https://example.com")
   * @returns The ANML document URL, or null if not supported
   */
  async discover(baseUrl: string): Promise<string | null> {
    return discoverWellKnown(baseUrl, {
      headers: {
        "User-Agent": this.config.userAgent,
        ...this.config.defaultHeaders,
      },
      signal: AbortSignal.timeout(this.config.timeouts.discoveryMs),
    });
  }

  /**
   * Discover ANML support from an HTTP response's Link header.
   *
   * @param response - The HTTP response to inspect
   * @returns The ANML document URL, or null if not found
   */
  discoverFromResponse(response: Response): string | null {
    return discoverLinkHeader(response);
  }

  /**
   * Execute an action defined in an ANML document.
   *
   * @param doc - The ANML document containing the action
   * @param actionId - The ID of the action to execute
   * @param params - Optional parameters to bind
   * @returns The HTTP response
   */
  async executeAction(
    doc: AnmlDocument,
    actionId: string,
    params?: Record<string, unknown>,
  ): Promise<Response> {
    return execAction(this.config, doc, actionId, params);
  }

  /**
   * Create an async generator that paginates through ANML documents.
   *
   * @param doc - The initial document to start pagination from
   * @returns Async generator yielding ANML documents
   */
  paginate(doc: AnmlDocument): AsyncGenerator<AnmlDocument, void, undefined> {
    return paginateAnml(this.config, doc);
  }

  /** Get the client configuration */
  getConfig(): ClientConfig {
    return { ...this.config };
  }

  /** Get the consent store */
  getConsentStore(): ConsentStore {
    return this.consentStore;
  }
}
