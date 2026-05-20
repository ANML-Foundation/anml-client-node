/**
 * ANML Action Execution
 *
 * Handles executing actions defined in ANML documents, including
 * parameter binding with urlencoded, multipart, and JSON encoding.
 */

import type { AnmlAction, AnmlDocument, AnmlParam, EncodingType } from "./types.js";
import { HttpMethod } from "./types.js";
import { ActionExecutionError } from "./errors.js";
import type { ClientConfig } from "./config.js";

// ─── Types ───────────────────────────────────────────────────────────────────

/** Validation result for action parameters */
export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

// ─── Public API ──────────────────────────────────────────────────────────────

/**
 * Execute an action from an ANML document.
 *
 * @param config - Client configuration
 * @param document - The ANML document containing the action
 * @param actionId - The ID of the action to execute
 * @param params - Parameters to bind to the action
 * @param fetchFn - Optional custom fetch function
 * @returns The HTTP response
 */
export async function executeAction(
  config: ClientConfig,
  document: AnmlDocument,
  actionId: string,
  params?: Record<string, unknown>,
  fetchFn: typeof fetch = fetch,
): Promise<Response> {
  const action = findAction(document, actionId);
  if (!action) {
    throw new ActionExecutionError(
      actionId,
      `Action "${actionId}" not found in document`,
    );
  }

  // Validate parameters
  const validation = validateParams(action, params ?? {});
  if (!validation.valid) {
    throw new ActionExecutionError(
      actionId,
      `Parameter validation failed: ${validation.errors.join(", ")}`,
    );
  }

  // Build the request
  const request = buildActionRequest(action, params ?? {}, config);

  try {
    const response = await fetchFn(request.url, {
      method: request.method,
      headers: request.headers,
      body: request.body,
      signal: AbortSignal.timeout(config.timeouts.requestMs),
    });

    return response;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new ActionExecutionError(actionId, message);
  }
}

/**
 * Build an HTTP request for an action without executing it.
 *
 * @param action - The action definition
 * @param params - Parameters to bind
 * @param config - Optional client configuration for base URL resolution
 * @returns Request details (url, method, headers, body)
 */
export function buildActionRequest(
  action: AnmlAction,
  params: Record<string, unknown>,
  config?: ClientConfig,
): { url: string; method: string; headers: Record<string, string>; body?: string | FormData } {
  const method = action.method;
  const encoding = action.encoding ?? inferEncoding(action);
  const baseUrl = config?.baseUrl ?? "";

  let url = resolveEndpoint(action.endpoint, baseUrl);
  const headers: Record<string, string> = {};
  let body: string | FormData | undefined;

  if (method === HttpMethod.GET || method === HttpMethod.DELETE) {
    // Append params as query string
    const searchParams = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value != null) {
        searchParams.set(key, String(value));
      }
    }
    const qs = searchParams.toString();
    if (qs) {
      url += (url.includes("?") ? "&" : "?") + qs;
    }
  } else {
    // POST, PUT, PATCH — encode body
    switch (encoding) {
      case "application/json": {
        headers["Content-Type"] = "application/json";
        body = JSON.stringify(params);
        break;
      }
      case "multipart/form-data": {
        const formData = new FormData();
        for (const [key, value] of Object.entries(params)) {
          if (value != null) {
            formData.append(key, String(value));
          }
        }
        body = formData;
        break;
      }
      case "application/x-www-form-urlencoded":
      default: {
        headers["Content-Type"] = "application/x-www-form-urlencoded";
        const searchParams = new URLSearchParams();
        for (const [key, value] of Object.entries(params)) {
          if (value != null) {
            searchParams.set(key, String(value));
          }
        }
        body = searchParams.toString();
        break;
      }
    }
  }

  // Add default headers from config
  if (config?.defaultHeaders) {
    for (const [key, value] of Object.entries(config.defaultHeaders)) {
      if (!headers[key]) {
        headers[key] = value;
      }
    }
  }

  if (config?.userAgent) {
    headers["User-Agent"] = config.userAgent;
  }

  return { url, method, headers, body };
}

/**
 * Validate parameters against an action's parameter definitions.
 *
 * @param action - The action with parameter definitions
 * @param params - The parameters to validate
 * @returns Validation result with any errors
 */
export function validateParams(
  action: AnmlAction,
  params: Record<string, unknown>,
): ValidationResult {
  const errors: string[] = [];
  const actionParams = action.param ?? [];

  // Check required parameters
  for (const paramDef of actionParams) {
    if (paramDef.required && !(paramDef.name in params)) {
      if (paramDef.default === undefined) {
        errors.push(`Required parameter "${paramDef.name}" is missing`);
      }
    }
  }

  // Validate provided parameters
  for (const [name, value] of Object.entries(params)) {
    const paramDef = actionParams.find((p) => p.name === name);
    if (!paramDef) continue; // Unknown params are allowed (extensibility)

    if (value == null) continue;

    // Type validation
    const typeErrors = validateParamType(paramDef, value);
    errors.push(...typeErrors);

    // Range validation
    if (paramDef.min != null || paramDef.max != null) {
      const numValue = Number(value);
      if (!isNaN(numValue)) {
        if (paramDef.min != null && numValue < paramDef.min) {
          errors.push(
            `Parameter "${name}" value ${numValue} is below minimum ${paramDef.min}`,
          );
        }
        if (paramDef.max != null && numValue > paramDef.max) {
          errors.push(
            `Parameter "${name}" value ${numValue} exceeds maximum ${paramDef.max}`,
          );
        }
      }
    }

    // Pattern validation
    if (paramDef.pattern && typeof value === "string") {
      const regex = new RegExp(paramDef.pattern);
      if (!regex.test(value)) {
        errors.push(
          `Parameter "${name}" does not match pattern "${paramDef.pattern}"`,
        );
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function findAction(
  document: AnmlDocument,
  actionId: string,
): AnmlAction | undefined {
  return document.interact?.action?.find((a) => a.id === actionId);
}

function resolveEndpoint(endpoint: string, baseUrl: string): string {
  if (endpoint.startsWith("http://") || endpoint.startsWith("https://")) {
    return endpoint;
  }
  if (baseUrl) {
    return new URL(endpoint, baseUrl).toString();
  }
  return endpoint;
}

function inferEncoding(action: AnmlAction): EncodingType {
  // If any param is a file type, use multipart
  if (action.param?.some((p) => p.type === "file")) {
    return "multipart/form-data" as EncodingType;
  }
  // Default to JSON for POST/PUT/PATCH
  return "application/json" as EncodingType;
}

function validateParamType(paramDef: AnmlParam, value: unknown): string[] {
  const errors: string[] = [];

  switch (paramDef.type) {
    case "number": {
      if (typeof value !== "number" && isNaN(Number(value))) {
        errors.push(
          `Parameter "${paramDef.name}" must be a number, got "${value}"`,
        );
      }
      break;
    }
    case "boolean": {
      if (
        typeof value !== "boolean" &&
        value !== "true" &&
        value !== "false"
      ) {
        errors.push(
          `Parameter "${paramDef.name}" must be a boolean, got "${value}"`,
        );
      }
      break;
    }
    // string and file types accept any value
  }

  return errors;
}
