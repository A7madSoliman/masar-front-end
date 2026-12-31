import { expect, it } from "vitest";
import { issues, emptyDetails } from "./identity";
it("validates booking contacts with shared email and phone rules", () => {
  expect(
    issues({ ...emptyDetails, email: "invalid", phone: "123" }),
  ).toMatchObject({ email: "badEmail", phone: "badPhone" });
});
it("enforces country-code length rules for local Egyptian numbers", () => {
  expect(issues({ ...emptyDetails, phone: "010000000" }).phone).toBe(
    "badPhone",
  );
  expect(issues({ ...emptyDetails, phone: "01000000000" }).phone).toBe(false);
  expect(
    issues(
      { ...emptyDetails, other: true, passengerPhone: "010000000" },
      { passengerPhone: "+20" },
    ).passengerPhone,
  ).toBe("badPhone");
  expect(
    issues(
      { ...emptyDetails, other: true, passengerPhone: "0612345678" },
      { passengerPhone: "+33" },
    ).passengerPhone,
  ).toBe(false);
});
it("validates only active passenger fields and enforces 3-80 character names", () => {
  const contact = {
    ...emptyDetails,
    name: "Ali",
    email: "a@example.com",
    phone: "+20 1001234567",
    flight: "?",
  };
  expect(Object.values(issues(contact)).some(Boolean)).toBe(false);
  expect(issues({ ...contact, name: "Ab" }).name).toBe("badName");
  expect(issues({ ...contact, name: "A".repeat(81) }).name).toBe("nameTooLong");
  expect(
    issues({ ...contact, other: true, passengerName: "Bo" }).passengerName,
  ).toBe("badName");
  expect(issues({ ...contact, other: true, airport: true })).toMatchObject({
    passengerName: "required",
    passengerPhone: "phoneRequired",
    flight: "badFlight",
  });
});
it("rejects code and special symbols in contact and passenger names", () => {
  const contact = {
    ...emptyDetails,
    name: "<script>alert(1)</script>",
    email: "a@example.com",
    phone: "+20 1001234567",
  };
  expect(issues(contact).name).toBe("nameInvalidChars");
  expect(
    issues({
      ...contact,
      name: "Jean-Marc Dubois",
      other: true,
      passengerName: "Ali123",
      passengerPhone: "+20 1001234567",
    }).passengerName,
  ).toBe("nameInvalidChars");
  expect(
    Object.values(
      issues({
        ...contact,
        name: "Élodie Lefèvre",
        other: true,
        passengerName: "علي حسن",
        passengerPhone: "+20 1001234567",
      }),
    ).some(Boolean),
  ).toBe(false);
});
