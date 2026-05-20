/**
 * ANML Integrity Verification (SRI)
 *
 * Implements Subresource Integrity verification using
 * SHA-256, SHA-384, and SHA-512 via Node.js native crypto.
 */

import { createHash } from "node:crypto";
import { SriVerificationError } from "./errors.js";

/** Supported SRI hash algorithms */
export type SriAlgorithm = "sha256" | "sha384" | "sha512";

/**
 * Verify an SRI hash against data.
 *
 * @param data - The data to verify
 * @param expected - The expected SRI string (e.g., "sha256-abc123...")
 * @returns true if verification passes
 * @throws SriVerificationError if verification fails
 */
export async function verifySri(
  data: ArrayBuffer | Buffer | Uint8Array,
  expected: string,
): Promise<boolean> {
  const { algorithm, hash: expectedHash } = parseSriString(expected);
  const actualHash = computeHash(data, algorithm);

  if (actualHash !== expectedHash) {
    throw new SriVerificationError(expected, `${algorithm}-${actualHash}`);
  }

  return true;
}

/**
 * Compute an SRI hash for data.
 *
 * @param data - The data to hash
 * @param algorithm - The hash algorithm to use
 * @returns The SRI string (e.g., "sha256-abc123...")
 */
export async function computeSri(
  data: ArrayBuffer | Buffer | Uint8Array,
  algorithm: SriAlgorithm = "sha256",
): Promise<string> {
  const hash = computeHash(data, algorithm);
  return `${algorithm}-${hash}`;
}

/**
 * Verify multiple SRI hashes (any match is sufficient).
 *
 * Per the SRI spec, if multiple hashes are provided,
 * the resource is valid if ANY hash matches.
 *
 * @param data - The data to verify
 * @param expected - Space-separated SRI strings
 * @returns true if any hash matches
 */
export async function verifySriMultiple(
  data: ArrayBuffer | Buffer | Uint8Array,
  expected: string,
): Promise<boolean> {
  const hashes = expected.trim().split(/\s+/);

  for (const hash of hashes) {
    try {
      const { algorithm, hash: expectedHash } = parseSriString(hash);
      const actualHash = computeHash(data, algorithm);
      if (actualHash === expectedHash) {
        return true;
      }
    } catch {
      // Skip invalid hash strings
      continue;
    }
  }

  throw new SriVerificationError(expected, "no matching hash found");
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function parseSriString(sri: string): {
  algorithm: SriAlgorithm;
  hash: string;
} {
  const match = sri.match(/^(sha256|sha384|sha512)-(.+)$/);
  if (!match) {
    throw new SriVerificationError(sri, "invalid SRI format");
  }
  return {
    algorithm: match[1] as SriAlgorithm,
    hash: match[2],
  };
}

function computeHash(
  data: ArrayBuffer | Buffer | Uint8Array,
  algorithm: SriAlgorithm,
): string {
  const nodeAlgorithm = algorithm.replace("sha", "sha");
  const buffer = Buffer.isBuffer(data)
    ? data
    : data instanceof Uint8Array
      ? Buffer.from(data)
      : Buffer.from(data);

  return createHash(nodeAlgorithm).update(buffer).digest("base64");
}
