import { describe, it, expect } from "vitest";
import { parseAnmlXml, parseAnmlJson, parseAnml } from "../src/parser.js";
import { StepStatus, DisclosureRequirement, HttpMethod } from "../src/types.js";

const SAMPLE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<anml xmlns="urn:ietf:params:xml:ns:anml:1.0" version="1.0" ttl="3600">
  <head>
    <title>Travel Booking Service</title>
    <meta name="type" value="service"/>
  </head>
  <constraints>
    <disclosure field="airline" requires="explicit-consent"/>
  </constraints>
  <state>
    <context><step>search</step></context>
    <flow>
      <step id="search" label="Search flights" status="current"/>
      <step id="select" label="Select a flight" status="pending"/>
      <step id="payment" label="Payment" status="pending" required="true"/>
      <step id="confirm" label="Confirmation" status="pending"/>
    </flow>
  </state>
  <interact>
    <action id="submit-airline" method="POST" endpoint="/airline"/>
  </interact>
  <knowledge>
    <inform ttl="3600">We offer flights to over 200 destinations worldwide.</inform>
    <ask field="airline" action="submit-airline" required="false" purpose="personalization"/>
  </knowledge>
  <persona>
    <model capability="reasoning"/>
    <language policy="native"/>
    <tone value="friendly"/>
    <instructions>Be helpful and concise.</instructions>
  </persona>
  <body>Book flights to your destination.</body>
  <footer>
    <rights holder="Example Travel, Inc." year="2026" usage="cache">
      Copyright 2026 Example Travel, Inc.
    </rights>
  </footer>
</anml>`;

const SAMPLE_JSON = JSON.stringify({
  anml: "1.0",
  ttl: 3600,
  head: {
    title: "Travel Booking Service",
    meta: [{ name: "type", value: "service" }],
  },
  constraints: {
    disclosure: [{ field: "airline", requires: "explicit-consent" }],
  },
  state: {
    context: { step: "search" },
    flow: {
      step: [
        { id: "search", label: "Search flights", status: "current" },
        { id: "select", label: "Select a flight", status: "pending" },
        { id: "payment", label: "Payment", status: "pending", required: true },
        { id: "confirm", label: "Confirmation", status: "pending" },
      ],
    },
  },
  interact: {
    action: [{ id: "submit-airline", method: "POST", endpoint: "/airline" }],
  },
  knowledge: {
    inform: [
      { ttl: 3600, content: "We offer flights to over 200 destinations worldwide." },
    ],
    ask: [
      {
        field: "airline",
        action: "submit-airline",
        required: false,
        purpose: "personalization",
      },
    ],
  },
  persona: {
    model: { capability: "reasoning" },
    language: { policy: "native" },
    tone: { value: "friendly" },
    instructions: "Be helpful and concise.",
  },
  body: { content: "Book flights to your destination." },
  footer: {
    rights: {
      holder: "Example Travel, Inc.",
      year: "2026",
      usage: "cache",
      content: "Copyright 2026 Example Travel, Inc.",
    },
  },
});

describe("parseAnmlXml", () => {
  it("parses a complete ANML XML document", () => {
    const doc = parseAnmlXml(SAMPLE_XML);

    expect(doc.anml).toBe("1.0");
    expect(doc.ttl).toBe(3600);
  });

  it("parses head section", () => {
    const doc = parseAnmlXml(SAMPLE_XML);

    expect(doc.head?.title).toBe("Travel Booking Service");
    expect(doc.head?.meta).toHaveLength(1);
    expect(doc.head?.meta?.[0].name).toBe("type");
    expect(doc.head?.meta?.[0].value).toBe("service");
  });

  it("parses constraints section", () => {
    const doc = parseAnmlXml(SAMPLE_XML);

    expect(doc.constraints?.disclosure).toHaveLength(1);
    expect(doc.constraints?.disclosure?.[0].field).toBe("airline");
    expect(doc.constraints?.disclosure?.[0].requires).toBe(
      DisclosureRequirement.ExplicitConsent,
    );
  });

  it("parses state section with flow", () => {
    const doc = parseAnmlXml(SAMPLE_XML);

    expect(doc.state?.context?.step).toBe("search");
    expect(doc.state?.flow?.step).toHaveLength(4);
    expect(doc.state?.flow?.step?.[0].id).toBe("search");
    expect(doc.state?.flow?.step?.[0].status).toBe(StepStatus.Current);
    expect(doc.state?.flow?.step?.[2].required).toBe(true);
  });

  it("parses interact section", () => {
    const doc = parseAnmlXml(SAMPLE_XML);

    expect(doc.interact?.action).toHaveLength(1);
    expect(doc.interact?.action?.[0].id).toBe("submit-airline");
    expect(doc.interact?.action?.[0].method).toBe(HttpMethod.POST);
    expect(doc.interact?.action?.[0].endpoint).toBe("/airline");
  });

  it("parses knowledge section", () => {
    const doc = parseAnmlXml(SAMPLE_XML);

    expect(doc.knowledge?.inform).toHaveLength(1);
    expect(doc.knowledge?.inform?.[0].content).toContain("200 destinations");
    expect(doc.knowledge?.inform?.[0].ttl).toBe(3600);

    expect(doc.knowledge?.ask).toHaveLength(1);
    expect(doc.knowledge?.ask?.[0].field).toBe("airline");
    expect(doc.knowledge?.ask?.[0].action).toBe("submit-airline");
    expect(doc.knowledge?.ask?.[0].purpose).toBe("personalization");
  });

  it("parses persona section", () => {
    const doc = parseAnmlXml(SAMPLE_XML);

    expect(doc.persona?.model?.capability).toBe("reasoning");
    expect(doc.persona?.language?.policy).toBe("native");
    expect(doc.persona?.tone?.value).toBe("friendly");
    expect(doc.persona?.instructions).toBe("Be helpful and concise.");
  });

  it("parses body section", () => {
    const doc = parseAnmlXml(SAMPLE_XML);

    expect(doc.body?.content).toContain("Book flights");
  });

  it("parses footer section", () => {
    const doc = parseAnmlXml(SAMPLE_XML);

    expect(doc.footer?.rights?.holder).toBe("Example Travel, Inc.");
    expect(doc.footer?.rights?.year).toBe("2026");
    expect(doc.footer?.rights?.usage).toBe("cache");
  });

  it("throws ParseError for invalid XML", () => {
    expect(() => parseAnmlXml("not xml")).toThrow();
  });

  it("throws ParseError for missing root element", () => {
    expect(() => parseAnmlXml("<html><body>hi</body></html>")).toThrow();
  });
});

describe("parseAnmlJson", () => {
  it("parses a complete ANML JSON document", () => {
    const doc = parseAnmlJson(SAMPLE_JSON);

    expect(doc.anml).toBe("1.0");
    expect(doc.ttl).toBe(3600);
    expect(doc.head?.title).toBe("Travel Booking Service");
  });

  it("parses constraints from JSON", () => {
    const doc = parseAnmlJson(SAMPLE_JSON);

    expect(doc.constraints?.disclosure?.[0].field).toBe("airline");
    expect(doc.constraints?.disclosure?.[0].requires).toBe(
      DisclosureRequirement.ExplicitConsent,
    );
  });

  it("parses flow steps from JSON", () => {
    const doc = parseAnmlJson(SAMPLE_JSON);

    expect(doc.state?.flow?.step).toHaveLength(4);
    expect(doc.state?.flow?.step?.[0].status).toBe(StepStatus.Current);
  });

  it("parses knowledge from JSON", () => {
    const doc = parseAnmlJson(SAMPLE_JSON);

    expect(doc.knowledge?.inform?.[0].content).toContain("200 destinations");
    expect(doc.knowledge?.ask?.[0].field).toBe("airline");
  });

  it("throws ParseError for invalid JSON", () => {
    expect(() => parseAnmlJson("not json")).toThrow();
  });

  it("throws ParseError for missing anml key", () => {
    expect(() => parseAnmlJson('{"foo": "bar"}')).toThrow();
  });
});

describe("parseAnml (auto-detection)", () => {
  it("detects XML from content type", () => {
    const doc = parseAnml(SAMPLE_XML, "application/anml+xml");
    expect(doc.anml).toBe("1.0");
  });

  it("detects JSON from content type", () => {
    const doc = parseAnml(SAMPLE_JSON, "application/anml+json");
    expect(doc.anml).toBe("1.0");
  });

  it("auto-detects XML from content", () => {
    const doc = parseAnml(SAMPLE_XML, "");
    expect(doc.anml).toBe("1.0");
  });

  it("auto-detects JSON from content", () => {
    const doc = parseAnml(SAMPLE_JSON, "");
    expect(doc.anml).toBe("1.0");
  });

  it("handles content type with charset", () => {
    const doc = parseAnml(SAMPLE_JSON, "application/anml+json; charset=utf-8");
    expect(doc.anml).toBe("1.0");
  });
});
