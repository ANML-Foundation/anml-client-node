/**
 * ANML Knowledge Exchange
 *
 * Utilities for working with the knowledge section of ANML documents,
 * including extracting informs, asks, and building answers.
 */

import type {
  AnmlAnswer,
  AnmlAsk,
  AnmlDocument,
  AnmlInform,
  AnmlRefuse,
} from "./types.js";

/**
 * Extract all inform elements from a document.
 *
 * Informs are service-to-agent information that the agent
 * should process and potentially retain (subject to TTL and
 * confidentiality constraints).
 */
export function extractInforms(document: AnmlDocument): AnmlInform[] {
  return document.knowledge?.inform ?? [];
}

/**
 * Extract all ask elements from a document.
 *
 * Asks are information requests from the service. The agent
 * MUST evaluate disclosure constraints before answering.
 */
export function extractAsks(document: AnmlDocument): AnmlAsk[] {
  return document.knowledge?.ask ?? [];
}

/**
 * Extract required asks from a document.
 *
 * Note: Per the ANML spec, "required" on an ask is advisory.
 * Services MUST NOT require disclosure. Agents MAY choose to
 * refuse any ask regardless of the required attribute.
 */
export function extractRequiredAsks(document: AnmlDocument): AnmlAsk[] {
  return extractAsks(document).filter((a) => a.required === true);
}

/**
 * Extract optional asks from a document.
 */
export function extractOptionalAsks(document: AnmlDocument): AnmlAsk[] {
  return extractAsks(document).filter((a) => !a.required);
}

/**
 * Build an answer element for an ask.
 *
 * @param ask - The ask being answered
 * @param value - The value to provide
 * @returns An AnmlAnswer element
 */
export function buildAnswer(ask: AnmlAsk, value: string): AnmlAnswer {
  return {
    field: ask.field,
    content: value,
  };
}

/**
 * Build a refuse element for an ask.
 *
 * @param ask - The ask being refused
 * @param reason - Optional reason for refusal
 * @returns An AnmlRefuse element
 */
export function buildRefuse(ask: AnmlAsk, reason?: string): AnmlRefuse {
  return {
    field: ask.field,
    reason,
  };
}

/**
 * Build answers for multiple asks at once.
 *
 * @param answers - Map of field name to value
 * @param document - The document containing the asks
 * @returns Array of AnmlAnswer elements
 */
export function buildAnswers(
  answers: Record<string, string>,
  document: AnmlDocument,
): AnmlAnswer[] {
  const asks = extractAsks(document);
  const result: AnmlAnswer[] = [];

  for (const [field, value] of Object.entries(answers)) {
    const ask = asks.find((a) => a.field === field);
    if (ask) {
      result.push(buildAnswer(ask, value));
    }
  }

  return result;
}

/**
 * Get the action ID associated with an ask.
 *
 * This is the action that should be executed to submit the answer.
 */
export function getAskAction(ask: AnmlAsk): string | undefined {
  return ask.action;
}

/**
 * Filter informs by confidentiality level.
 */
export function filterInformsByConfidentiality(
  document: AnmlDocument,
  maxLevel: "public" | "internal" | "confidential" | "restricted",
): AnmlInform[] {
  const levels = ["public", "internal", "confidential", "restricted"];
  const maxIndex = levels.indexOf(maxLevel);
  const informs = extractInforms(document);

  return informs.filter((inform) => {
    const level = inform.confidentiality ?? "public";
    return levels.indexOf(level) <= maxIndex;
  });
}

/**
 * Check if any informs have expired based on their TTL.
 *
 * @param informs - The informs to check
 * @param retrievedAt - When the document was retrieved
 * @returns Informs that are still valid
 */
export function filterValidInforms(
  informs: AnmlInform[],
  retrievedAt: Date,
): AnmlInform[] {
  const now = Date.now();
  return informs.filter((inform) => {
    if (inform.ttl == null) return true;
    const expiresAt = retrievedAt.getTime() + inform.ttl * 1000;
    return now < expiresAt;
  });
}
