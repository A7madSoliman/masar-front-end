// @vitest-environment jsdom

import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import { emptyDetails, type Access, type Details } from "../model/identity";
import { PassengerDetails } from "./passenger-details";

const labels = en.deferred.booking.journey;

function Harness({
  initial = emptyDetails,
  access,
  onDetailsChange,
  onNext,
}: {
  initial?: Details;
  access?: Access;
  onDetailsChange: (details: Details) => void;
  onNext: () => void;
}) {
  const [details, setDetails] = useState<Details>(initial);
  return (
    <PassengerDetails
      labels={labels}
      details={details}
      access={access}
      update={(nextDetails) => {
        setDetails(nextDetails);
        onDetailsChange(nextDetails);
      }}
      onSwitchToSignIn={vi.fn()}
      back={vi.fn()}
      next={onNext}
    />
  );
}

describe("PassengerDetails 00-prefix phone paste normalization", () => {
  it.each([
    {
      label: "ASCII 0020 matching selected +20",
      contactPaste: "00201001234567",
      expectedContact: "+201001234567",
      expectedContactCountry: "+20",
      passengerPaste: "00966501234567",
      expectedPassenger: "+966501234567",
      expectedPassengerCountry: "+966",
    },
    {
      label: "Arabic-Indic ٠٠٢٠ pasted into contact and passenger phones",
      contactPaste: "٠٠٢٠١٠٠١٢٣٤٥٦٧",
      expectedContact: "+201001234567",
      expectedContactCountry: "+20",
      passengerPaste: "٠٠٢٠١٠٩٨٧٦٥٤٣٢",
      expectedPassenger: "+201098765432",
      expectedPassengerCountry: "+20",
    },
  ])(
    "normalizes $label without silent submission dead-end",
    ({
      contactPaste,
      expectedContact,
      expectedContactCountry,
      passengerPaste,
      expectedPassenger,
      expectedPassengerCountry,
    }) => {
      let latestDetails: Details = emptyDetails;
      const onNext = vi.fn();

      render(
        <Harness
          onDetailsChange={(nextDetails) => {
            latestDetails = nextDetails;
          }}
          onNext={onNext}
        />,
      );

      fireEvent.click(screen.getByRole("button", { name: labels.other }));

      fireEvent.change(document.getElementById("name")!, {
        target: { value: "Omar Hassan" },
      });
      fireEvent.change(document.getElementById("email")!, {
        target: { value: "omar@example.com" },
      });
      fireEvent.change(document.getElementById("phone")!, {
        target: { value: contactPaste },
      });
      fireEvent.change(document.getElementById("passengerName")!, {
        target: { value: "Nadia Mansour" },
      });
      fireEvent.change(document.getElementById("passengerPhone")!, {
        target: { value: passengerPaste },
      });

      expect(document.getElementById("phone-country")).toHaveValue(
        expectedContactCountry,
      );
      expect(document.getElementById("passengerPhone-country")).toHaveValue(
        expectedPassengerCountry,
      );

      fireEvent.click(screen.getByRole("button", { name: labels.check }));

      expect(screen.queryAllByRole("alert")).toHaveLength(0);
      expect(document.getElementById("phone")).not.toHaveAttribute(
        "aria-invalid",
      );
      expect(document.getElementById("passengerPhone")).not.toHaveAttribute(
        "aria-invalid",
      );
      expect(onNext).toHaveBeenCalledTimes(1);
      expect(latestDetails.phone).toBe(expectedContact);
      expect(latestDetails.passengerPhone).toBe(expectedPassenger);
    },
  );
});

describe("PassengerDetails booking email lock and name validation", () => {
  const accountEmail = "layla@nukhba.example";
  const baseDetails: Details = {
    ...emptyDetails,
    name: "Layla Mansour",
    phone: "+201001234567",
    email: accountEmail,
  };

  it("renders the email read-only with a locked hint for signed-in customers", () => {
    let latestDetails = baseDetails;
    render(
      <Harness
        initial={baseDetails}
        access={{ kind: "customer", email: accountEmail }}
        onDetailsChange={(nextDetails) => {
          latestDetails = nextDetails;
        }}
        onNext={vi.fn()}
      />,
    );

    const email = document.getElementById("email") as HTMLInputElement;
    expect(email).toHaveValue(accountEmail);
    expect(email).toHaveAttribute("readonly");
    expect(email).toHaveAttribute("aria-readonly", "true");
    expect(screen.getByText(labels.emailLockedHint)).toBeVisible();

    fireEvent.change(email, { target: { value: "attacker@example.com" } });
    expect(email).toHaveValue(accountEmail);
    expect(latestDetails.email).toBe(accountEmail);
  });

  it("keeps the email editable for guest checkout", () => {
    let latestDetails: Details = {
      ...emptyDetails,
      email: "guest@example.com",
    };
    render(
      <Harness
        initial={latestDetails}
        access={{ kind: "guest" }}
        onDetailsChange={(nextDetails) => {
          latestDetails = nextDetails;
        }}
        onNext={vi.fn()}
      />,
    );

    const email = document.getElementById("email") as HTMLInputElement;
    expect(email).not.toHaveAttribute("readonly");
    expect(email).not.toHaveAttribute("aria-readonly");
    expect(screen.queryByText(labels.emailLockedHint)).toBeNull();

    fireEvent.change(email, { target: { value: "other@example.com" } });
    expect(latestDetails.email).toBe("other@example.com");
  });

  it("rejects code and special symbols in contact and passenger names inline", () => {
    const onNext = vi.fn();
    render(
      <Harness
        initial={{ ...baseDetails, name: "<script>alert(1)</script>" }}
        access={{ kind: "guest" }}
        onDetailsChange={vi.fn()}
        onNext={onNext}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: labels.check }));
    expect(screen.getByText(labels.nameInvalidChars)).toBeVisible();
    expect(document.getElementById("name")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(onNext).not.toHaveBeenCalled();

    fireEvent.change(document.getElementById("name")!, {
      target: { value: "Layla Mansour" },
    });
    fireEvent.click(screen.getByRole("button", { name: labels.other }));
    fireEvent.change(document.getElementById("passengerName")!, {
      target: { value: "Nadia123" },
    });
    fireEvent.change(document.getElementById("passengerPhone")!, {
      target: { value: "+201001234567" },
    });
    fireEvent.click(screen.getByRole("button", { name: labels.check }));
    expect(screen.getByText(labels.nameInvalidChars)).toBeVisible();
    expect(onNext).not.toHaveBeenCalled();
  });
});
