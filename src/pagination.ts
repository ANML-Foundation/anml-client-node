/**
 * ANML Pagination
 *
 * Async iteration over paginated ANML documents using nav.next links.
 */

import type { AnmlDocument } from "./types.js";
import type { ClientConfig } from "./config.js";
import { parseAnml } from "./parser.js";

/**
 * Async generator that follows nav.next links to paginate
 * through ANML documents.
 *
 * @param config - Client configuration
 * @param initialDocument - The first document in the pagination chain
 * @param fetchFn - Optional custom fetch function
 * @yields Each ANML document in the pagination chain
 */
export async function* paginateAnml(
  config: ClientConfig,
  initialDocument: AnmlDocument,
  fetchFn: typeof fetch = fetch,
): AsyncGenerator<AnmlDocument, void, undefined> {
  let currentDoc = initialDocument;
  let depth = 0;
  const maxDepth = config.resourceLimits.maxPaginationDepth;

  // Yield the initial document
  yield currentDoc;

  // Follow nav.next links
  while (currentDoc.body?.nav?.next && depth < maxDepth) {
    const nextUrl = resolveNextUrl(currentDoc.body.nav.next, config.baseUrl);
    if (!nextUrl) break;

    depth++;

    try {
      const response = await fetchFn(nextUrl, {
        method: "GET",
        headers: {
          Accept: "application/anml+json;q=1.0, application/anml+xml;q=0.9",
          "User-Agent": config.userAgent,
          ...config.defaultHeaders,
        },
        signal: AbortSignal.timeout(config.timeouts.requestMs),
      });

      if (!response.ok) break;

      const contentType = response.headers.get("content-type") ?? "";
      const text = await response.text();

      currentDoc = parseAnml(text, contentType);
      yield currentDoc;
    } catch {
      // Stop pagination on any error
      break;
    }
  }
}

/**
 * Collect all pages into an array.
 *
 * @param config - Client configuration
 * @param initialDocument - The first document
 * @param fetchFn - Optional custom fetch function
 * @returns Array of all documents in the pagination chain
 */
export async function collectPages(
  config: ClientConfig,
  initialDocument: AnmlDocument,
  fetchFn: typeof fetch = fetch,
): Promise<AnmlDocument[]> {
  const pages: AnmlDocument[] = [];

  for await (const doc of paginateAnml(config, initialDocument, fetchFn)) {
    pages.push(doc);
  }

  return pages;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function resolveNextUrl(
  next: string,
  baseUrl?: string,
): string | null {
  if (next.startsWith("http://") || next.startsWith("https://")) {
    return next;
  }
  if (baseUrl) {
    try {
      return new URL(next, baseUrl).toString();
    } catch {
      return null;
    }
  }
  return null;
}
