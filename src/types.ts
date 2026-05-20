/**
 * ANML 1.0 Document Type Definitions
 *
 * Full type definitions for the Agentic Notation Markup Language (ANML) 1.0
 * abstract data model, covering both XML and JSON serializations.
 */

// ─── Enums ───────────────────────────────────────────────────────────────────

/** Status of a workflow step */
export enum StepStatus {
  Completed = "completed",
  Current = "current",
  Pending = "pending",
  Skipped = "skipped",
}

/** Disclosure requirement level */
export enum DisclosureRequirement {
  ExplicitConsent = "explicit-consent",
  ImplicitConsent = "implicit-consent",
  Authentication = "authentication",
  None = "none",
}

/** HTTP methods supported by ANML actions */
export enum HttpMethod {
  GET = "GET",
  POST = "POST",
  PUT = "PUT",
  PATCH = "PATCH",
  DELETE = "DELETE",
}

/** Usage rights hierarchy: none < display < cache < store < train */
export enum UsageRight {
  None = "none",
  Display = "display",
  Cache = "cache",
  Store = "store",
  Train = "train",
}

/** Confidentiality levels for inform elements */
export enum Confidentiality {
  Public = "public",
  Internal = "internal",
  Confidential = "confidential",
  Restricted = "restricted",
}

/** Document role */
export enum DocumentRole {
  Service = "service",
  AgentResponse = "agent-response",
}

/** Parameter types for action params */
export enum ParamType {
  String = "string",
  Number = "number",
  Boolean = "boolean",
  File = "file",
}

/** Encoding types for action submission */
export enum EncodingType {
  UrlEncoded = "application/x-www-form-urlencoded",
  Multipart = "multipart/form-data",
  Json = "application/json",
}

// ─── Document Elements ───────────────────────────────────────────────────────

/** Meta element: name/value metadata pair */
export interface AnmlMeta {
  name: string;
  value: string;
}

/** Title element */
export interface AnmlTitle {
  content: string;
}

/** Head section: document metadata */
export interface AnmlHead {
  title?: string;
  meta?: AnmlMeta[];
}

/** Disclosure rule within constraints */
export interface AnmlDisclosure {
  field: string;
  requires: DisclosureRequirement;
}

/** Constraints section */
export interface AnmlConstraints {
  disclosure?: AnmlDisclosure[];
}

/** Context element: current position in flow */
export interface AnmlContext {
  step: string;
}

/** Step element within a flow */
export interface AnmlStep {
  id: string;
  label?: string;
  status?: StepStatus;
  required?: boolean;
  next?: string;
  condition?: string;
}

/** Flow element: workflow structure */
export interface AnmlFlow {
  step?: AnmlStep[];
}

/** State section: multi-step interaction context */
export interface AnmlState {
  context?: AnmlContext;
  flow?: AnmlFlow;
}

/** Parameter for an action */
export interface AnmlParam {
  name: string;
  type?: ParamType;
  required?: boolean;
  default?: string;
  min?: number;
  max?: number;
  pattern?: string;
  options?: AnmlParamOption[];
}

/** Option for a parameter */
export interface AnmlParamOption {
  value: string;
  label?: string;
}

/** Action element: executable operation */
export interface AnmlAction {
  id: string;
  method: HttpMethod;
  endpoint: string;
  encoding?: EncodingType;
  confirm?: boolean;
  auth?: string;
  idempotent?: boolean;
  param?: AnmlParam[];
}

/** Interact section: available actions */
export interface AnmlInteract {
  action?: AnmlAction[];
}

/** Inform element: service-to-agent information */
export interface AnmlInform {
  content: string;
  ttl?: number;
  confidentiality?: Confidentiality;
}

/** Ask element: information request */
export interface AnmlAsk {
  field: string;
  action?: string;
  required?: boolean;
  purpose?: string;
  type?: ParamType;
}

/** Answer element: response to an ask */
export interface AnmlAnswer {
  field: string;
  content: string;
}

/** Refuse element: explicit refusal of an ask */
export interface AnmlRefuse {
  field: string;
  reason?: string;
}

/** Knowledge section: bidirectional information exchange */
export interface AnmlKnowledge {
  inform?: AnmlInform[];
  ask?: AnmlAsk[];
  answer?: AnmlAnswer[];
  refuse?: AnmlRefuse[];
}

/** Model preference within persona */
export interface AnmlModel {
  capability?: string;
}

/** Language preference within persona */
export interface AnmlLanguage {
  policy?: string;
}

/** Tone guidance within persona */
export interface AnmlTone {
  value: string;
}

/** Voice guidance within persona */
export interface AnmlVoice {
  value?: string;
}

/** Persona section: behavioral and tonal guidance */
export interface AnmlPersona {
  model?: AnmlModel;
  language?: AnmlLanguage;
  tone?: AnmlTone;
  voice?: AnmlVoice;
  instructions?: string;
}

/** Navigation element for pagination */
export interface AnmlNav {
  next?: string;
  prev?: string;
  cursor?: string;
}

/** Section within body */
export interface AnmlSection {
  id?: string;
  label?: string;
  content?: string;
  section?: AnmlSection[];
}

/** Data item within body */
export interface AnmlItem {
  [key: string]: unknown;
}

/** Image media element */
export interface AnmlImage {
  src: string;
  alt?: string;
  description?: string;
}

/** Audio media element */
export interface AnmlAudio {
  src: string;
  description?: string;
  transcript?: string;
}

/** Video media element */
export interface AnmlVideo {
  src: string;
  description?: string;
  transcript?: string;
}

/** Body section: primary content */
export interface AnmlBody {
  content?: string;
  section?: AnmlSection[];
  nav?: AnmlNav;
  data?: AnmlItem[];
  img?: AnmlImage[];
  audio?: AnmlAudio[];
  video?: AnmlVideo[];
}

/** Rights declaration */
export interface AnmlRights {
  holder?: string;
  year?: string;
  usage?: UsageRight;
  content?: string;
}

/** Footer section */
export interface AnmlFooter {
  rights?: AnmlRights;
}

/** Status element */
export interface AnmlStatus {
  code?: number;
  message?: string;
}

/** Logo element within aesthetic */
export interface AnmlLogo {
  src: string;
  alt?: string;
}

/** Color element within aesthetic */
export interface AnmlColor {
  name: string;
  value: string;
}

/** Font element within aesthetic */
export interface AnmlFont {
  name: string;
  src?: string;
}

/** Aesthetic section: visual identity guidance */
export interface AnmlAesthetic {
  "display-name"?: string;
  logos?: AnmlLogo[];
  colors?: AnmlColor[];
  typography?: AnmlFont[];
}

/** Trust element */
export interface AnmlTrust {
  domain?: string;
  verified?: string;
}

/** Site element for multi-site documents */
export interface AnmlSite {
  domain: string;
  "trust-verified"?: string;
  head?: AnmlHead;
  constraints?: AnmlConstraints;
  state?: AnmlState;
  interact?: AnmlInteract;
  knowledge?: AnmlKnowledge;
  persona?: AnmlPersona;
  aesthetic?: AnmlAesthetic;
  body?: AnmlBody;
  footer?: AnmlFooter;
  status?: AnmlStatus;
}

/** Root ANML document */
export interface AnmlDocument {
  /** ANML version (e.g., "1.0") */
  anml: string;
  /** Document language (BCP 47) */
  lang?: string;
  /** Time-to-live in seconds */
  ttl?: number;
  /** Document role */
  role?: DocumentRole;
  /** Supported versions */
  "supported-versions"?: string;

  // Single-site content model
  head?: AnmlHead;
  constraints?: AnmlConstraints;
  state?: AnmlState;
  interact?: AnmlInteract;
  knowledge?: AnmlKnowledge;
  persona?: AnmlPersona;
  aesthetic?: AnmlAesthetic;
  body?: AnmlBody;
  footer?: AnmlFooter;
  status?: AnmlStatus;
  trust?: AnmlTrust;

  // Multi-site content model
  site?: AnmlSite[];
}
