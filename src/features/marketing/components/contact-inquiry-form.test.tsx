// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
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
  phoneLabel: "Phone number",
  phoneHint: "Include country code",
  phonePlaceholder: "+20 ...",
  messageLabel: "Message",
  messagePlaceholder: "Share your route or request",
  submit: "Send inquiry",
  previewTitle: "Pre-launch preview mode",
  previewNotice:
    "Your inquiry has been validated locally. Direct submission will launch soon.",
  validation: {
    nameRequired: "Please enter your name.",
    emailInvalid: "Please enter a valid email.",
    phoneRequired: "Please enter a valid phone number.",
    messageRequired: "Please enter at least 10 characters.",
  },
};

describe("ContactInquiryForm", () => {
  it("marks invalid fields, renders error alerts, and focuses the first invalid field", () => {
    render(<ContactInquiryForm labels={LABELS} />);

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
    expect(screen.queryByText(LABELS.previewTitle)).not.toBeInTheDocument();
  });

  it("displays an honest pre-launch preview alert when all inputs are valid", () => {
    render(<ContactInquiryForm labels={LABELS} />);

    fireEvent.change(screen.getByLabelText(/Full name/), {
      target: { value: "Salma Mansour" },
    });
    fireEvent.change(screen.getByLabelText(/Email address/), {
      target: { value: "salma@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/Phone number/), {
      target: { value: "+201001234567" },
    });
    fireEvent.change(screen.getByLabelText(/Message/), {
      target: { value: "Corporate transfer inquiry from Cairo Airport." },
    });

    fireEvent.click(screen.getByRole("button", { name: "Send inquiry" }));

    expect(screen.getByText(LABELS.previewTitle)).toBeInTheDocument();
    expect(screen.getByText(LABELS.previewNotice)).toBeInTheDocument();
    expect(screen.getByLabelText(/Full name/)).not.toHaveAttribute(
      "aria-invalid",
    );
  });
});
