import { describe, it, expect } from "vitest";
import { discoverLinkHeader, discoverHtmlLink } from "../src/discovery.js";

describe("discoverLinkHeader", () => {
  it("finds ANML XML link in Link header", () => {
    const headers = new Headers();
    headers.set(
      "link",
      '</anml>; rel="alternate"; type="application/anml+xml"',
    );
    const response = new Response("", { headers });

    const result = discoverLinkHeader(response);
    expect(result).toBe("/anml");
  });

  it("finds ANML JSON link in Link header", () => {
    const headers = new Headers();
    headers.set(
      "link",
      '</api/anml>; rel="alternate"; type="application/anml+json"',
    );
    const response = new Response("", { headers });

    const result = discoverLinkHeader(response);
    expect(result).toBe("/api/anml");
  });

  it("returns null when no Link header", () => {
    const response = new Response("");
    const result = discoverLinkHeader(response);
    expect(result).toBeNull();
  });

  it("returns null when Link header has no ANML type", () => {
    const headers = new Headers();
    headers.set("link", '</feed>; rel="alternate"; type="application/rss+xml"');
    const response = new Response("", { headers });

    const result = discoverLinkHeader(response);
    expect(result).toBeNull();
  });

  it("handles multiple links in header", () => {
    const headers = new Headers();
    headers.set(
      "link",
      '</feed>; rel="alternate"; type="application/rss+xml", </anml>; rel="alternate"; type="application/anml+xml"',
    );
    const response = new Response("", { headers });

    const result = discoverLinkHeader(response);
    expect(result).toBe("/anml");
  });
});

describe("discoverHtmlLink", () => {
  it("finds ANML link in HTML", () => {
    const html = `
      <html>
        <head>
          <link rel="alternate" type="application/anml+xml" href="/anml" />
        </head>
        <body></body>
      </html>
    `;

    const result = discoverHtmlLink(html);
    expect(result).toBe("/anml");
  });

  it("finds ANML JSON link in HTML", () => {
    const html = `
      <html>
        <head>
          <link rel="alternate" type="application/anml+json" href="/api/anml" />
        </head>
        <body></body>
      </html>
    `;

    const result = discoverHtmlLink(html);
    expect(result).toBe("/api/anml");
  });

  it("returns null when no ANML link in HTML", () => {
    const html = `
      <html>
        <head>
          <link rel="stylesheet" href="/style.css" />
        </head>
        <body></body>
      </html>
    `;

    const result = discoverHtmlLink(html);
    expect(result).toBeNull();
  });

  it("handles attributes in different order", () => {
    const html = `
      <html>
        <head>
          <link type="application/anml+xml" href="/anml" rel="alternate" />
        </head>
        <body></body>
      </html>
    `;

    const result = discoverHtmlLink(html);
    expect(result).toBe("/anml");
  });
});
