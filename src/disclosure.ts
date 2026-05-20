/**
 * ANML Disclosure Evaluation
 *
 * Implements the 7-step RFC disclosure evaluation with consent management.
 * Before an agent answers any <ask>, it MUST evaluate constraints.
 */

import type { AnmlAsk, AnmlConstraints, AnmlDocument } from "./types.js";
import { DisclosureRequirement } from "./types.js";
import { DisclosureViolationError } from "./errors.js";
import type { TrustPolicy } from "./config.js";

// ─── Consent Store ───────────────────────────────────────────────────────────

/** A grant of consent for a specific field and domain */
export interface ConsentGrant {
  /** The field this consent applies to */
  field: string;
  /** The domain this consent was granted for */
  domain: string;
  /** When the consent was granted */
  grantedAt: Date;
  /** When the consent expires (optional) */
  expiresAt?: Date;
  /** The requirement level that was consented to */
  requirement: DisclosureRequirement;
}

/**
 * Consent store: manages user consent grants for disclosure.
 *
 * Agents MUST obtain consent before disclosing information
 * when constraints require it.
 */
export class ConsentStore {
  private grants: Map<string, ConsentGrant> = new Map();

  /** Generate a key for the consent store */
  private key(field: string, domain: string): string {
    return `${domain}:${field}`;
  }

  /** Grant consent for a field on a domain */
  grant(
    field: string,
    domain: string,
    requirement: DisclosureRequirement,
    expiresAt?: Date,
  ): void {
    this.grants.set(this.key(field, domain), {
      field,
      domain,
      grantedAt: new Date(),
      expiresAt,
      requirement,
    });
  }

  /** Revoke consent for a field on a domain */
  revoke(field: string, domain: string): void {
    this.grants.delete(this.key(field, domain));
  }

  /** Check if consent has been granted for a field on a domain */
  hasConsent(field: string, domain: string): boolean {
    const grant = this.grants.get(this.key(field, domain));
    if (!grant) return false;

    // Check expiration
    if (grant.expiresAt && grant.expiresAt < new Date()) {
      this.grants.delete(this.key(field, domain));
      return false;
    }

    return true;
  }

  /** Get the consent grant for a field on a domain */
  getGrant(field: string, domain: string): ConsentGrant | undefined {
    const grant = this.grants.get(this.key(field, domain));
    if (!grant) return undefined;

    // Check expiration
    if (grant.expiresAt && grant.expiresAt < new Date()) {
      this.grants.delete(this.key(field, domain));
      return undefined;
    }

    return grant;
  }

  /** Clear all consent grants */
  clear(): void {
    this.grants.clear();
  }

  /** Get all active grants */
  allGrants(): ConsentGrant[] {
    const now = new Date();
    const active: ConsentGrant[] = [];
    for (const [key, grant] of this.grants) {
      if (grant.expiresAt && grant.expiresAt < now) {
        this.grants.delete(key);
      } else {
        active.push(grant);
      }
    }
    return active;
  }
}

// ─── Disclosure Result ───────────────────────────────────────────────────────

/** Result of a disclosure evaluation */
export type DisclosureResult =
  | { allowed: true }
  | { allowed: false; reason: string; requirement: DisclosureRequirement };

// ─── 7-Step Disclosure Evaluation ────────────────────────────────────────────

/**
 * Evaluate whether disclosure is permitted for a given field.
 *
 * Implements the 7-step RFC disclosure evaluation:
 * 1. Identify the field being asked
 * 2. Look up constraints for that field
 * 3. Determine the requirement level
 * 4. Check trust policy for the domain
 * 5. Check consent store for existing grants
 * 6. If explicit consent required and not granted, deny
 * 7. Return the evaluation result
 *
 * @param document - The ANML document containing constraints
 * @param field - The field being evaluated for disclosure
 * @param domain - The domain requesting the information
 * @param consentStore - The consent store to check
 * @param trustPolicy - The trust policy to evaluate against
 * @returns The disclosure evaluation result
 */
export function evaluateDisclosure(
  document: AnmlDocument,
  field: string,
  domain: string,
  consentStore: ConsentStore,
  trustPolicy: TrustPolicy,
): DisclosureResult {
  // Step 1: Identify the field
  const constraints = document.constraints;

  // Step 2: Look up constraints for the field
  const disclosure = findDisclosureRule(constraints, field);

  // Step 3: Determine requirement level
  const requirement = disclosure?.requires ?? DisclosureRequirement.None;

  // If no constraint or "none", disclosure is allowed
  if (requirement === DisclosureRequirement.None) {
    return { allowed: true };
  }

  // Step 4: Check trust policy
  if (!trustPolicy.isTrusted(domain)) {
    return {
      allowed: false,
      reason: `Domain "${domain}" is not trusted`,
      requirement,
    };
  }

  // Step 5: Check consent store
  if (requirement === DisclosureRequirement.ImplicitConsent) {
    // Implicit consent: trust policy approval is sufficient
    return { allowed: true };
  }

  // Step 6: Explicit consent required
  if (requirement === DisclosureRequirement.ExplicitConsent) {
    if (consentStore.hasConsent(field, domain)) {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: `Explicit consent required for field "${field}"`,
      requirement,
    };
  }

  // Step 7: Authentication required
  if (requirement === DisclosureRequirement.Authentication) {
    // Authentication check is delegated to the caller
    if (consentStore.hasConsent(field, domain)) {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: `Authentication required for field "${field}"`,
      requirement,
    };
  }

  return { allowed: true };
}

/**
 * Evaluate all asks in a document and return which ones are allowed.
 */
export function evaluateAllAsks(
  document: AnmlDocument,
  domain: string,
  consentStore: ConsentStore,
  trustPolicy: TrustPolicy,
): Map<string, DisclosureResult> {
  const results = new Map<string, DisclosureResult>();
  const asks = document.knowledge?.ask ?? [];

  for (const ask of asks) {
    const result = evaluateDisclosure(
      document,
      ask.field,
      domain,
      consentStore,
      trustPolicy,
    );
    results.set(ask.field, result);
  }

  return results;
}

/**
 * Assert that disclosure is allowed, throwing if not.
 */
export function assertDisclosure(
  document: AnmlDocument,
  field: string,
  domain: string,
  consentStore: ConsentStore,
  trustPolicy: TrustPolicy,
): void {
  const result = evaluateDisclosure(
    document,
    field,
    domain,
    consentStore,
    trustPolicy,
  );
  if (!result.allowed) {
    throw new DisclosureViolationError(field, result.requirement);
  }
}

/**
 * Get all asks that require consent but don't have it yet.
 */
export function getPendingConsents(
  document: AnmlDocument,
  domain: string,
  consentStore: ConsentStore,
  trustPolicy: TrustPolicy,
): AnmlAsk[] {
  const asks = document.knowledge?.ask ?? [];
  const pending: AnmlAsk[] = [];

  for (const ask of asks) {
    const result = evaluateDisclosure(
      document,
      ask.field,
      domain,
      consentStore,
      trustPolicy,
    );
    if (!result.allowed) {
      pending.push(ask);
    }
  }

  return pending;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function findDisclosureRule(
  constraints: AnmlConstraints | undefined,
  field: string,
) {
  if (!constraints?.disclosure) return undefined;
  return constraints.disclosure.find((d) => d.field === field);
}
