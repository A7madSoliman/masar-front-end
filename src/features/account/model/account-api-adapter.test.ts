import { describe, expect, it } from "vitest";
import en from "../../../../messages/en.json";
import type {
  AccountProfileApiDto,
  IndividualReceiptApiDto,
  IndividualReceiptListItemApiDto,
  PersonalBookingApiDto,
} from "@/lib/api/account";
import { ApiClientError } from "@/lib/api/client";
import {
  adaptAccountProfile,
  adaptIndividualReceiptDetail,
  adaptIndividualReceiptListItem,
  adaptPersonalBooking,
  formatCardSummary,
  isUnauthorizedApiError,
  mapPasswordApiError,
  mapProfileApiError,
} from "./account-api-adapter";

const BASE_BOOKING_DTO: PersonalBookingApiDto = {
  id: "trip_1",
  reference: "MSR-20261228-1001",
  receiptReference: null,
  status: "booked",
  paymentStatus: "paid",
  service: "hourly",
  timing: "scheduled",
  pickupLocation: "Heliopolis",
  dropoffLocation: null,
  hours: 4,
  scheduledAt: "2026-12-28T14:30:00.000Z",
  bookedAt: "2026-12-20T09:15:00.000Z",
  vehicleClassSlug: "executive-suv",
  vehicleClassName: "Executive SUV",
  vehicleModel: "Mercedes-Benz V-Class",
  pricingKind: "customQuote",
  packageId: null,
  fareCents: 24050,
  currency: "USD ",
  contactName: "Nour Hassan",
  contactEmail: "nour@example.com",
  contactPhone: "+201001112222",
  passengerName: "Mona Hassan",
  passengerPhone: null,
  isAirportPickup: false,
  flightNumber: null,
  receipt: null,
};

describe("account API adapter", () => {
  it("adapts booking DTO preserving integer cents and nullable dropoff/receipt", () => {
    const adapted = adaptPersonalBooking(BASE_BOOKING_DTO);

    expect(adapted.fareCents).toBe(24050);
    expect(adapted.currency).toBe("USD");
    expect(adapted.from).toBe("Heliopolis");
    expect(adapted.to).toBeNull();
    expect(adapted.receiptReference).toBeNull();
    expect(adapted.vehicleClassId).toBe("executive-suv");
    expect(adapted.bookingContactName).toBe("Nour Hassan");
    expect(adapted.bookingContactEmail).toBe("nour@example.com");
  });

  it("adapts profile DTO with boolean signInMethods and nullable phone", () => {
    const dto: AccountProfileApiDto = {
      id: "usr_1",
      email: "oauth@example.com",
      fullName: "OAuth User",
      phone: null,
      emailVerified: false,
      emailVerifiedAt: null,
      createdAt: "2026-12-01T00:00:00.000Z",
      hasPassword: false,
      googleLinked: true,
      signInMethods: [
        { id: "email-password", linked: false },
        { id: "google", linked: true },
      ],
      memberships: [],
    };

    const profile = adaptAccountProfile(dto);
    expect(profile.phone).toBeNull();
    expect(profile.emailVerified).toBe(false);
    expect(profile.hasPassword).toBe(false);
    expect(profile.googleLinked).toBe(true);
    expect(profile.signInMethods).toEqual([
      { id: "email-password", linked: false },
      { id: "google", linked: true },
    ]);
  });

  it("adapts lean receipt list item and full receipt detail separately", () => {
    const listDto: IndividualReceiptListItemApiDto = {
      id: "rcp_1",
      receiptReference: "RCP-202612-1001",
      tripId: "trip_1",
      paymentId: "pay_1",
      amountCents: 18000,
      currency: "USD",
      issuedAt: "2026-12-20T09:15:00.000Z",
      payment: {
        id: "pay_1",
        status: "succeeded",
        paymentStatus: "paid",
        provider: "simulated",
        paidAt: "2026-12-20T09:15:00.000Z",
        cardBrand: "visa",
        cardLast4: "4242",
      },
      trip: {
        id: "trip_1",
        reference: "MSR-20261228-1001",
        status: "booked",
        service: "pointToPoint",
        timing: "scheduled",
        pickupLocation: "Cairo Airport",
        dropoffLocation: "Zamalek",
        hours: null,
        scheduledAt: "2026-12-28T14:30:00.000Z",
        bookedAt: "2026-12-20T09:15:00.000Z",
        vehicleClassSlug: "executive-sedan",
        vehicleClassName: "Executive Sedan",
        vehicleModel: "Mercedes-Benz E-Class",
        passengerName: "Nour Hassan",
      },
    };

    const listItem = adaptIndividualReceiptListItem(listDto);
    expect(listItem.amountCents).toBe(18000);
    expect(listItem.trip.from).toBe("Cairo Airport");
    expect(listItem).not.toHaveProperty("snapshot");

    const detailDto: IndividualReceiptApiDto = {
      ...listDto,
      trip: {
        ...listDto.trip,
        contactName: "Nour Hassan",
        contactEmail: "nour@example.com",
        contactPhone: "+201001112222",
        isAirportPickup: true,
        flightNumber: "MS985",
      },
      snapshot: {
        tripReference: "MSR-20261228-1001",
        receiptReference: "RCP-202612-1001",
        scope: "personal",
        passengerName: "Nour Hassan",
        contactName: "Nour Hassan",
        contactEmail: "nour@example.com",
        contactPhone: "+201001112222",
        pickupLocation: "Cairo Airport",
        dropoffLocation: "Zamalek",
        hours: null,
        service: "pointToPoint",
        timing: "scheduled",
        scheduledAt: "2026-12-28T14:30:00.000Z",
        bookedAt: "2026-12-20T09:15:00.000Z",
        vehicleClass: "Executive Sedan",
        vehicleClassSlug: "executive-sedan",
        vehicleModel: "Mercedes-Benz E-Class",
        pricingKind: "customQuote",
        packageId: null,
        amountCents: 18000,
        currency: "USD",
        paymentStatus: "paid",
        provider: "simulated",
        cardBrand: "visa",
        cardLast4: "4242",
      },
    };

    const detail = adaptIndividualReceiptDetail(detailDto);
    expect(detail.snapshot.cardBrand).toBe("visa");
    expect(detail.snapshot.cardLast4).toBe("4242");
    expect(detail.trip.bookingContactEmail).toBe("nour@example.com");
  });

  it("formats PCI-safe card summaries and detects 401 errors", () => {
    expect(formatCardSummary("visa", "4242")).toBe("Visa •••• 4242");
    expect(formatCardSummary("amex", "0005")).toBe(
      "American Express •••• 0005",
    );
    expect(formatCardSummary(null, "1234")).toBe("•••• 1234");
    expect(formatCardSummary("visa", null)).toBeNull();
    expect(formatCardSummary("visa", undefined)).toBeNull();
    expect(formatCardSummary("visa", "")).toBeNull();
    expect(formatCardSummary("visa", "4242 ")).toBe("Visa •••• 4242");
    expect(formatCardSummary("visa", "424")).toBeNull();
    expect(formatCardSummary("visa", "12ab")).toBeNull();
    expect(formatCardSummary("visa", "12345")).toBeNull();

    expect(
      isUnauthorizedApiError(
        new ApiClientError({
          statusCode: 401,
          code: "UNAUTHORIZED",
          message: "Auth required",
        }),
      ),
    ).toBe(true);
    expect(
      isUnauthorizedApiError(
        new ApiClientError({
          statusCode: 500,
          code: "INTERNAL_ERROR",
          message: "Boom",
        }),
      ),
    ).toBe(false);
  });

  it("maps profile and password API errors including _form, 409 CAS, and 429 rate limit", () => {
    const profileLabels = en.account.profile.profileCard.errors;
    const passwordLabels = en.account.profile.password.errors;

    expect(
      mapProfileApiError(
        new ApiClientError({
          statusCode: 400,
          code: "VALIDATION_ERROR",
          message: "At least one editable profile field is required",
          fieldErrors: { _form: ["At least one editable profile field"] },
        }),
        profileLabels,
      ),
    ).toEqual({
      fieldErrors: {},
      formError: profileLabels.formValidation,
    });

    expect(
      mapPasswordApiError(
        new ApiClientError({
          statusCode: 400,
          code: "INVALID_CURRENT_PASSWORD",
          message: "Current password is incorrect",
        }),
        passwordLabels,
      ),
    ).toEqual({
      fieldErrors: { currentPassword: passwordLabels.wrongCurrentPassword },
      formError: null,
    });

    expect(
      mapPasswordApiError(
        new ApiClientError({
          statusCode: 409,
          code: "PASSWORD_CHANGED_CONCURRENTLY",
          message: "Concurrent change",
        }),
        passwordLabels,
      ),
    ).toEqual({
      fieldErrors: {},
      formError: passwordLabels.concurrentChange,
    });

    expect(
      mapPasswordApiError(
        new ApiClientError({
          statusCode: 429,
          code: "RATE_LIMIT_EXCEEDED",
          message: "Too many attempts",
        }),
        passwordLabels,
      ),
    ).toEqual({
      fieldErrors: {},
      formError: passwordLabels.rateLimited,
    });
  });

  it("maps overlong and generic server VALIDATION_ERROR messages accurately (L2)", () => {
    const profileLabels = en.account.profile.profileCard.errors;
    const passwordLabels = en.account.profile.password.errors;

    expect(
      mapProfileApiError(
        new ApiClientError({
          statusCode: 400,
          code: "VALIDATION_ERROR",
          message: "Validation failed",
          fieldErrors: {
            fullName: ["Full name must be at most 120 characters"],
            phone: ["Phone number must be at most 32 characters"],
          },
        }),
        profileLabels,
      ),
    ).toEqual({
      fieldErrors: {
        fullName: profileLabels.fullNameTooLong,
        phone: profileLabels.phoneTooLong,
      },
      formError: null,
    });

    expect(
      mapProfileApiError(
        new ApiClientError({
          statusCode: 400,
          code: "VALIDATION_ERROR",
          message: "Validation failed",
          fieldErrors: {
            fullName: ["Unexpected format"],
          },
        }),
        profileLabels,
      ),
    ).toEqual({
      fieldErrors: { fullName: profileLabels.fullNameInvalid },
      formError: null,
    });

    expect(
      mapProfileApiError(
        new ApiClientError({
          statusCode: 400,
          code: "VALIDATION_ERROR",
          message: "Validation failed",
          fieldErrors: {
            fullName: [
              "Full name can contain only letters, spaces, hyphens, and apostrophes",
            ],
          },
        }),
        profileLabels,
      ),
    ).toEqual({
      fieldErrors: { fullName: profileLabels.fullNameInvalidChars },
      formError: null,
    });

    expect(
      mapPasswordApiError(
        new ApiClientError({
          statusCode: 400,
          code: "VALIDATION_ERROR",
          message: "Validation failed",
          fieldErrors: {
            currentPassword: ["Must be at most 72 characters"],
            newPassword: ["New password cannot exceed 72 characters"],
          },
        }),
        passwordLabels,
      ),
    ).toEqual({
      fieldErrors: {
        currentPassword: passwordLabels.currentTooLong,
        newPassword: passwordLabels.newTooLong,
      },
      formError: null,
    });

    expect(
      mapPasswordApiError(
        new ApiClientError({
          statusCode: 400,
          code: "VALIDATION_ERROR",
          message: "Validation failed",
          fieldErrors: {
            currentPassword: ["Invalid encoding"],
            newPassword: ["Contains disallowed control character"],
          },
        }),
        passwordLabels,
      ),
    ).toEqual({
      fieldErrors: {
        currentPassword: passwordLabels.currentInvalid,
        newPassword: passwordLabels.newInvalid,
      },
      formError: null,
    });
    expect(
      mapPasswordApiError(
        new ApiClientError({
          statusCode: 403,
          code: "DEMO_ACCOUNT_RESTRICTED",
          message: "Restricted in demo",
        }),
        passwordLabels,
      ),
    ).toEqual({
      fieldErrors: {},
      formError: passwordLabels.demoAccountRestricted,
    });

    expect(
      mapProfileApiError(
        new ApiClientError({
          statusCode: 403,
          code: "DEMO_ACCOUNT_RESTRICTED",
          message: "Restricted in demo",
        }),
        en.account.profile.profileCard.errors,
      ),
    ).toEqual({
      fieldErrors: {},
      formError: en.account.profile.profileCard.errors.demoAccountRestricted,
    });
  });
});
