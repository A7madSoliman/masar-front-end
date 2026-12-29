// @vitest-environment jsdom

import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import { emptyDetails, type Details } from "../model/identity";
import { PassengerDetails } from "./passenger-details";

const labels = en.deferred.booking.journey;

function Harness({
  initial = emptyDetails,
  onDetailsChange,
  onNext,
}: {
  initial?: Details;
  onDetailsChange: (details: Details) => void;
  onNext: () => void;
}) {
  const [details, setDetails] = useState<Details>(initial);
  return (
    <PassengerDetails
      labels={labels}
      details={details}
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
