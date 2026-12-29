import { apiRequest } from "./client";

export type InquiryTopicApi = "general" | "corporate";

export type InquiryStatusApi = "new" | "reviewed" | "archived";

export type InquiryLocaleApi = "ar" | "en" | "fr";

export const INQUIRY_COUNTRY_CODE_REGEX = /^\+[1-9]\d{0,3}$/;

export interface CreateInquiryPayload {
  topic: InquiryTopicApi;
  fullName: string;
  email: string;
  phone: string;
  countryCode?: string;
  message: string;
  locale: InquiryLocaleApi;
}

export interface PublicInquiryApiDto {
  id: string;
  reference: string;
  topic: InquiryTopicApi;
  status: InquiryStatusApi;
  locale: InquiryLocaleApi;
  createdAt: string;
}

export interface CreateInquiryResponse {
  inquiry: PublicInquiryApiDto;
}

/**
 * Submits a public or authenticated contact inquiry to `POST /api/v1/inquiries`.
 * Uses `credentials: "include"` via `apiRequest` so signed-in sessions link
 * `userId` server-side while guests degrade gracefully to anonymous submission.
 */
export function createInquiry(
  payload: CreateInquiryPayload,
  signal?: AbortSignal,
): Promise<CreateInquiryResponse> {
  const normalizedCountryCode = payload.countryCode?.trim();
  const hasValidCountryCode =
    typeof normalizedCountryCode === "string" &&
    INQUIRY_COUNTRY_CODE_REGEX.test(normalizedCountryCode);

  const body: CreateInquiryPayload = {
    topic: payload.topic,
    fullName: payload.fullName.trim(),
    email: payload.email.trim().toLowerCase(),
    phone: payload.phone.trim(),
    ...(hasValidCountryCode ? { countryCode: normalizedCountryCode } : {}),
    message: payload.message.replace(/\r\n?/g, "\n").trim(),
    locale: payload.locale,
  };

  return apiRequest<CreateInquiryResponse>("/api/v1/inquiries", {
    method: "POST",
    body,
    signal,
  });
}
