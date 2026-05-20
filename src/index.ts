/**
 * @anml-foundation/client
 *
 * ANML 1.0 client library for Node.js / TypeScript.
 * Machine-first markup language for agent-to-agent communication.
 *
 * @packageDocumentation
 */

// ─── Client ──────────────────────────────────────────────────────────────────
export { AnmlClient, AnmlClientBuilder } from "./client.js";

// ─── Types ───────────────────────────────────────────────────────────────────
export type {
  AnmlDocument,
  AnmlHead,
  AnmlMeta,
  AnmlTitle,
  AnmlConstraints,
  AnmlDisclosure,
  AnmlState,
  AnmlContext,
  AnmlFlow,
  AnmlStep,
  AnmlInteract,
  AnmlAction,
  AnmlParam,
  AnmlParamOption,
  AnmlKnowledge,
  AnmlInform,
  AnmlAsk,
  AnmlAnswer,
  AnmlRefuse,
  AnmlPersona,
  AnmlModel,
  AnmlLanguage,
  AnmlTone,
  AnmlVoice,
  AnmlBody,
  AnmlNav,
  AnmlSection,
  AnmlItem,
  AnmlImage,
  AnmlAudio,
  AnmlVideo,
  AnmlFooter,
  AnmlRights,
  AnmlStatus,
  AnmlAesthetic,
  AnmlLogo,
  AnmlColor,
  AnmlFont,
  AnmlTrust,
  AnmlSite,
} from "./types.js";

export {
  StepStatus,
  DisclosureRequirement,
  HttpMethod,
  UsageRight,
  Confidentiality,
  DocumentRole,
  ParamType,
  EncodingType,
} from "./types.js";

// ─── Configuration ───────────────────────────────────────────────────────────
export type { TrustPolicy, TimeoutConfig, RetryPolicy, ResourceLimits, ClientConfig } from "./config.js";
export {
  ClientConfigBuilder,
  AllowListTrustPolicy,
  DenyAllTrustPolicy,
  AllowAllTrustPolicy,
  DEFAULT_TIMEOUTS,
  DEFAULT_RETRY_POLICY,
  DEFAULT_RESOURCE_LIMITS,
  DEFAULT_CLIENT_CONFIG,
} from "./config.js";

// ─── Parser ──────────────────────────────────────────────────────────────────
export { parseAnml, parseAnmlXml, parseAnmlJson } from "./parser.js";

// ─── Discovery ───────────────────────────────────────────────────────────────
export {
  discoverWellKnown,
  discoverLinkHeader,
  discoverHtmlLink,
} from "./discovery.js";

// ─── Disclosure ──────────────────────────────────────────────────────────────
export type { ConsentGrant, DisclosureResult } from "./disclosure.js";
export {
  ConsentStore,
  evaluateDisclosure,
  evaluateAllAsks,
  assertDisclosure,
  getPendingConsents,
} from "./disclosure.js";

// ─── Action ──────────────────────────────────────────────────────────────────
export type { ValidationResult } from "./action.js";
export { executeAction, buildActionRequest, validateParams } from "./action.js";

// ─── Flow ────────────────────────────────────────────────────────────────────
export {
  FlowNavigator,
  getCurrentStep,
  getNextStep,
  isFlowComplete,
} from "./flow.js";

// ─── Knowledge ───────────────────────────────────────────────────────────────
export {
  extractInforms,
  extractAsks,
  extractRequiredAsks,
  extractOptionalAsks,
  buildAnswer,
  buildRefuse,
  buildAnswers,
  getAskAction,
  filterInformsByConfidentiality,
  filterValidInforms,
} from "./knowledge.js";

// ─── Integrity ───────────────────────────────────────────────────────────────
export type { SriAlgorithm } from "./integrity.js";
export { verifySri, computeSri, verifySriMultiple } from "./integrity.js";

// ─── Pagination ──────────────────────────────────────────────────────────────
export { paginateAnml, collectPages } from "./pagination.js";

// ─── Middleware ──────────────────────────────────────────────────────────────
export type { HttpMiddleware, MiddlewareContext, MiddlewareResult } from "./middleware.js";
export { MiddlewareChain } from "./middleware.js";

// ─── Errors ──────────────────────────────────────────────────────────────────
export {
  AnmlClientError,
  TransportInsecureError,
  ParseError,
  DiscoveryError,
  TrustDeniedError,
  DisclosureViolationError,
  ActionExecutionError,
  TimeoutError,
  CircuitBreakerOpenError,
  UnsupportedExtensionError,
  UnsupportedProfileError,
  SriVerificationError,
} from "./errors.js";
