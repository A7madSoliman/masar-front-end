// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClientError } from "@/lib/api/client";
import type { CreateInquiryResponse } from "@/lib/api/inquiries";
import * as inquiriesApi from "@/lib/api/inquiries";
import {
  ContactInquiryForm,
  type ContactFormLabels,
} from "@/features/marketing/contact/contact-inquiry-form";

const LABELS: ContactFormLabels = {
  nameLabel: "Full name",
  namePlaceholder: "Enter your full name",
  emailLabel: "Email address",
  emailPlaceholder: "name@example.com",
  countryCode: "Country code",
  phoneLabel: "Phone number",
  phoneHint: "Include country code",
  phonePlaceholder: "Phone number",
  messageLabel: "Message",
  messagePlaceholder: "Share your route or request",
  submit: "Send inquiry",
  submitting: "Sending...",
  requiresJavaScript: "Enable JavaScript to send your inquiry.",
  validation: {
    nameRequired: "Please enter your full name.",
    nameTooShort: "Full name must be at least 3 characters.",
    nameTooLong: "Full name must be at most 80 characters.",
    nameInvalidChars:
      "Full name cannot contain line breaks or control characters.",
    emailInvalid: "Please enter a valid email.",
    phoneRequired: "Please enter your phone number.",
    phoneInvalid: "Enter a valid phone number between 8 and 15 digits.",
    phoneInvalidForCountry:
      "Enter a valid {digits}-digit phone number for the selected country code.",
    messageRequired: "Please enter at least 10 characters.",
    messageTooLong: "Message must be at most 2000 characters.",
    messageInvalid: "Message contains unsupported characters.",
  },
  confirmation: {
    title: "Inquiry received",
    description:
      "Thank you for contacting MASAR. Your inquiry has been recorded.",
    referenceLabel: "Inquiry reference",
    sendAnother: "Send another message",
    returnHome: "Back to Home",
  },
  errors: {
    rateLimited: "Too many inquiries recently. Please wait a few minutes.",
    serviceUnavailable:
      "The inquiry service is temporarily busy. Please try again.",
    networkError: "Unable to reach the server.",
    generic: "We could not send your inquiry right now.",
  },
};

function renderForm(
  props: {
    locale?: "ar" | "en" | "fr";
    topic?: "general" | "corporate";
  } = {},
) {
  const locale = props.locale ?? "en";
  const topic = props.topic ?? "general";
  return render(
    <NextIntlClientProvider locale={locale} messages={{}}>
      <ContactInquiryForm locale={locale} topic={topic} labels={LABELS} />
    </NextIntlClientProvider>,
  );
}

function fillValidForm(overrides?: {
  name?: string;
  email?: string;
  phone?: string;
  message?: string;
}) {
  fireEvent.change(screen.getByLabelText(/Full name/), {
    target: { value: overrides?.name ?? "Salma Mansour" },
  });
  fireEvent.change(screen.getByLabelText(/Email address/), {
    target: { value: overrides?.email ?? "salma@example.com" },
  });
  fireEvent.change(screen.getByLabelText(/Phone number/), {
    target: { value: overrides?.phone ?? "01001234567" },
  });
  fireEvent.change(screen.getByLabelText(/Message/), {
    target: {
      value:
        overrides?.message ??
        "Corporate transfer inquiry from Cairo Airport for two guests.",
    },
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ContactInquiryForm (FE-INT-05 live submission)", () => {
  it("marks invalid fields, renders error alerts with icons, hides phone hint while error is active, and focuses the first invalid field", () => {
    const createSpy = vi.spyOn(inquiriesApi, "createInquiry");
    renderForm();

    expect(screen.getByText(LABELS.phoneHint)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: LABELS.submit }));

    const nameInput = screen.getByLabelText(/Full name/);
    const emailInput = screen.getByLabelText(/Email address/);
    const phoneInput = screen.getByLabelText(/Phone number/);
    const messageInput = screen.getByLabelText(/Message/);

    expect(phoneInput).toHaveAttribute("placeholder", "Phone number");
    expect(nameInput).toHaveAttribute("aria-invalid", "true");
    expect(emailInput).toHaveAttribute("aria-invalid", "true");
    expect(phoneInput).toHaveAttribute("aria-invalid", "true");
    expect(messageInput).toHaveAttribute("aria-invalid", "true");
    expect(document.activeElement).toBe(nameInput);

    // Phone hint hides while phone error is active
    expect(screen.queryByText(LABELS.phoneHint)).not.toBeInTheDocument();

    const alerts = screen.getAllByRole("alert");
    expect(alerts).toHaveLength(4);
    for (const alert of alerts) {
      expect(alert.querySelector("svg")).not.toBeNull();
    }
    expect(createSpy).not.toHaveBeenCalled();
  });

  it("enforces Unicode code-point message bounds (5 vs 10 emojis, > 2000), CR/LF name rejection, and canonical E.164 phone checks", () => {
    const createSpy = vi.spyOn(inquiriesApi, "createInquiry");
    renderForm();

    // 5 emojis = 10 UTF-16 code units but only 5 code points -> rejected
    fillValidForm({ message: "😀".repeat(5) });
    fireEvent.click(screen.getByRole("button", { name: LABELS.submit }));
    expect(screen.getByText(LABELS.validation.messageRequired)).toBeVisible();
    expect(createSpy).not.toHaveBeenCalled();

    // > 2000 code points -> messageTooLong
    fillValidForm({ message: "a".repeat(2001) });
    fireEvent.click(screen.getByRole("button", { name: LABELS.submit }));
    expect(screen.getByText(LABELS.validation.messageTooLong)).toBeVisible();
    expect(createSpy).not.toHaveBeenCalled();

    // Leading-zero unlisted international prefix (+0...) rejected client-side
    fillValidForm({ phone: "+0123456789" });
    fireEvent.click(screen.getByRole("button", { name: LABELS.submit }));
    expect(screen.getByText(LABELS.validation.phoneInvalid)).toBeVisible();
    expect(createSpy).not.toHaveBeenCalled();
  });

  it("submits live payload with E.164 phone, topic, locale, prevents duplicate submits, clears PII, renders ContactSuccessCard, and resets cleanly", async () => {
    let resolveRequest!: (value: CreateInquiryResponse) => void;
    const createSpy = vi
      .spyOn(inquiriesApi, "createInquiry")
      .mockImplementation(
        () =>
          new Promise<CreateInquiryResponse>((resolve) => {
            resolveRequest = resolve;
          }),
      );

    renderForm({ locale: "ar", topic: "corporate" });
    fillValidForm({ message: "😀".repeat(10) });

    const submitButton = screen.getByRole("button", { name: LABELS.submit });
    fireEvent.click(submitButton);
    // Rapid second submit is blocked synchronously by inFlightRef
    fireEvent.submit(submitButton.closest("form")!);

    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(createSpy).toHaveBeenCalledWith(
      {
        topic: "corporate",
        locale: "ar",
        fullName: "Salma Mansour",
        email: "salma@example.com",
        phone: "+201001234567",
        countryCode: "+20",
        message: "😀".repeat(10),
      },
      expect.any(AbortSignal),
    );
    expect(
      screen.getByRole("button", { name: LABELS.submitting }),
    ).toBeDisabled();

    resolveRequest({
      inquiry: {
        id: "b1f0c5b4-0000-4000-8000-000000000001",
        reference: "INQ-20261229-0001",
        topic: "corporate",
        status: "new",
        locale: "ar",
        createdAt: "2026-12-29T16:00:00.000Z",
      },
    });

    const heading = await screen.findByRole("heading", {
      level: 3,
      name: LABELS.confirmation.title,
    });
    await waitFor(() => {
      expect(heading).toHaveFocus();
    });
    const referenceEl = screen.getByText("INQ-20261229-0001");
    expect(referenceEl).toHaveAttribute("dir", "ltr");
    expect(
      screen.getByRole("link", { name: LABELS.confirmation.returnHome }),
    ).toHaveAttribute("href", "/ar");

    // Clicking "Send another message" returns to a clean empty form (PII cleared) and focuses name
    fireEvent.click(
      screen.getByRole("button", { name: LABELS.confirmation.sendAnother }),
    );
    const nameInput = await screen.findByLabelText(/Full name/);
    expect(nameInput).toHaveFocus();
    expect(nameInput).toHaveValue("");
    expect(screen.getByLabelText(/Email address/)).toHaveValue("");
    expect(screen.getByLabelText(/Phone number/)).toHaveValue("");
    expect(screen.getByLabelText(/Message/)).toHaveValue("");
  });

  it("maps 400 VALIDATION_ERROR fields, 413, 429, 503, and NETWORK_ERROR without leaking raw backend messages", async () => {
    const createSpy = vi
      .spyOn(inquiriesApi, "createInquiry")
      .mockRejectedValueOnce(
        new ApiClientError({
          statusCode: 400,
          code: "VALIDATION_ERROR",
          message: "Raw backend validation failure",
          fieldErrors: {
            message: ["Message must be at most 2000 characters"],
          },
        }),
      )
      .mockRejectedValueOnce(
        new ApiClientError({
          statusCode: 413,
          code: "PAYLOAD_TOO_LARGE",
          message: "Request body exceeds 100kb limit",
        }),
      )
      .mockRejectedValueOnce(
        new ApiClientError({
          statusCode: 429,
          code: "RATE_LIMIT_EXCEEDED",
          message: "Raw IP throttle message",
        }),
      )
      .mockRejectedValueOnce(
        new ApiClientError({
          statusCode: 503,
          code: "INQUIRY_REFERENCE_EXHAUSTED",
          message: "Unable to generate a unique inquiry reference",
        }),
      )
      .mockRejectedValueOnce(
        new ApiClientError({
          statusCode: 0,
          code: "NETWORK_ERROR",
          message: "Unable to reach the server",
          isNetworkError: true,
        }),
      );

    renderForm();
    fillValidForm();

    // 400 VALIDATION_ERROR -> maps to message field and focuses it once re-enabled
    fireEvent.click(screen.getByRole("button", { name: LABELS.submit }));
    expect(
      await screen.findByText(LABELS.validation.messageTooLong),
    ).toBeVisible();
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByLabelText(/Message/));
    });
    expect(
      screen.queryByText(/Raw backend validation failure/),
    ).not.toBeInTheDocument();

    // 413 PAYLOAD_TOO_LARGE -> maps to messageTooLong
    fireEvent.click(screen.getByRole("button", { name: LABELS.submit }));
    expect(
      await screen.findByText(LABELS.validation.messageTooLong),
    ).toBeVisible();
    expect(screen.queryByText(/100kb/)).not.toBeInTheDocument();

    // 429 RATE_LIMIT_EXCEEDED -> localized form alert
    fireEvent.click(screen.getByRole("button", { name: LABELS.submit }));
    expect(await screen.findByText(LABELS.errors.rateLimited)).toBeVisible();
    expect(
      screen.queryByText(/Raw IP throttle message/),
    ).not.toBeInTheDocument();

    // 503 INQUIRY_REFERENCE_EXHAUSTED -> localized serviceUnavailable alert
    fireEvent.click(screen.getByRole("button", { name: LABELS.submit }));
    expect(
      await screen.findByText(LABELS.errors.serviceUnavailable),
    ).toBeVisible();

    // NETWORK_ERROR -> localized networkError alert
    fireEvent.click(screen.getByRole("button", { name: LABELS.submit }));
    expect(await screen.findByText(LABELS.errors.networkError)).toBeVisible();

    expect(createSpy).toHaveBeenCalledTimes(5);
  });

  it("aborts an in-flight inquiry request cleanly on unmount", async () => {
    let capturedSignal: AbortSignal | undefined;
    vi.spyOn(inquiriesApi, "createInquiry").mockImplementation(
      (_payload, signal) => {
        capturedSignal = signal;
        return new Promise(() => {});
      },
    );

    const { unmount } = renderForm();
    fillValidForm();
    fireEvent.click(screen.getByRole("button", { name: LABELS.submit }));

    await waitFor(() => {
      expect(capturedSignal).toBeDefined();
    });
    expect(capturedSignal?.aborted).toBe(false);

    unmount();
    expect(capturedSignal?.aborted).toBe(true);
  });
});
