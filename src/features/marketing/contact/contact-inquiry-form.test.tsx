// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";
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
  previewTitle: "Pre-launch preview mode",
  previewNotice:
    "Your inquiry has been validated locally. Direct submission will launch soon.",
  popupReturnHome: "Back to Home",
  requiresJavaScript: "Enable JavaScript to preview.",
  popupClose: "Close dialog",
  validation: {
    nameRequired: "Please enter your full name.",
    nameTooShort: "Full name must be at least 3 characters.",
    nameTooLong: "Full name must be at most 80 characters.",
    emailInvalid: "Please enter a valid email.",
    phoneRequired: "Please enter your phone number.",
    phoneInvalid: "Enter a valid phone number between 8 and 15 digits.",
    phoneInvalidForCountry:
      "Enter a valid {digits}-digit phone number for the selected country code.",
    messageRequired: "Please enter at least 10 characters.",
  },
};

function renderForm() {
  return render(
    <NextIntlClientProvider locale="en" messages={{}}>
      <ContactInquiryForm labels={LABELS} />
    </NextIntlClientProvider>,
  );
}

describe("ContactInquiryForm", () => {
  it("marks invalid fields, renders error alerts with icons, hides phone hint while error is active, and focuses the first invalid field", () => {
    renderForm();

    expect(screen.getByText(LABELS.phoneHint)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Send inquiry" }));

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
    expect(document.querySelector("dialog")).not.toHaveAttribute("open");
  });

  it.each(["abcde", "----.", "12 34", "12345", "123456"])(
    "rejects invalid Egypt phone input %s",
    (value) => {
      renderForm();
      const phone = screen.getByLabelText(/Phone number/);
      fireEvent.change(phone, { target: { value } });
      fireEvent.click(screen.getByRole("button", { name: "Send inquiry" }));
      expect(phone).toHaveAttribute("aria-invalid", "true");
      expect(screen.queryByText(LABELS.phoneHint)).not.toBeInTheDocument();
      const expected = /^\d[\d\s]*$/.test(value)
        ? LABELS.validation.phoneInvalidForCountry.replace("{digits}", "10")
        : LABELS.validation.phoneInvalid;
      expect(phone).toHaveAccessibleDescription(expected);
    },
  );

  it("validates 3-80 full name bounds and accepts leading-0 Egypt numbers", () => {
    renderForm();

    fireEvent.change(screen.getByLabelText(/Full name/), {
      target: { value: "Ab" },
    });
    fireEvent.change(screen.getByLabelText(/Email address/), {
      target: { value: "salma@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/Phone number/), {
      target: { value: "01001234567" },
    });
    fireEvent.change(screen.getByLabelText(/Message/), {
      target: { value: "Corporate transfer inquiry from Cairo Airport." },
    });

    fireEvent.click(screen.getByRole("button", { name: "Send inquiry" }));
    expect(screen.getByText(LABELS.validation.nameTooShort)).toBeVisible();
    expect(screen.getByLabelText(/Phone number/)).not.toHaveAttribute(
      "aria-invalid",
    );
  });

  it("opens and closes the honest pre-launch preview dialog when all inputs are valid", () => {
    renderForm();

    fireEvent.change(screen.getByLabelText(/Full name/), {
      target: { value: "Salma Mansour" },
    });
    fireEvent.change(screen.getByLabelText(/Email address/), {
      target: { value: "salma@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/Phone number/), {
      target: { value: "1001234567" },
    });
    fireEvent.change(screen.getByLabelText(/Message/), {
      target: { value: "Corporate transfer inquiry from Cairo Airport." },
    });

    fireEvent.click(screen.getByRole("button", { name: "Send inquiry" }));

    const dialog = document.querySelector("dialog");
    expect(dialog).toHaveAttribute("open");
    expect(screen.getByText(LABELS.previewTitle)).toBeInTheDocument();
    expect(screen.getByText(LABELS.previewNotice)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Home" })).toHaveAttribute(
      "href",
      "/en",
    );
    expect(screen.getByLabelText(/Full name/)).not.toHaveAttribute(
      "aria-invalid",
    );

    fireEvent.click(screen.getByRole("button", { name: "Close dialog" }));
    expect(dialog).not.toHaveAttribute("open");
  });
});
