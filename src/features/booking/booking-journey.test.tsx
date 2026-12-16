// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import en from "../../../messages/en.json";
import { BookingJourney } from "./booking-journey";

it("summarizes only active fields and restores scheduled point-to-point details", () => {
  const labels = en.deferred.booking.journey;
  const { container } = render(<BookingJourney labels={labels} />);
  const edit = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label, { exact: false }), {
      target: { value },
    });
  const click = (name: string) =>
    fireEvent.click(screen.getByRole("button", { name }));
  edit(labels.pickup, "Airport");
  edit(labels.destination, "Hotel");
  edit(labels.date, "2028-02-29");
  edit(labels.time, "12:00");
  click(labels.hourly);
  click(labels.onDemand);
  const summary = container.querySelector("dl");
  expect(summary).not.toHaveTextContent("Hotel");
  expect(summary).not.toHaveTextContent("12:00");
  click(labels.pointToPoint);
  click(labels.scheduled);
  expect(summary).toHaveTextContent("Hotel");
  expect(summary).toHaveTextContent("12:00");
  click(labels.next);
  expect(screen.getByText(labels.unavailable)).toBeVisible();
  click(labels.back);
  expect(screen.getByDisplayValue("Hotel")).toBeVisible();
  expect(screen.getByDisplayValue("2028-02-29")).toBeVisible();
});
