/**
 * ANML Discovery
 *
 * Implements the three discovery mechanisms defined in the ANML RFC:
 * 1. Well-known URI (/.well-known/anml)
 * 2. HTTP Link header (rel="alternate", type="application/anml+xml")
 * 3. HTML <link> element
 */

import { DiscoveryError } from "./errors.js";

/** ANML well-known URI path */
const WELL_KNOWN_PATH = "/.well-known/anml";

/** ANML media types */
const ANML_XML_TYPE = "application/anml+xml";
const ANML_JSON_TYPE = "application/anml+json";

/**
 * Discover ANML support via the well-known URI.
 *
 * Fetches `{baseUrl}/.well-known/anml` and returns the URL if the
 * service responds with a valid ANML document.
 *
 * @param baseUrl - The base URL of the service (e.g., "https://example.com")
 * @param options - Optional fetch options (headers, signal, etc.)
 * @returns The ANML document URL, or null if not supported
 */
export async function discoverWellKnown(
  baseUrl: string,
  options?: { headers?: Record<string, string>; signal?: AbortSignal },
): Promise<string | null> {
  const url = new URL(WELL_KNOWN_PATH, baseUrl).toString();

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: `${ANML_JSON_TYPE};q=1.0, ${ANML_XML_TYPE};q=0.9`,
        ...options?.headers,
      },
      signal: options?.signal,
      redirect: "follow",
    });

    if (response.status === 404) {
      // Service does not support ANML
      return null;
    }

    if (response.status === 410) {
      // ANML support permanently removed
      return null;
    }

    if (!response.ok) {
      return null;
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (
      contentType.includes("anml+xml") ||
      contentType.includes("anml+json") ||
      contentType.includes("application/xml") ||
      contentType.includes("application/json")
    ) {
      return response.url || url;
    }

    // Check if the body looks like ANML
    const text = await response.text();
    const trimmed = text.trimStart();
    if (trimmed.startsWith("<anml") || trimmed.startsWith('{"anml"')) {
      return response.url || url;
    }

    return null;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new DiscoveryError("Discovery request timed out", baseUrl);
    }
    return null;
  }
}

/**
 * Discover ANML support from HTTP Link headers.
 *
 * Parses the Link header of an HTTP response looking for:
 * `<url>; rel="alternate"; type="application/anml+xml"`
 *
 * @param response - The HTTP response to inspect
 * @returns The ANML document URL, or null if not found
 */
export function discoverLinkHeader(response: Response): string | null {
  const linkHeader = response.headers.get("link");
  if (!linkHeader) return null;

  // Parse Link header format: <url>; rel="alternate"; type="application/anml+xml"
  const links = linkHeader.split(",");

  for (const link of links) {
    const parts = link.trim().split(";").map((p) => p.trim());
    if (parts.length < 2) continue;

    // Extract URL from angle brackets
    const urlMatch = parts[0].match(/^<(.+)>$/);
    if (!urlMatch) continue;

    const params: Record<string, string> = {};
    for (let i = 1; i < parts.length; i++) {
      const [key, ...valueParts] = parts[i].split("=");
      const value = valueParts.join("=").replace(/^"|"$/g, "");
      params[key.trim().toLowerCase()] = value;
    }

    if (
      params.rel === "alternate" &&
      (params.type === ANML_XML_TYPE || params.type === ANML_JSON_TYPE)
    ) {
      return urlMatch[1];
    }
  }

  return null;
}

/**
 * Discover ANML support from HTML content.
 *
 * Searches for `<link rel="alternate" type="application/anml+xml" href="...">`.
 *
 * @param html - The HTML content to search
 * @returns The ANML document URL, or null if not found
 */
export function discoverHtmlLink(html: string): string | null {
  // Match <link> elements with rel="alternate" and type containing "anml"
  const linkRegex =
    /<link\s[^>]*rel\s*=\s*["']alternate["'][^>]*>/gi;
  const matches = html.matchAll(linkRegex);

  for (const match of matches) {
    const tag = match[0];

    // Check type attribute
    const typeMatch = tag.match(/type\s*=\s*["']([^"']+)["']/i);
    if (!typeMatch) continue;

    const type = typeMatch[1];
    if (type !== ANML_XML_TYPE && type !== ANML_JSON_TYPE) continue;

    // Extract href
    const hrefMatch = tag.match(/href\s*=\s*["']([^"']+)["']/i);
    if (hrefMatch) {
      return hrefMatch[1];
    }
  }

  // Also check for type before rel (attribute order shouldn't matter)
  const linkRegex2 =
    /<link\s[^>]*type\s*=\s*["']application\/anml\+(?:xml|json)["'][^>]*>/gi;
  const matches2 = html.matchAll(linkRegex2);

  for (const match of matches2) {
    const tag = match[0];

    const relMatch = tag.match(/rel\s*=\s*["']alternate["']/i);
    if (!relMatch) continue;

    const hrefMatch = tag.match(/href\s*=\s*["']([^"']+)["']/i);
    if (hrefMatch) {
      return hrefMatch[1];
    }
  }

  return null;
}
