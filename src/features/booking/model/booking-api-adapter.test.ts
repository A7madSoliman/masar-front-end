import { afterEach, describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import { ApiClientError } from "@/lib/api/client";
import {
  buildCreateHoldPayload,
  createBookingHoldLive,
  mapBookingErrorCode,
  releaseBookingHoldLive,
  restoreBookingHoldLive,
  revalidateBookingLive,
  searchBookingVehiclesLive,
  submitBookingPaymentLive,
  syncBookingHoldLive,
  toScheduledAtIso,
} from "./booking-api-adapter";
import type { CreateBookingHoldInput } from "./checkout";
import {
  mapCardLast4FieldError,
  mapTripFieldErrors,
} from "./booking-adapter-helpers";

const labels = en.deferred.booking.journey;

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const baseInput: CreateBookingHoldInput = {
  trip: {
    service: "pointToPoint",
    timing: "scheduled",
    pickup: "Cairo Airport",
    destination: "Zamalek",
    hours: "",
    date: "2028-07-10",
    time: "12:00",
    passengers: "2",
    luggage: "1",
  },
  vehicle: { kind: "class", classId: "executive-sedan" },
  quote: {
    classId: "executive-sedan",
    amount: 120,
    fareCents: 12000,
    currency: "USD",
    pricingKind: "customQuote",
  },
  details: {
    name: "Omar Hassan",
    phone: "+201001234567",
    email: "omar@example.com",
    other: false,
    passengerName: "",
    passengerPhone: "",
    airport: false,
    flight: "",
  },
  expectedTotal: 120,
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("booking-api-adapter (Audit Round 3)", () => {
  it("maps all PR #9 and reconciliation error codes to localized copy", () => {
    const expectations: Array<[string, string]> = [
      ["HOLD_NOT_FOUND", labels.errors.holdNotFound],
      ["HOLD_FORBIDDEN", labels.errors.holdNotFound],
      ["HOLD_RELEASED", labels.errors.holdReleased],
      ["PAYMENT_IN_PROGRESS", labels.errors.paymentInProgress],
      ["PAYMENT_GATEWAY_UNAVAILABLE", labels.errors.paymentGatewayUnavailable],
      [
        "PAYMENT_RECONCILIATION_PENDING",
        labels.errors.paymentReconciliationPending,
      ],
      [
        "CHECKOUT_REFERENCE_EXHAUSTED",
        labels.errors.checkoutReferenceExhausted,
      ],
      ["TOO_MANY_ACTIVE_HOLDS", labels.errors.tooManyActiveHolds],
      ["SCHEDULED_AT_IN_PAST", labels.errors.scheduledAtInPast],
      ["VEHICLE_UNAVAILABLE", labels.errors.vehicleUnavailable],
      ["PACKAGE_NOT_FOUND", labels.errors.packageUnavailable],
      ["PACKAGE_INACTIVE", labels.errors.packageUnavailable],
      ["VALIDATION_ERROR", labels.errors.validationError],
    ];
    for (const [code, expected] of expectations) {
      expect(mapBookingErrorCode(code, labels)).toBe(expected);
    }
  });

  it("converts Cairo winter (+02:00) and summer DST (+03:00) schedules to exact UTC instants regardless of host TZ", () => {
    const winterIso = toScheduledAtIso("2028-01-15", "10:30");
    expect(winterIso).toBe("2028-01-15T10:30:00+02:00");
    expect(new Date(winterIso!).toISOString()).toBe("2028-01-15T08:30:00.000Z");

    const summerIso = toScheduledAtIso("2028-07-15", "10:30");
    expect(summerIso).toBe("2028-07-15T10:30:00+03:00");
    expect(new Date(summerIso!).toISOString()).toBe("2028-07-15T07:30:00.000Z");

    // Egypt spring-forward DST gap (2028-04-28 00:00 -> 01:00): non-existent wall time must return null.
    expect(toScheduledAtIso("2028-04-28", "00:30")).toBeNull();
  });

  it("threads backend currency through search and confirmation instead of hard-coding USD", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse({
        status: "success",
        data: {
          resultStatus: "ready",
          emptyReason: null,
          pricingKind: "customQuote",
          packageId: null,
          currency: "EUR",
          service: "pointToPoint",
          timing: "scheduled",
          scheduledAt: "2028-07-10T12:00:00+03:00",
          quoteGeneratedAt: "2028-07-01T10:00:00.000Z",
          classes: [
            {
              id: "cls-1",
              slug: "executive-sedan",
              nameEn: "Executive Sedan",
              nameAr: "سيدان تنفيذية",
              nameFr: "Berline exécutive",
              maxPassengers: 3,
              maxLuggage: 2,
              eligibleForCapacity: true,
              available: true,
              availableUnits: 2,
              fareCents: 15000,
              fareBreakdown: {
                baseCents: 15000,
                routeFactorCents: 0,
                packageSupplementCents: 0,
                onDemandPremiumCents: 0,
                modelDeltaCents: 0,
                totalCents: 15000,
              },
              currency: "EUR",
              pricingKind: "customQuote",
              models: [],
            },
          ],
        },
      }),
    );

    const searchResult = await searchBookingVehiclesLive(
      {
        service: "pointToPoint",
        timing: "scheduled",
        pickup: "Cairo Airport",
        destination: "Zamalek",
        hours: null,
        date: "2028-07-10",
        time: "12:00",
        passengers: 1,
        luggage: 0,
      },
      "en",
    );
    expect(searchResult.status).toBe("ready");
    if (searchResult.status === "ready") {
      expect(searchResult.currency).toBe("EUR");
      expect(searchResult.classes[0]?.currency).toBe("EUR");
    }

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse(
        {
          status: "success",
          data: {
            bookingReference: "MSR-20280710-0001",
            confirmedAt: "2028-07-01T10:00:00.000Z",
            paymentStatus: "paid",
            idempotentReplay: false,
            trip: {
              id: "trip-1",
              reference: "MSR-20280710-0001",
              scope: "personal",
              organizationId: null,
              requesterMemberId: null,
              requesterNameSnapshot: null,
              status: "booked",
              paymentStatus: "paid",
              service: "pointToPoint",
              timing: "scheduled",
              pickupLocation: "Cairo Airport",
              dropoffLocation: "Zamalek",
              hours: null,
              scheduledAt: "2028-07-10T09:00:00.000Z",
              bookedAt: "2028-07-01T10:00:00.000Z",
              vehicleClassSlug: "executive-sedan",
              vehicleClassName: "Executive Sedan",
              vehicleModel: null,
              pricingKind: "customQuote",
              packageId: null,
              fareCents: 15000,
              currency: "EGP",
              contactName: "Omar Hassan",
              contactEmail: "omar@example.com",
              contactPhone: "+201001234567",
              passengerName: "Omar Hassan",
              passengerPhone: null,
              isAirportPickup: false,
              flightNumber: null,
            },
            payment: {
              id: "pay-1",
              tripId: "trip-1",
              bookingHoldId: "hld-1",
              idempotencyKey: "pay-key-12345678",
              amountCents: 15000,
              currency: "EGP",
              status: "succeeded",
              provider: "simulated",
              providerReference: "ref_1",
              paidAt: "2028-07-01T10:00:00.000Z",
              card: null,
            },
            receipt: {
              id: "rcp-1",
              tripId: "trip-1",
              paymentId: "pay-1",
              receiptReference: "RCP-202807-0001",
              amountCents: 15000,
              currency: "EGP",
              issuedAt: "2028-07-01T10:00:00.000Z",
              snapshot: {},
            },
          },
        },
        201,
      ),
    );

    const paid = await submitBookingPaymentLive({
      holdId: "hld-1",
      idempotencyKey: "pay-key-12345678",
      outcome: "success",
    });
    expect(paid.status).toBe("paid");
    if (paid.status === "paid") {
      expect(paid.booking.quote.currency).toBe("EGP");
      // 09:00 UTC in summer Cairo DST (+03:00) is 12:00 wall-clock time.
      expect(paid.booking.trip.date).toBe("2028-07-10");
      expect(paid.booking.trip.time).toBe("12:00");
      expect(paid.booking.cardBrand).toBeNull();
      expect(paid.booking.cardLast4).toBeNull();
    }
  });

  it("maps the backend's actual payment.card.last4 into the confirmation snapshot", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse(
        {
          status: "success",
          data: {
            bookingReference: "MSR-20280710-0002",
            confirmedAt: "2028-07-01T10:00:00.000Z",
            paymentStatus: "paid",
            idempotentReplay: false,
            trip: {
              id: "trip-2",
              reference: "MSR-20280710-0002",
              scope: "personal",
              organizationId: null,
              requesterMemberId: null,
              requesterNameSnapshot: null,
              status: "booked",
              paymentStatus: "paid",
              service: "pointToPoint",
              timing: "scheduled",
              pickupLocation: "Cairo Airport",
              dropoffLocation: "Zamalek",
              hours: null,
              scheduledAt: "2028-07-10T09:00:00.000Z",
              bookedAt: "2028-07-01T10:00:00.000Z",
              vehicleClassSlug: "executive-sedan",
              vehicleClassName: "Executive Sedan",
              vehicleModel: null,
              pricingKind: "customQuote",
              packageId: null,
              fareCents: 15000,
              currency: "USD",
              contactName: "Omar Hassan",
              contactEmail: "omar@example.com",
              contactPhone: "+201001234567",
              passengerName: "Omar Hassan",
              passengerPhone: null,
              isAirportPickup: false,
              flightNumber: null,
            },
            payment: {
              id: "pay-2",
              tripId: "trip-2",
              bookingHoldId: "hld-2",
              idempotencyKey: "pay-key-55551234",
              amountCents: 15000,
              currency: "USD",
              status: "succeeded",
              provider: "simulated",
              providerReference: "ref_2",
              paidAt: "2028-07-01T10:00:00.000Z",
              card: { brand: "mastercard", last4: "5555" },
            },
            receipt: {
              id: "rcp-2",
              tripId: "trip-2",
              paymentId: "pay-2",
              receiptReference: "RCP-202807-0002",
              amountCents: 15000,
              currency: "USD",
              issuedAt: "2028-07-01T10:00:00.000Z",
              snapshot: { cardBrand: "mastercard", cardLast4: "5555" },
            },
          },
        },
        201,
      ),
    );

    const paid = await submitBookingPaymentLive({
      holdId: "hld-2",
      idempotencyKey: "pay-key-55551234",
      outcome: "success",
      paymentMethod: { type: "card", brand: "mastercard", last4: "5555" },
    });
    expect(paid.status).toBe("paid");
    if (paid.status === "paid") {
      expect(paid.booking.cardBrand).toBe("mastercard");
      expect(paid.booking.cardLast4).toBe("5555");
    }
  });

  it("classifies pending, 502, reconciliation, expired, failed, and cancelled payment responses accurately", async () => {
    const cases: Array<{
      status: number;
      code: string;
      expected: Record<string, unknown>;
    }> = [
      {
        status: 409,
        code: "PAYMENT_IN_PROGRESS",
        expected: { status: "pending", errorCode: "PAYMENT_IN_PROGRESS" },
      },
      {
        status: 502,
        code: "PAYMENT_GATEWAY_UNAVAILABLE",
        expected: {
          status: "pending",
          errorCode: "PAYMENT_GATEWAY_UNAVAILABLE",
        },
      },
      {
        status: 409,
        code: "PAYMENT_RECONCILIATION_PENDING",
        expected: {
          status: "pending",
          errorCode: "PAYMENT_RECONCILIATION_PENDING",
          reconciliationRequired: true,
        },
      },
      {
        status: 503,
        code: "CHECKOUT_REFERENCE_EXHAUSTED",
        expected: {
          status: "pending",
          errorCode: "CHECKOUT_REFERENCE_EXHAUSTED",
          reconciliationRequired: true,
        },
      },
      {
        status: 410,
        code: "HOLD_EXPIRED",
        expected: { status: "expired", errorCode: "HOLD_EXPIRED" },
      },
      {
        status: 409,
        code: "HOLD_RELEASED",
        expected: { status: "expired", errorCode: "HOLD_RELEASED" },
      },
      {
        status: 404,
        code: "HOLD_NOT_FOUND",
        expected: { status: "expired", errorCode: "HOLD_NOT_FOUND" },
      },
      {
        status: 409,
        code: "HOLD_ALREADY_CONSUMED",
        expected: {
          status: "pending",
          errorCode: "HOLD_ALREADY_CONSUMED",
          reconciliationRequired: true,
        },
      },
      {
        status: 402,
        code: "PAYMENT_FAILED",
        expected: {
          status: "failed",
          errorCode: "PAYMENT_FAILED",
          isNetworkError: false,
        },
      },
      {
        status: 409,
        code: "PAYMENT_CANCELLED",
        expected: { status: "cancelled", errorCode: "PAYMENT_CANCELLED" },
      },
    ];

    for (const item of cases) {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        jsonResponse(
          { status: "fail", data: { code: item.code, message: item.code } },
          item.status,
        ),
      );
      const res = await submitBookingPaymentLive({
        holdId: "hld-1",
        idempotencyKey: "pay-key-12345678",
        outcome: "success",
      });
      expect(res).toEqual(item.expected);
    }
  });

  it("preserves backend payment VALIDATION_ERROR field errors and maps paymentMethod.last4 or last4 to the localized card error", async () => {
    const fieldErrorCases: Array<Record<string, string[] | undefined>> = [
      { "paymentMethod.last4": ["last4 must be exactly 4 digits"] },
      { last4: ["last4 must be exactly 4 digits"] },
    ];

    for (const fields of fieldErrorCases) {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        jsonResponse(
          {
            status: "fail",
            data: {
              code: "VALIDATION_ERROR",
              message: "Request validation failed",
              fields,
            },
          },
          400,
        ),
      );
      const result = await submitBookingPaymentLive({
        holdId: "hld-1",
        idempotencyKey: "pay-key-card-validation",
        outcome: "success",
        paymentMethod: { type: "card", brand: "visa", last4: "12ab" },
      });
      expect(result).toEqual({
        status: "failed",
        errorCode: "VALIDATION_ERROR",
        isNetworkError: false,
        fieldErrors: fields,
      });
      if (result.status === "failed") {
        expect(mapCardLast4FieldError(result.fieldErrors, labels)).toBe(
          labels.errors.cardLast4Invalid,
        );
      }
    }

    expect(
      mapCardLast4FieldError({ contactName: ["Required"] }, labels),
    ).toBeNull();
    expect(mapCardLast4FieldError(undefined, labels)).toBeNull();
  });

  it("keeps 422 SCHEDULED_AT_IN_PAST as an error (not unavailable) and surfaces 422 field errors and 429 TOO_MANY_ACTIVE_HOLDS", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse(
        {
          status: "fail",
          data: {
            code: "SCHEDULED_AT_IN_PAST",
            message: "Scheduled pickup is in the past",
          },
        },
        422,
      ),
    );
    const reval = await revalidateBookingLive(baseInput);
    expect(reval).toEqual({
      status: "error",
      errorCode: "SCHEDULED_AT_IN_PAST",
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse(
        {
          status: "fail",
          data: {
            code: "VALIDATION_ERROR",
            message: "Invalid fields",
            fields: { contactName: ["Contact name is required"] },
          },
        },
        400,
      ),
    );
    await expect(createBookingHoldLive(baseInput)).rejects.toMatchObject({
      result: {
        status: "error",
        errorCode: "VALIDATION_ERROR",
        fieldErrors: { contactName: ["Contact name is required"] },
      },
    });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse(
        {
          status: "fail",
          data: {
            code: "TOO_MANY_ACTIVE_HOLDS",
            message: "Too many active holds",
          },
        },
        429,
      ),
    );
    await expect(createBookingHoldLive(baseInput)).rejects.toMatchObject({
      result: {
        status: "error",
        errorCode: "TOO_MANY_ACTIVE_HOLDS",
      },
    });
  });

  it("surfaces PACKAGE_INACTIVE and PACKAGE_NOT_FOUND as package errors instead of generic vehicle unavailable", async () => {
    for (const [status, code] of [
      [409, "PACKAGE_INACTIVE"],
      [404, "PACKAGE_NOT_FOUND"],
    ] as const) {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        jsonResponse({ status: "fail", data: { code, message: code } }, status),
      );
      const reval = await revalidateBookingLive(baseInput);
      expect(reval).toEqual({
        status: "error",
        errorCode: code,
      });
      expect(mapBookingErrorCode(code, labels)).toBe(
        labels.errors.packageUnavailable,
      );

      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        jsonResponse({ status: "fail", data: { code, message: code } }, status),
      );
      await expect(createBookingHoldLive(baseInput)).rejects.toMatchObject({
        result: {
          status: "error",
          errorCode: code,
        },
      });
    }
  });

  it("distinguishes 409 PAYMENT_IN_PROGRESS on release and sends X-Hold-Token on sync", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse(
        {
          status: "fail",
          data: { code: "PAYMENT_IN_PROGRESS", message: "In progress" },
        },
        409,
      ),
    );
    expect(await releaseBookingHoldLive("hld-1", "tok-1")).toBe(
      "payment_in_progress",
    );

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse(
        { status: "fail", data: { code: "HOLD_NOT_FOUND", message: "Gone" } },
        404,
      ),
    );
    expect(await releaseBookingHoldLive("hld-1", "tok-1")).toBe("ignored");

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse(
        { status: "fail", data: { code: "INTERNAL_ERROR", message: "Boom" } },
        500,
      ),
    );
    expect(await releaseBookingHoldLive("hld-1", "tok-1")).toBe("failed");

    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(
      new TypeError("Failed to fetch"),
    );
    expect(await releaseBookingHoldLive("hld-1", "tok-1")).toBe("failed");

    const syncFetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse({
        status: "success",
        data: {
          hold: {
            id: "hld-1",
            status: "active",
            expiresAt: "2028-07-10T10:12:00.000Z",
            expiresInMs: 120_000,
          },
        },
      }),
    );
    const synced = await syncBookingHoldLive("hld-1", "guest-tok");
    expect(synced).toEqual({
      status: "active",
      expiresAt: Date.parse("2028-07-10T10:12:00.000Z"),
    });
    const syncCall = syncFetchSpy.mock.calls.at(-1);
    expect((syncCall?.[1]?.headers as Headers).get("X-Hold-Token")).toBe(
      "guest-tok",
    );

    // Verify ApiClientError non-network 4xx is still mapped cleanly (sanity check).
    expect(
      new ApiClientError({
        statusCode: 404,
        code: "HOLD_NOT_FOUND",
        message: "Missing",
      }).code,
    ).toBe("HOLD_NOT_FOUND");
  });

  it("omits simulateOutcome from payment payload when simulation is disabled in production", async () => {
    vi.stubEnv("NEXT_PUBLIC_ENABLE_PAYMENT_SIMULATION", "");
    vi.stubEnv("NODE_ENV", "production");
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse(
        {
          status: "fail",
          data: { code: "PAYMENT_FAILED", message: "Declined" },
        },
        402,
      ),
    );

    await submitBookingPaymentLive({
      holdId: "hld-prod-1",
      idempotencyKey: "pay-key-prod-12345",
      outcome: "failure",
    });

    const sentBody = JSON.parse(
      String(fetchSpy.mock.calls[0]?.[1]?.body ?? "{}"),
    ) as Record<string, unknown>;
    expect(sentBody).not.toHaveProperty("simulateOutcome");
  });

  it("maps current backend booking-search validation wording onto Step 1 trip issues", () => {
    expect(
      mapTripFieldErrors({
        pickupLocation: ["Pickup location is required"],
        dropoffLocation: [
          "Dropoff location is required for pointToPoint bookings",
        ],
      }),
    ).toEqual({ pickup: "required", destination: "required" });
    expect(
      mapTripFieldErrors({
        dropoffLocation: ["Pickup and dropoff locations must be different"],
      }),
    ).toEqual({ destination: "sameLocation" });
    expect(
      mapTripFieldErrors({
        scheduledAt: ["scheduledAt must not be in the past"],
      }),
    ).toEqual({ time: "scheduleInPast" });
    expect(
      mapTripFieldErrors({
        scheduledAt: ["scheduledAt is required for scheduled bookings"],
      }),
    ).toEqual({ date: "required" });
    expect(
      mapTripFieldErrors({
        scheduledAt: ["scheduledAt must be a valid date and time"],
      }),
    ).toEqual({ date: "invalidSchedule" });
    expect(
      mapTripFieldErrors({
        passengers: ["Passengers must be a whole number"],
      }),
    ).toEqual({ passengers: "passengerCount" });
    expect(
      mapTripFieldErrors({
        passengers: ["At least 1 passenger is required"],
      }),
    ).toEqual({ passengers: "passengerCount" });
    expect(
      mapTripFieldErrors({
        passengers: ["Passengers cannot exceed 50"],
      }),
    ).toEqual({ passengers: "maxPassengersExceeded" });
    expect(
      mapTripFieldErrors({
        luggage: ["Luggage must be a whole number"],
      }),
    ).toEqual({ luggage: "count" });
    expect(
      mapTripFieldErrors({
        luggage: ["Luggage cannot exceed 50"],
      }),
    ).toEqual({ luggage: "maxLuggageExceeded" });
    expect(
      mapTripFieldErrors({
        hours: ["Positive integer hours is required for hourly bookings"],
      }),
    ).toEqual({ hours: "positive" });
    expect(
      mapTripFieldErrors({
        hours: ["Hours cannot exceed 72"],
      }),
    ).toEqual({ hours: "hoursTooLong" });
    expect(
      mapTripFieldErrors({
        pickupLocation: ["Pickup location is too long"],
        dropoffLocation: ["Dropoff location is too long"],
      }),
    ).toEqual({ pickup: "locationTooLong", destination: "locationTooLong" });
  });

  it("preserves booking search VALIDATION_ERROR field errors and error code for the journey", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse(
        {
          status: "fail",
          data: {
            code: "VALIDATION_ERROR",
            message: "Request validation failed",
            fields: {
              dropoffLocation: [
                "Pickup and dropoff locations must be different",
              ],
              scheduledAt: ["scheduledAt must not be in the past"],
            },
          },
        },
        400,
      ),
    );

    const result = await searchBookingVehiclesLive(
      {
        service: "pointToPoint",
        timing: "scheduled",
        pickup: "Cairo Airport",
        destination: "cairo airport",
        hours: null,
        date: "2028-07-10",
        time: "12:00",
        passengers: 1,
        luggage: 0,
      },
      "en",
    );
    expect(result).toEqual({
      status: "error",
      code: "SERVICE_UNAVAILABLE",
      errorCode: "VALIDATION_ERROR",
      fieldErrors: {
        dropoffLocation: ["Pickup and dropoff locations must be different"],
        scheduledAt: ["scheduledAt must not be in the past"],
      },
    });
  });

  it("buildCreateHoldPayload always uses the signed-in customer account email and keeps guest emails editable", () => {
    const customerPayload = buildCreateHoldPayload({
      ...baseInput,
      access: { kind: "customer", email: "Account@Example.com" },
      details: { ...baseInput.details, email: "tampered@example.com" },
    });
    expect(customerPayload.contactEmail).toBe("account@example.com");

    const guestPayload = buildCreateHoldPayload({
      ...baseInput,
      access: { kind: "guest" },
      details: { ...baseInput.details, email: "Guest@Example.com" },
    });
    expect(guestPayload.contactEmail).toBe("guest@example.com");
  });

  it("sends the customer account email in the live hold request body even when details.email differs", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse(
        {
          status: "success",
          data: {
            hold: {
              id: "hld-account",
              scope: "personal",
              organizationId: null,
              status: "active",
              expiresAt: "2028-07-10T12:10:00.000Z",
              expiresInMs: 600000,
              quotedFareCents: 12000,
              currency: "USD",
              pricingKind: "customQuote",
              vehicleClass: {
                id: "cls-1",
                slug: "executive-sedan",
                nameEn: "Executive Sedan",
                nameAr: "سيدان تنفيذية",
                nameFr: "Berline exécutive",
              },
              vehicleModel: null,
            },
            guestHoldToken: null,
          },
        },
        201,
      ),
    );

    await createBookingHoldLive({
      ...baseInput,
      access: { kind: "customer", email: "Account@Example.com" },
      details: { ...baseInput.details, email: "tampered@example.com" },
    });

    const sentBody = JSON.parse(
      String(fetchSpy.mock.calls[0]?.[1]?.body ?? "{}"),
    ) as Record<string, unknown>;
    expect(sentBody.contactEmail).toBe("account@example.com");
  });

  it("buildCreateHoldPayload enforces locked customer fullName, phone, and email while keeping unlocked phone-less customer values editable", () => {
    const lockedPayload = buildCreateHoldPayload({
      ...baseInput,
      access: {
        kind: "customer",
        email: "Account@Example.com",
        fullName: "Layla Mansour",
        phone: "+201001112201",
      },
      details: {
        ...baseInput.details,
        name: "Tampered Name",
        phone: "+201099999999",
        email: "tampered@example.com",
      },
    });
    expect(lockedPayload.contactName).toBe("Layla Mansour");
    expect(lockedPayload.contactPhone).toBe("+201001112201");
    expect(lockedPayload.contactEmail).toBe("account@example.com");
    expect(lockedPayload.passengerName).toBe("Layla Mansour");

    const phoneLessPayload = buildCreateHoldPayload({
      ...baseInput,
      access: {
        kind: "customer",
        email: "google@example.com",
        fullName: "Google User",
        phone: null,
      },
      details: {
        ...baseInput.details,
        name: "Ignored Name",
        phone: "+201005551234",
        email: "ignored@example.com",
      },
    });
    expect(phoneLessPayload.contactName).toBe("Google User");
    expect(phoneLessPayload.contactPhone).toBe("+201005551234");
    expect(phoneLessPayload.contactEmail).toBe("google@example.com");
  });

  it("restoreBookingHoldLive restores active, expired, released, not_found, consumed, and network_error without sending X-Hold-Token", async () => {
    const futureIso = new Date(Date.now() + 8 * 60 * 1000).toISOString();
    const fullHoldDto = {
      id: "hld-restore-1",
      scope: "corporate",
      organizationId: "org-1",
      status: "active",
      service: "pointToPoint",
      timing: "scheduled",
      pickupLocation: "Cairo Airport",
      dropoffLocation: "Four Seasons",
      hours: null,
      scheduledAt: "2028-07-10T09:00:00.000Z",
      passengers: 2,
      luggage: 1,
      pricingKind: "customQuote",
      packageId: null,
      quotedFareCents: 18500,
      currency: "USD",
      contactName: "Layla Mansour",
      contactEmail: "layla@nukhba.example",
      contactPhone: "+201001112201",
      passengerName: "Tarek El-Masry",
      passengerPhone: "+201005551234",
      isAirportPickup: true,
      flightNumber: "MS123",
      expiresAt: futureIso,
      expiresInMs: 480000,
      vehicleClass: {
        id: "cls-suv",
        slug: "executive-suv",
        nameEn: "Executive SUV",
        nameAr: "دفع رباعي تنفيذية",
        nameFr: "SUV exécutif",
      },
      vehicleModel: {
        id: "mdl-v",
        slug: "mercedes-v-class",
        displayName: "Mercedes-Benz V-Class",
        priceDeltaCents: 2000,
      },
      createdAt: "2028-07-01T10:00:00.000Z",
    };

    // 1. Active hold
    const activeSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        jsonResponse({ status: "success", data: { hold: fullHoldDto } }),
      );
    const active = await restoreBookingHoldLive("hld-restore-1", "ar");
    expect(active.status).toBe("active");
    if (active.status === "active") {
      expect(active.hold.holdId).toBe("hld-restore-1");
      expect(active.hold.guestHoldToken).toBeNull();
      expect(active.hold.scope).toBe("corporate");
      expect(active.snapshot.quote.className).toBe("دفع رباعي تنفيذية");
      expect(active.snapshot.details).toMatchObject({
        name: "Layla Mansour",
        other: true,
        passengerName: "Tarek El-Masry",
        passengerPhone: "+201005551234",
        airport: true,
        flight: "MS123",
      });
    }
    const headers = activeSpy.mock.calls[0]?.[1]?.headers as Headers;
    expect(headers?.get("X-Hold-Token")).toBeNull();

    // 2. Expired hold returns snapshot
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse({
        status: "success",
        data: { hold: { ...fullHoldDto, status: "expired" } },
      }),
    );
    const expired = await restoreBookingHoldLive("hld-restore-1", "en");
    expect(expired.status).toBe("expired");
    if (expired.status === "expired") {
      expect(expired.snapshot?.trip.pickup).toBe("Cairo Airport");
    }

    // 3. Released hold returns snapshot
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse({
        status: "success",
        data: { hold: { ...fullHoldDto, status: "released" } },
      }),
    );
    const released = await restoreBookingHoldLive("hld-restore-1", "en");
    expect(released.status).toBe("released");

    // 4. Consumed hold
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse({
        status: "success",
        data: { hold: { ...fullHoldDto, status: "consumed" } },
      }),
    );
    expect(await restoreBookingHoldLive("hld-restore-1", "en")).toEqual({
      status: "consumed",
    });

    // 5. 404 not_found
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse(
        {
          status: "fail",
          data: { code: "HOLD_NOT_FOUND", message: "Missing" },
        },
        404,
      ),
    );
    expect(await restoreBookingHoldLive("hld-missing", "en")).toEqual({
      status: "not_found",
    });

    // 6. Network error
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(
      new TypeError("Network down"),
    );
    expect(await restoreBookingHoldLive("hld-net", "en")).toEqual({
      status: "network_error",
      errorCode: "NETWORK_ERROR",
    });
  });
});
