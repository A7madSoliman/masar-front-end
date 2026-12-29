// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField, getFieldA11yProps } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { PhoneInput } from "@/components/ui/phone-input";
import { Textarea } from "@/components/ui/textarea";

describe("Form primitives", () => {
  it("links label, hint and error message via aria-describedby and aria-invalid", () => {
    const a11yProps = getFieldA11yProps("passenger-email", {
      hint: "We send trip details here.",
      error: "Enter a valid email address.",
    });

    render(
      <FormField
        id="passenger-email"
        label="Email address"
        hint="We send trip details here."
        error="Enter a valid email address."
        required
      >
        <Input {...a11yProps} type="email" error aria-invalid={false} />
      </FormField>,
    );

    const input = screen.getByLabelText(/Email address/);
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute(
      "aria-describedby",
      "passenger-email-hint passenger-email-error",
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Enter a valid email address.",
    );
  });

  it("supports disabled and error states on Textarea and Checkbox", () => {
    render(
      <div>
        <Textarea aria-label="Trip notes" disabled error aria-invalid={false} />
        <Checkbox id="terms" label="Accept terms" error aria-invalid={false} />
      </div>,
    );

    const textarea = screen.getByLabelText("Trip notes");
    expect(textarea).toBeDisabled();
    expect(textarea).toHaveAttribute("aria-invalid", "true");

    const checkbox = screen.getByRole("checkbox", { name: "Accept terms" });
    expect(checkbox).not.toBeChecked();
    expect(checkbox).toHaveAttribute("aria-invalid", "true");

    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();
  });

  it("applies explicit color-scheme and high-contrast option classes on PhoneInput for light and dark surfaces", () => {
    const { rerender } = render(
      <PhoneInput
        id="contact-phone"
        surface="light"
        countryCode="+20"
        countryLabel="Country code"
        placeholder="Phone number"
      />,
    );

    const lightSelect = screen.getByRole("combobox", { name: "Country code" });
    expect(lightSelect).toHaveClass("[color-scheme:light]");
    const lightOptions = Array.from(lightSelect.querySelectorAll("option"));
    expect(lightOptions.length).toBeGreaterThanOrEqual(11);
    for (const option of lightOptions) {
      expect(option).toHaveClass("bg-white", "text-[#111315]");
    }

    rerender(
      <PhoneInput
        id="booking-phone"
        surface="dark"
        countryCode="+49"
        countryLabel="Country code"
        placeholder="Phone number"
      />,
    );

    const darkSelect = screen.getByRole("combobox", { name: "Country code" });
    expect(darkSelect).toHaveClass("[color-scheme:dark]");
    const darkOptions = Array.from(darkSelect.querySelectorAll("option"));
    expect(darkOptions[0]).toHaveValue("+49");
    for (const option of darkOptions) {
      expect(option).toHaveClass("bg-[#14171C]", "text-[#F5F5F7]");
    }
  });
});
