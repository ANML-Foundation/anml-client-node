/**
 * ANML Document Parser
 *
 * Parses ANML documents from XML (application/anml+xml) and
 * JSON (application/anml+json) serializations into the unified
 * AnmlDocument type.
 */

import { XMLParser } from "fast-xml-parser";
import type {
  AnmlAction,
  AnmlAsk,
  AnmlBody,
  AnmlConstraints,
  AnmlDisclosure,
  AnmlDocument,
  AnmlFlow,
  AnmlFooter,
  AnmlHead,
  AnmlInform,
  AnmlInteract,
  AnmlKnowledge,
  AnmlMeta,
  AnmlNav,
  AnmlParam,
  AnmlPersona,
  AnmlRights,
  AnmlState,
  AnmlStep,
} from "./types.js";
import { DisclosureRequirement, HttpMethod, StepStatus } from "./types.js";
import { ParseError } from "./errors.js";

// ─── XML Parser Configuration ────────────────────────────────────────────────

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  parseAttributeValue: false,
  trimValues: true,
  isArray: (name: string) => {
    // Elements that are always arrays per the ANML spec
    const arrayElements = new Set([
      "meta",
      "disclosure",

      "action",
      "param",
      "option",
      "inform",
      "ask",
      "answer",
      "refuse",
      "section",
      "item",
      "field",
      "logo",
      "color",
      "font",
      "attribution",
      "img",
      "audio",
      "video",
      "site",
    ]);
    return arrayElements.has(name);
  },
});

// ─── Public API ──────────────────────────────────────────────────────────────

/**
 * Parse an ANML document from XML string.
 */
export function parseAnmlXml(xml: string): AnmlDocument {
  try {
    const parsed = xmlParser.parse(xml);
    const root = parsed.anml ?? parsed["anml"];
    if (!root) {
      throw new ParseError("Missing root <anml> element");
    }
    return mapXmlToDocument(root);
  } catch (err) {
    if (err instanceof ParseError) throw err;
    const message = err instanceof Error ? err.message : String(err);
    throw new ParseError(message, xml.slice(0, 200));
  }
}

/**
 * Parse an ANML document from JSON string.
 */
export function parseAnmlJson(json: string): AnmlDocument {
  try {
    const obj = JSON.parse(json);
    return mapJsonToDocument(obj);
  } catch (err) {
    if (err instanceof ParseError) throw err;
    const message = err instanceof Error ? err.message : String(err);
    throw new ParseError(message, json.slice(0, 200));
  }
}

/**
 * Parse an ANML document, auto-detecting format from content type.
 *
 * @param content - Raw document content
 * @param contentType - MIME type (application/anml+xml or application/anml+json)
 */
export function parseAnml(content: string, contentType: string): AnmlDocument {
  const ct = contentType.toLowerCase().split(";")[0].trim();

  if (ct === "application/anml+json" || ct === "application/json") {
    return parseAnmlJson(content);
  }

  if (
    ct === "application/anml+xml" ||
    ct === "application/xml" ||
    ct === "text/xml"
  ) {
    return parseAnmlXml(content);
  }

  // Attempt auto-detection based on content
  const trimmed = content.trimStart();
  if (trimmed.startsWith("{")) {
    return parseAnmlJson(content);
  }
  if (trimmed.startsWith("<")) {
    return parseAnmlXml(content);
  }

  throw new ParseError(`Unsupported content type: ${contentType}`);
}

// ─── XML Mapping ─────────────────────────────────────────────────────────────

function mapXmlToDocument(root: Record<string, unknown>): AnmlDocument {
  const doc: AnmlDocument = {
    anml: String(attr(root, "version") ?? "1.0"),
  };

  if (attr(root, "lang")) doc.lang = String(attr(root, "lang"));
  if (attr(root, "ttl") != null) doc.ttl = parseInt(String(attr(root, "ttl")), 10);
  if (attr(root, "role")) doc.role = attr(root, "role") as AnmlDocument["role"];
  if (attr(root, "supported-versions"))
    doc["supported-versions"] = String(attr(root, "supported-versions"));

  if (root.head) doc.head = mapXmlHead(root.head as Record<string, unknown>);
  if (root.constraints)
    doc.constraints = mapXmlConstraints(
      root.constraints as Record<string, unknown>,
    );
  if (root.state)
    doc.state = mapXmlState(root.state as Record<string, unknown>);
  if (root.interact)
    doc.interact = mapXmlInteract(root.interact as Record<string, unknown>);
  if (root.knowledge)
    doc.knowledge = mapXmlKnowledge(root.knowledge as Record<string, unknown>);
  if (root.persona)
    doc.persona = mapXmlPersona(root.persona as Record<string, unknown>);
  if (root.body) doc.body = mapXmlBody(root.body as Record<string, unknown>);
  if (root.footer)
    doc.footer = mapXmlFooter(root.footer as Record<string, unknown>);

  return doc;
}

function attr(obj: Record<string, unknown>, name: string): unknown {
  return obj[`@_${name}`];
}

function textContent(obj: unknown): string {
  if (typeof obj === "string") return obj;
  if (typeof obj === "number") return String(obj);
  if (obj && typeof obj === "object" && "#text" in obj) {
    return String((obj as Record<string, unknown>)["#text"]);
  }
  return "";
}

function mapXmlHead(head: Record<string, unknown>): AnmlHead {
  const result: AnmlHead = {};

  if (head.title) {
    result.title = textContent(head.title);
  }

  if (head.meta) {
    const metas = Array.isArray(head.meta) ? head.meta : [head.meta];
    result.meta = metas.map(
      (m: Record<string, unknown>): AnmlMeta => ({
        name: String(attr(m, "name") ?? ""),
        value: String(attr(m, "value") ?? ""),
      }),
    );
  }

  return result;
}

function mapXmlConstraints(
  constraints: Record<string, unknown>,
): AnmlConstraints {
  const result: AnmlConstraints = {};

  if (constraints.disclosure) {
    const disclosures = Array.isArray(constraints.disclosure)
      ? constraints.disclosure
      : [constraints.disclosure];
    result.disclosure = disclosures.map(
      (d: Record<string, unknown>): AnmlDisclosure => ({
        field: String(attr(d, "field") ?? ""),
        requires: (attr(d, "requires") as DisclosureRequirement) ??
          DisclosureRequirement.None,
      }),
    );
  }

  return result;
}

function mapXmlState(state: Record<string, unknown>): AnmlState {
  const result: AnmlState = {};

  if (state.context) {
    const ctx = state.context as Record<string, unknown>;
    const stepText = ctx.step ? textContent(ctx.step) : "";
    result.context = { step: stepText };
  }

  if (state.flow) {
    result.flow = mapXmlFlow(state.flow as Record<string, unknown>);
  }

  return result;
}

function mapXmlFlow(flow: Record<string, unknown>): AnmlFlow {
  const result: AnmlFlow = {};

  if (flow.step) {
    const steps = Array.isArray(flow.step) ? flow.step : [flow.step];
    result.step = steps.map(
      (s: Record<string, unknown>): AnmlStep => ({
        id: String(attr(s, "id") ?? ""),
        label: attr(s, "label") ? String(attr(s, "label")) : undefined,
        status: attr(s, "status") as StepStatus | undefined,
        required: attr(s, "required") === true ||
          attr(s, "required") === "true" ||
          undefined,
        next: attr(s, "next") ? String(attr(s, "next")) : undefined,
        condition: attr(s, "condition")
          ? String(attr(s, "condition"))
          : undefined,
      }),
    );
  }

  return result;
}

function mapXmlInteract(interact: Record<string, unknown>): AnmlInteract {
  const result: AnmlInteract = {};

  if (interact.action) {
    const actions = Array.isArray(interact.action)
      ? interact.action
      : [interact.action];
    result.action = actions.map(
      (a: Record<string, unknown>): AnmlAction => {
        const action: AnmlAction = {
          id: String(attr(a, "id") ?? ""),
          method: (attr(a, "method") as HttpMethod) ?? HttpMethod.GET,
          endpoint: String(attr(a, "endpoint") ?? ""),
        };

        if (attr(a, "encoding"))
          action.encoding = attr(a, "encoding") as AnmlAction["encoding"];
        if (attr(a, "confirm") === true || attr(a, "confirm") === "true")
          action.confirm = true;
        if (attr(a, "auth")) action.auth = String(attr(a, "auth"));
        if (attr(a, "idempotent") === true || attr(a, "idempotent") === "true")
          action.idempotent = true;

        if (a.param) {
          const params = Array.isArray(a.param) ? a.param : [a.param];
          action.param = params.map(
            (p: Record<string, unknown>): AnmlParam => ({
              name: String(attr(p, "name") ?? ""),
              type: attr(p, "type") as AnmlParam["type"],
              required: attr(p, "required") === true ||
                attr(p, "required") === "true" ||
                undefined,
              default: attr(p, "default")
                ? String(attr(p, "default"))
                : undefined,
              min: attr(p, "min") != null ? Number(attr(p, "min")) : undefined,
              max: attr(p, "max") != null ? Number(attr(p, "max")) : undefined,
              pattern: attr(p, "pattern")
                ? String(attr(p, "pattern"))
                : undefined,
            }),
          );
        }

        return action;
      },
    );
  }

  return result;
}

function mapXmlKnowledge(knowledge: Record<string, unknown>): AnmlKnowledge {
  const result: AnmlKnowledge = {};

  if (knowledge.inform) {
    const informs = Array.isArray(knowledge.inform)
      ? knowledge.inform
      : [knowledge.inform];
    result.inform = informs.map(
      (i: unknown): AnmlInform => {
        if (typeof i === "string") {
          return { content: i };
        }
        const obj = i as Record<string, unknown>;
        return {
          content: textContent(obj),
          ttl: attr(obj, "ttl") != null ? parseInt(String(attr(obj, "ttl")), 10) : undefined,
          confidentiality: attr(obj, "confidentiality") as
            | AnmlInform["confidentiality"]
            | undefined,
        };
      },
    );
  }

  if (knowledge.ask) {
    const asks = Array.isArray(knowledge.ask)
      ? knowledge.ask
      : [knowledge.ask];
    result.ask = asks.map(
      (a: Record<string, unknown>): AnmlAsk => ({
        field: String(attr(a, "field") ?? ""),
        action: attr(a, "action") ? String(attr(a, "action")) : undefined,
        required: attr(a, "required") === true ||
          attr(a, "required") === "true" ||
          undefined,
        purpose: attr(a, "purpose") ? String(attr(a, "purpose")) : undefined,
        type: attr(a, "type") as AnmlAsk["type"],
      }),
    );
  }

  return result;
}

function mapXmlPersona(persona: Record<string, unknown>): AnmlPersona {
  const result: AnmlPersona = {};

  if (persona.model) {
    const m = persona.model as Record<string, unknown>;
    result.model = { capability: attr(m, "capability") ? String(attr(m, "capability")) : undefined };
  }
  if (persona.language) {
    const l = persona.language as Record<string, unknown>;
    result.language = { policy: attr(l, "policy") ? String(attr(l, "policy")) : undefined };
  }
  if (persona.tone) {
    const t = persona.tone as Record<string, unknown>;
    result.tone = { value: String(attr(t, "value") ?? "") };
  }
  if (persona.voice) {
    const v = persona.voice as Record<string, unknown>;
    result.voice = { value: attr(v, "value") ? String(attr(v, "value")) : undefined };
  }
  if (persona.instructions) {
    result.instructions = textContent(persona.instructions);
  }

  return result;
}

function mapXmlBody(body: Record<string, unknown>): AnmlBody {
  const result: AnmlBody = {};

  const text = textContent(body);
  if (text) result.content = text;

  if (body.nav) {
    const n = body.nav as Record<string, unknown>;
    const nav: AnmlNav = {};
    if (attr(n, "next")) nav.next = String(attr(n, "next"));
    if (attr(n, "prev")) nav.prev = String(attr(n, "prev"));
    if (attr(n, "cursor")) nav.cursor = String(attr(n, "cursor"));
    result.nav = nav;
  }

  return result;
}

function mapXmlFooter(footer: Record<string, unknown>): AnmlFooter {
  const result: AnmlFooter = {};

  if (footer.rights) {
    const r = footer.rights as Record<string, unknown>;
    const rights: AnmlRights = {};
    if (attr(r, "holder")) rights.holder = String(attr(r, "holder"));
    if (attr(r, "year")) rights.year = String(attr(r, "year"));
    if (attr(r, "usage")) rights.usage = attr(r, "usage") as AnmlRights["usage"];
    const text = textContent(r);
    if (text) rights.content = text;
    result.rights = rights;
  }

  return result;
}

// ─── JSON Mapping ────────────────────────────────────────────────────────────

function mapJsonToDocument(obj: Record<string, unknown>): AnmlDocument {
  if (!obj.anml) {
    throw new ParseError('Missing "anml" version key in JSON document');
  }

  const doc: AnmlDocument = {
    anml: String(obj.anml),
  };

  if (obj.lang) doc.lang = String(obj.lang);
  if (obj.ttl != null) doc.ttl = Number(obj.ttl);
  if (obj.role) doc.role = obj.role as AnmlDocument["role"];
  if (obj["supported-versions"])
    doc["supported-versions"] = String(obj["supported-versions"]);

  if (obj.head) doc.head = mapJsonHead(obj.head as Record<string, unknown>);
  if (obj.constraints)
    doc.constraints = mapJsonConstraints(
      obj.constraints as Record<string, unknown>,
    );
  if (obj.state)
    doc.state = mapJsonState(obj.state as Record<string, unknown>);
  if (obj.interact)
    doc.interact = mapJsonInteract(obj.interact as Record<string, unknown>);
  if (obj.knowledge)
    doc.knowledge = mapJsonKnowledge(obj.knowledge as Record<string, unknown>);
  if (obj.persona)
    doc.persona = mapJsonPersona(obj.persona as Record<string, unknown>);
  if (obj.body) doc.body = mapJsonBody(obj.body as Record<string, unknown>);
  if (obj.footer)
    doc.footer = mapJsonFooter(obj.footer as Record<string, unknown>);

  return doc;
}

function mapJsonHead(head: Record<string, unknown>): AnmlHead {
  const result: AnmlHead = {};
  if (head.title) result.title = String(head.title);
  if (head.meta) {
    const metas = Array.isArray(head.meta) ? head.meta : [head.meta];
    result.meta = metas.map(
      (m: Record<string, unknown>): AnmlMeta => ({
        name: String(m.name ?? ""),
        value: String(m.value ?? ""),
      }),
    );
  }
  return result;
}

function mapJsonConstraints(
  constraints: Record<string, unknown>,
): AnmlConstraints {
  const result: AnmlConstraints = {};
  if (constraints.disclosure) {
    const disclosures = Array.isArray(constraints.disclosure)
      ? constraints.disclosure
      : [constraints.disclosure];
    result.disclosure = disclosures.map(
      (d: Record<string, unknown>): AnmlDisclosure => ({
        field: String(d.field ?? ""),
        requires: (d.requires as DisclosureRequirement) ??
          DisclosureRequirement.None,
      }),
    );
  }
  return result;
}

function mapJsonState(state: Record<string, unknown>): AnmlState {
  const result: AnmlState = {};
  if (state.context) {
    const ctx = state.context as Record<string, unknown>;
    result.context = { step: String(ctx.step ?? "") };
  }
  if (state.flow) {
    const flow = state.flow as Record<string, unknown>;
    result.flow = mapJsonFlow(flow);
  }
  return result;
}

function mapJsonFlow(flow: Record<string, unknown>): AnmlFlow {
  const result: AnmlFlow = {};
  if (flow.step) {
    const steps = Array.isArray(flow.step) ? flow.step : [flow.step];
    result.step = steps.map(
      (s: Record<string, unknown>): AnmlStep => ({
        id: String(s.id ?? ""),
        label: s.label ? String(s.label) : undefined,
        status: s.status as StepStatus | undefined,
        required: s.required === true || undefined,
        next: s.next ? String(s.next) : undefined,
        condition: s.condition ? String(s.condition) : undefined,
      }),
    );
  }
  return result;
}

function mapJsonInteract(interact: Record<string, unknown>): AnmlInteract {
  const result: AnmlInteract = {};
  if (interact.action) {
    const actions = Array.isArray(interact.action)
      ? interact.action
      : [interact.action];
    result.action = actions.map(
      (a: Record<string, unknown>): AnmlAction => {
        const action: AnmlAction = {
          id: String(a.id ?? ""),
          method: (a.method as HttpMethod) ?? HttpMethod.GET,
          endpoint: String(a.endpoint ?? ""),
        };
        if (a.encoding) action.encoding = a.encoding as AnmlAction["encoding"];
        if (a.confirm === true) action.confirm = true;
        if (a.auth) action.auth = String(a.auth);
        if (a.idempotent === true) action.idempotent = true;
        if (a.param) {
          const params = Array.isArray(a.param) ? a.param : [a.param];
          action.param = params.map(
            (p: Record<string, unknown>): AnmlParam => ({
              name: String(p.name ?? ""),
              type: p.type as AnmlParam["type"],
              required: p.required === true || undefined,
              default: p.default ? String(p.default) : undefined,
              min: p.min != null ? Number(p.min) : undefined,
              max: p.max != null ? Number(p.max) : undefined,
              pattern: p.pattern ? String(p.pattern) : undefined,
            }),
          );
        }
        return action;
      },
    );
  }
  return result;
}

function mapJsonKnowledge(knowledge: Record<string, unknown>): AnmlKnowledge {
  const result: AnmlKnowledge = {};

  if (knowledge.inform) {
    const informs = Array.isArray(knowledge.inform)
      ? knowledge.inform
      : [knowledge.inform];
    result.inform = informs.map(
      (i: unknown): AnmlInform => {
        if (typeof i === "string") return { content: i };
        const obj = i as Record<string, unknown>;
        return {
          content: String(obj.content ?? ""),
          ttl: obj.ttl != null ? Number(obj.ttl) : undefined,
          confidentiality: obj.confidentiality as
            | AnmlInform["confidentiality"]
            | undefined,
        };
      },
    );
  }

  if (knowledge.ask) {
    const asks = Array.isArray(knowledge.ask)
      ? knowledge.ask
      : [knowledge.ask];
    result.ask = asks.map(
      (a: Record<string, unknown>): AnmlAsk => ({
        field: String(a.field ?? ""),
        action: a.action ? String(a.action) : undefined,
        required: a.required === true || undefined,
        purpose: a.purpose ? String(a.purpose) : undefined,
        type: a.type as AnmlAsk["type"],
      }),
    );
  }

  return result;
}

function mapJsonPersona(persona: Record<string, unknown>): AnmlPersona {
  const result: AnmlPersona = {};
  if (persona.model) {
    const m = persona.model as Record<string, unknown>;
    result.model = { capability: m.capability ? String(m.capability) : undefined };
  }
  if (persona.language) {
    const l = persona.language as Record<string, unknown>;
    result.language = { policy: l.policy ? String(l.policy) : undefined };
  }
  if (persona.tone) {
    const t = persona.tone as Record<string, unknown>;
    result.tone = { value: String(t.value ?? "") };
  }
  if (persona.voice) {
    const v = persona.voice as Record<string, unknown>;
    result.voice = { value: v.value ? String(v.value) : undefined };
  }
  if (persona.instructions) {
    result.instructions = typeof persona.instructions === "string"
      ? persona.instructions
      : String((persona.instructions as Record<string, unknown>).content ?? "");
  }
  return result;
}

function mapJsonBody(body: Record<string, unknown>): AnmlBody {
  const result: AnmlBody = {};
  if (body.content) result.content = String(body.content);
  if (body.nav) {
    const n = body.nav as Record<string, unknown>;
    const nav: AnmlNav = {};
    if (n.next) nav.next = String(n.next);
    if (n.prev) nav.prev = String(n.prev);
    if (n.cursor) nav.cursor = String(n.cursor);
    result.nav = nav;
  }
  return result;
}

function mapJsonFooter(footer: Record<string, unknown>): AnmlFooter {
  const result: AnmlFooter = {};
  if (footer.rights) {
    const r = footer.rights as Record<string, unknown>;
    const rights: AnmlRights = {};
    if (r.holder) rights.holder = String(r.holder);
    if (r.year) rights.year = String(r.year);
    if (r.usage) rights.usage = r.usage as AnmlRights["usage"];
    if (r.content) rights.content = String(r.content);
    result.rights = rights;
  }
  return result;
}
