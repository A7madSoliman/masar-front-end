export const DEFAULT_API_BASE_URL = "http://localhost:4000";

export interface JSendSuccess<T> {
  status: "success";
  data: T;
}

export interface JSendFailData {
  message: string;
  code: string;
  fields?: Record<string, string[] | undefined>;
}

export interface JSendFail<T extends JSendFailData = JSendFailData> {
  status: "fail";
  data: T;
}

export interface JSendError {
  status: "error";
  message: string;
  code?: string;
  stack?: string;
}

export type JSendResponse<T> = JSendSuccess<T> | JSendFail | JSendError;

export interface ApiClientErrorOptions {
  statusCode: number;
  code: string;
  message: string;
  fieldErrors?: Record<string, string[] | undefined>;
  isNetworkError?: boolean;
}

export class ApiClientError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly fieldErrors?: Record<string, string[] | undefined>;
  public readonly isNetworkError: boolean;

  constructor(options: ApiClientErrorOptions) {
    super(options.message);
    this.name = "ApiClientError";
    this.statusCode = options.statusCode;
    this.code = options.code;
    this.fieldErrors = options.fieldErrors;
    this.isNetworkError = options.isNetworkError ?? false;
  }
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  headers?: HeadersInit;
  signal?: AbortSignal;
  keepalive?: boolean;
}

export interface BackendHealthStatus {
  status: "ok";
  database: "connected";
  uptimeSeconds: number;
  timestamp: string;
}

export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  if (process.env.NODE_ENV === "production") {
    return "";
  }
  return DEFAULT_API_BASE_URL;
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === "AbortError") ||
    (error instanceof Error && error.name === "AbortError")
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isJSendFail(value: unknown): value is JSendFail {
  if (!isRecord(value) || value.status !== "fail" || !isRecord(value.data)) {
    return false;
  }
  return (
    typeof value.data.code === "string" &&
    typeof value.data.message === "string"
  );
}

function isJSendError(value: unknown): value is JSendError {
  return (
    isRecord(value) &&
    value.status === "error" &&
    typeof value.message === "string"
  );
}

function isJSendSuccess<T>(value: unknown): value is JSendSuccess<T> {
  return isRecord(value) && value.status === "success" && "data" in value;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${getApiBaseUrl()}${normalizedPath}`;
  const hasBody = options.body !== undefined;

  const headers = new Headers(options.headers);
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }
  if (hasBody && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? "GET",
      credentials: "include",
      headers,
      body: hasBody ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
      keepalive: options.keepalive,
    });
  } catch (error) {
    if (isAbortError(error)) {
      throw error;
    }
    throw new ApiClientError({
      statusCode: 0,
      code: "NETWORK_ERROR",
      message: "Unable to reach the server",
      isNetworkError: true,
    });
  }

  let payload: unknown = null;
  const text = await response.text();
  if (text.length > 0) {
    try {
      payload = JSON.parse(text) as unknown;
    } catch {
      throw new ApiClientError({
        statusCode: response.status,
        code: "INVALID_RESPONSE",
        message: "Received an invalid response from the server",
      });
    }
  }

  if (isJSendFail(payload)) {
    throw new ApiClientError({
      statusCode: response.status,
      code: payload.data.code,
      message: payload.data.message,
      fieldErrors: payload.data.fields,
    });
  }

  if (isJSendError(payload)) {
    throw new ApiClientError({
      statusCode: response.status,
      code: payload.code ?? "INTERNAL_ERROR",
      message: payload.message,
    });
  }

  if (response.ok && isJSendSuccess<T>(payload)) {
    return payload.data;
  }

  throw new ApiClientError({
    statusCode: response.status,
    code: response.ok ? "INVALID_RESPONSE" : "REQUEST_FAILED",
    message: response.ok
      ? "Received an unexpected response from the server"
      : `Request failed with status ${response.status}`,
  });
}

export function checkBackendHealth(
  signal?: AbortSignal,
): Promise<BackendHealthStatus> {
  return apiRequest<BackendHealthStatus>("/health", {
    method: "GET",
    signal,
  });
}
