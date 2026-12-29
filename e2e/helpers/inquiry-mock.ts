import type { Page, Route } from "@playwright/test";
import type {
  InquiryLocaleApi,
  InquiryTopicApi,
  PublicInquiryApiDto,
} from "../../src/lib/api/inquiries";

export type InquiryMockOutcome =
  | { kind: "success" }
  | {
      kind: "validationError";
      fields: Record<string, string[]>;
      message?: string;
    }
  | { kind: "payloadTooLarge" }
  | { kind: "rateLimited" }
  | { kind: "referenceExhausted" }
  | { kind: "networkError" };

export interface RecordedInquiryRequest {
  method: string;
  body: Record<string, unknown>;
}

function corsHeaders(route: Route): Record<string, string> {
  const origin = route.request().headers()["origin"] ?? "http://127.0.0.1:3100";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Headers": "Content-Type, Accept",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

function fulfillJson(route: Route, status: number, body: unknown) {
  return route.fulfill({
    status,
    contentType: "application/json",
    headers: corsHeaders(route),
    body: JSON.stringify(body),
  });
}

function parseJsonBody(route: Route): Record<string, unknown> {
  const raw = route.request().postData();
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export async function installInquiryApiMock(page: Page) {
  let sequence = 0;
  let nextOutcome: InquiryMockOutcome = { kind: "success" };
  let pendingGate: {
    promise: Promise<void>;
    release: () => void;
  } | null = null;
  const recordedRequests: RecordedInquiryRequest[] = [];

  await page.route("**/api/v1/inquiries", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") {
      await route.fulfill({
        status: 204,
        headers: corsHeaders(route),
      });
      return;
    }

    const body = parseJsonBody(route);
    recordedRequests.push({ method: request.method(), body });

    if (pendingGate) {
      const gate = pendingGate;
      pendingGate = null;
      await gate.promise;
    }

    const outcome = nextOutcome;
    nextOutcome = { kind: "success" };

    if (outcome.kind === "networkError") {
      await route.abort("failed");
      return;
    }

    if (outcome.kind === "validationError") {
      await fulfillJson(route, 400, {
        status: "fail",
        data: {
          code: "VALIDATION_ERROR",
          message: outcome.message ?? "Invalid inquiry payload",
          fields: outcome.fields,
        },
      });
      return;
    }

    if (outcome.kind === "payloadTooLarge") {
      await fulfillJson(route, 413, {
        status: "fail",
        data: {
          code: "PAYLOAD_TOO_LARGE",
          message: "Request entity too large",
        },
      });
      return;
    }

    if (outcome.kind === "rateLimited") {
      await fulfillJson(route, 429, {
        status: "fail",
        data: {
          code: "RATE_LIMIT_EXCEEDED",
          message: "Too many inquiry requests. Please try again later.",
        },
      });
      return;
    }

    if (outcome.kind === "referenceExhausted") {
      await fulfillJson(route, 503, {
        status: "error",
        code: "INQUIRY_REFERENCE_EXHAUSTED",
        message: "Unable to generate a unique inquiry reference",
      });
      return;
    }

    sequence += 1;
    const topic: InquiryTopicApi =
      body.topic === "corporate" ? "corporate" : "general";
    const locale: InquiryLocaleApi =
      body.locale === "en" || body.locale === "fr" ? body.locale : "ar";

    const inquiry: PublicInquiryApiDto = {
      id: `b1f0c5b4-0000-4000-8000-${String(sequence).padStart(12, "0")}`,
      reference: `INQ-20261229-${String(sequence).padStart(4, "0")}`,
      topic,
      status: "new",
      locale,
      createdAt: "2026-12-29T16:00:00.000Z",
    };

    await fulfillJson(route, 201, {
      status: "success",
      data: { inquiry },
    });
  });

  return {
    getRecordedRequests: () => [...recordedRequests],
    clearRecordedRequests: () => {
      recordedRequests.length = 0;
    },
    setNextOutcome: (outcome: InquiryMockOutcome) => {
      nextOutcome = outcome;
    },
    holdNextRequest: () => {
      let release!: () => void;
      const promise = new Promise<void>((resolve) => {
        release = resolve;
      });
      pendingGate = { promise, release };
      return () => release();
    },
  };
}
