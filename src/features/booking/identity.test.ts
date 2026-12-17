import { expect, it } from "vitest";
import { checkCode, issues, emptyDetails } from "./identity";
it("rejects expired and incorrect codes", () => {
  expect(checkCode("123456", 0)).toBe("expired");
  expect(checkCode("123455", Infinity)).toBe("invalidCode");
  expect(checkCode("123456", Infinity)).toBeNull();
});
it("validates only active passenger fields", () => {
  const contact = {
    ...emptyDetails,
    name: "A",
    email: "a@example.com",
    phone: "+20 1001234567",
    flight: "?",
  };
  expect(Object.values(issues(contact)).some(Boolean)).toBe(false);
  expect(issues({ ...contact, other: true, airport: true })).toMatchObject({
    passengerName: "required",
    passengerPhone: "badPhone",
    flight: "badFlight",
  });
});
