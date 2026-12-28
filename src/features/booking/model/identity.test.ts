import { expect, it } from "vitest";
import { issues, emptyDetails } from "./identity";
it("validates booking contacts with shared email and phone rules", () => {
  expect(
    issues({ ...emptyDetails, email: "invalid", phone: "123" }),
  ).toMatchObject({ email: "badEmail", phone: "badPhone" });
});
it("validates only active passenger fields and requires at least 2 characters for names", () => {
  const contact = {
    ...emptyDetails,
    name: "Ali",
    email: "a@example.com",
    phone: "+20 1001234567",
    flight: "?",
  };
  expect(Object.values(issues(contact)).some(Boolean)).toBe(false);
  expect(issues({ ...contact, name: "A" }).name).toBe("badName");
  expect(
    issues({ ...contact, other: true, passengerName: "B" }).passengerName,
  ).toBe("badName");
  expect(issues({ ...contact, other: true, airport: true })).toMatchObject({
    passengerName: "required",
    passengerPhone: "badPhone",
    flight: "badFlight",
  });
});
