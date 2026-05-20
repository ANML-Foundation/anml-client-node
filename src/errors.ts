/**
 * ANML Client Error Hierarchy
 *
 * Typed error classes for all failure modes in the ANML client.
 */

/** Base error for all ANML client errors */
export class AnmlClientError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AnmlClientError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/** Raised when a non-HTTPS transport is used */
export class TransportInsecureError extends AnmlClientError {
  public readonly url: string;

  constructor(url: string) {
    super(`Insecure transport: ANML requires HTTPS. Got: ${url}`);
    this.name = "TransportInsecureError";
    this.url = url;
  }
}

/** Raised when an ANML document cannot be parsed */
export class ParseError extends AnmlClientError {
  public readonly source?: string;

  constructor(message: string, source?: string) {
    super(`Parse error: ${message}`);
    this.name = "ParseError";
    this.source = source;
  }
}

/** Raised when ANML discovery fails */
export class DiscoveryError extends AnmlClientError {
  public readonly baseUrl: string;

  constructor(message: string, baseUrl: string) {
    super(`Discovery failed for ${baseUrl}: ${message}`);
    this.name = "DiscoveryError";
    this.baseUrl = baseUrl;
  }
}

/** Raised when a trust policy denies a request */
export class TrustDeniedError extends AnmlClientError {
  public readonly domain: string;

  constructor(domain: string) {
    super(`Trust denied for domain: ${domain}`);
    this.name = "TrustDeniedError";
    this.domain = domain;
  }
}

/** Raised when a disclosure constraint is violated */
export class DisclosureViolationError extends AnmlClientError {
  public readonly field: string;
  public readonly requirement: string;

  constructor(field: string, requirement: string) {
    super(
      `Disclosure violation: field "${field}" requires "${requirement}" but consent was not granted`,
    );
    this.name = "DisclosureViolationError";
    this.field = field;
    this.requirement = requirement;
  }
}

/** Raised when an action execution fails */
export class ActionExecutionError extends AnmlClientError {
  public readonly actionId: string;
  public readonly statusCode?: number;

  constructor(actionId: string, message: string, statusCode?: number) {
    super(`Action "${actionId}" failed: ${message}`);
    this.name = "ActionExecutionError";
    this.actionId = actionId;
    this.statusCode = statusCode;
  }
}

/** Raised when a request times out */
export class TimeoutError extends AnmlClientError {
  public readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

/** Raised when the circuit breaker is open */
export class CircuitBreakerOpenError extends AnmlClientError {
  public readonly domain: string;

  constructor(domain: string) {
    super(`Circuit breaker open for domain: ${domain}`);
    this.name = "CircuitBreakerOpenError";
    this.domain = domain;
  }
}

/** Raised when an unsupported extension namespace is encountered */
export class UnsupportedExtensionError extends AnmlClientError {
  public readonly namespace: string;

  constructor(namespace: string) {
    super(`Unsupported extension namespace: ${namespace}`);
    this.name = "UnsupportedExtensionError";
    this.namespace = namespace;
  }
}

/** Raised when an unsupported ANML profile/version is encountered */
export class UnsupportedProfileError extends AnmlClientError {
  public readonly version: string;

  constructor(version: string) {
    super(`Unsupported ANML version: ${version}`);
    this.name = "UnsupportedProfileError";
    this.version = version;
  }
}

/** Raised when SRI verification fails */
export class SriVerificationError extends AnmlClientError {
  public readonly expected: string;
  public readonly actual: string;

  constructor(expected: string, actual: string) {
    super(`SRI verification failed: expected ${expected}, got ${actual}`);
    this.name = "SriVerificationError";
    this.expected = expected;
    this.actual = actual;
  }
}
