// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";
import {
  ContactInquiryForm,
  type ContactFormLabels,
} from "@/features/marketing/components/contact-inquiry-form";

const LABELS: ContactFormLabels = {
  nameLabel: "Full name",
  namePlaceholder: "Enter your full name",
  emailLabel: "Email address",
  emailPlaceholder: "name@example.com",
  countryCode: "Country code",
  phoneLabel: "Phone number",
  phoneHint: "Include country code",
  phonePlaceholder: "+20 ...",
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
    nameRequired: "Please enter your name.",
    emailInvalid: "Please enter a valid email.",
    phoneRequired: "Please enter a valid phone number.",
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
  it("marks invalid fields, renders error alerts, and focuses the first invalid field", () => {
    renderForm();

    fireEvent.click(screen.getByRole("button", { name: "Send inquiry" }));

    const nameInput = screen.getByLabelText(/Full name/);
    const emailInput = screen.getByLabelText(/Email address/);
    const phoneInput = screen.getByLabelText(/Phone number/);
    const messageInput = screen.getByLabelText(/Message/);

    expect(nameInput).toHaveAttribute("aria-invalid", "true");
    expect(emailInput).toHaveAttribute("aria-invalid", "true");
    expect(phoneInput).toHaveAttribute("aria-invalid", "true");
    expect(messageInput).toHaveAttribute("aria-invalid", "true");
    expect(document.activeElement).toBe(nameInput);

    const alerts = screen.getAllByRole("alert");
    expect(alerts).toHaveLength(4);
    expect(document.querySelector("dialog")).not.toHaveAttribute("open");
  });

  it.each(["abcde", "----.", "12 34"])(
    "rejects invalid phone input %s",
    (value) => {
      renderForm();
      const phone = screen.getByLabelText(/Phone number/);
      fireEvent.change(phone, { target: { value } });
      fireEvent.click(screen.getByRole("button", { name: "Send inquiry" }));
      expect(phone).toHaveAttribute("aria-invalid", "true");
      expect(phone).toHaveAccessibleDescription(
        LABELS.phoneHint + " " + LABELS.validation.phoneRequired,
      );
    },
  );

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
