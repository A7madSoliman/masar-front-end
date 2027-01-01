// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BOOKING_DRAFT_INLINE_SCRIPT,
  BOOKING_DRAFT_STORAGE_KEY,
  BOOKING_DRAFT_TTL_MS,
  BOOKING_DRAFT_VERSION,
  PERSISTED_BOOKING_STEPS,
  clearBookingDraft,
  isEmptyBookingDraft,
  loadBookingDraft,
  parseBookingDraft,
  peekBookingDraftStep,
  saveBookingDraft,
} from "./draft-storage";
import { initialJourney } from "./journey-types";

const sampleTrip = {
  ...initialJourney.draft.trip,
  pickup: "Cairo International Airport",
  destination: "Four Seasons Nile Plaza",
  date: "2028-07-10",
  time: "12:00",
  passengers: "2",
  luggage: "1",
};

const sampleVehicle = {
  kind: "model" as const,
  classId: "executive-sedan" as const,
  modelId: "mercedes-e-class",
};

afterEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  delete document.documentElement.dataset.bookingDraftStep;
  vi.restoreAllMocks();
});

describe("draft-storage (non-PII sessionStorage)", () => {
  it("saves and reloads strictly non-PII booking draft fields across widened steps", () => {
    const nowMs = Date.parse("2028-07-01T10:00:00.000Z");
    const saved = saveBookingDraft({
      ownerUserId: "usr_123",
      step: "payment",
      trip: sampleTrip,
      packageId: "pyramids",
      vehicle: sampleVehicle,
      bookingForOther: true,
      accessKind: "customer",
      activeHold: {
        holdId: "hld_001",
        expiresAt: "2028-07-01T10:10:00.000Z",
      },
      nowMs,
    });
    expect(saved).toBe(true);
    expect(window.localStorage.length).toBe(0);

    const raw = window.sessionStorage.getItem(BOOKING_DRAFT_STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(peekBookingDraftStep(nowMs + 1000)).toBe("payment");

    const loaded = loadBookingDraft(nowMs + 1000);
    expect(loaded).toEqual({
      version: BOOKING_DRAFT_VERSION,
      savedAt: nowMs,
      ownerUserId: "usr_123",
      step: "payment",
      trip: sampleTrip,
      packageId: "pyramids",
      vehicle: sampleVehicle,
      bookingForOther: true,
      accessKind: "customer",
      activeHold: {
        holdId: "hld_001",
        expiresAt: "2028-07-01T10:10:00.000Z",
      },
    });
  });

  it.each(["trip", "vehicle", "gateway", "details", "review"] as const)(
    "preserves valid step %s when prerequisite invariants hold",
    (step) => {
      const nowMs = Date.parse("2028-07-01T10:00:00.000Z");
      saveBookingDraft({
        ownerUserId: null,
        step,
        trip: sampleTrip,
        vehicle: step === "trip" ? undefined : sampleVehicle,
        accessKind: step === "details" || step === "review" ? "guest" : null,
        nowMs,
      });
      expect(loadBookingDraft(nowMs)?.step).toBe(step);
      expect(window.localStorage.length).toBe(0);
    },
  );

  it("enforces prerequisite invariants by clamping invalid/past trip, missing vehicle, missing access, and missing authenticated hold", () => {
    const nowMs = Date.parse("2028-07-01T10:00:00.000Z");

    // Past Cairo pickup date clamps back to trip and drops vehicle/activeHold
    saveBookingDraft({
      ownerUserId: "usr_1",
      step: "payment",
      trip: { ...sampleTrip, date: "2020-01-01" },
      vehicle: sampleVehicle,
      accessKind: "customer",
      activeHold: {
        holdId: "hld_past",
        expiresAt: "2028-07-01T10:10:00.000Z",
      },
      nowMs,
    });
    const clampedPast = loadBookingDraft(nowMs);
    expect(clampedPast?.step).toBe("trip");
    expect(clampedPast?.vehicle).toBeUndefined();
    expect(clampedPast?.activeHold).toBeNull();

    // Missing selected vehicle clamps gateway/details/review/payment to vehicle
    for (const step of ["gateway", "details", "review", "payment"] as const) {
      saveBookingDraft({
        ownerUserId: "usr_1",
        step,
        trip: sampleTrip,
        accessKind: "customer",
        activeHold: {
          holdId: "hld_noveh",
          expiresAt: "2028-07-01T10:10:00.000Z",
        },
        nowMs,
      });
      const loaded = loadBookingDraft(nowMs);
      expect(loaded?.step).toBe("vehicle");
      expect(loaded?.activeHold).toBeNull();
    }

    // Unauthenticated details/review without guest accessKind clamps to gateway
    saveBookingDraft({
      ownerUserId: null,
      step: "details",
      trip: sampleTrip,
      vehicle: sampleVehicle,
      accessKind: null,
      nowMs,
    });
    expect(loadBookingDraft(nowMs)?.step).toBe("gateway");

    // Authenticated payment without activeHold clamps to review
    saveBookingDraft({
      ownerUserId: "usr_1",
      step: "payment",
      trip: sampleTrip,
      vehicle: sampleVehicle,
      accessKind: "customer",
      activeHold: null,
      nowMs,
    });
    expect(loadBookingDraft(nowMs)?.step).toBe("review");

    // Guest payment never persists activeHold (activeHold stripped to null) while preserving step="payment" for fallback notice
    saveBookingDraft({
      ownerUserId: null,
      step: "payment",
      trip: sampleTrip,
      vehicle: sampleVehicle,
      accessKind: "guest",
      activeHold: {
        holdId: "hld_should_drop",
        expiresAt: "2028-07-01T10:10:00.000Z",
      },
      nowMs,
    });
    const guestPayment = loadBookingDraft(nowMs);
    expect(guestPayment?.step).toBe("payment");
    expect(guestPayment?.activeHold).toBeNull();
  });

  it("clears draft and dataset when saving at confirmation step", () => {
    const nowMs = Date.parse("2028-07-01T10:00:00.000Z");
    document.documentElement.dataset.bookingDraftStep = "payment";
    saveBookingDraft({
      ownerUserId: null,
      step: "vehicle",
      trip: sampleTrip,
      nowMs,
    });
    expect(
      window.sessionStorage.getItem(BOOKING_DRAFT_STORAGE_KEY),
    ).not.toBeNull();

    saveBookingDraft({
      ownerUserId: null,
      step: "confirmation",
      trip: sampleTrip,
      nowMs,
    });
    expect(window.sessionStorage.getItem(BOOKING_DRAFT_STORAGE_KEY)).toBeNull();
    expect(document.documentElement.dataset.bookingDraftStep).toBeUndefined();
  });

  it("rejects and clears expired drafts past the 30-minute TTL", () => {
    const nowMs = Date.parse("2028-07-01T10:00:00.000Z");
    saveBookingDraft({
      ownerUserId: null,
      step: "trip",
      trip: sampleTrip,
      nowMs,
    });

    expect(loadBookingDraft(nowMs + BOOKING_DRAFT_TTL_MS)).not.toBeNull();
    expect(loadBookingDraft(nowMs + BOOKING_DRAFT_TTL_MS + 1)).toBeNull();
    expect(window.sessionStorage.getItem(BOOKING_DRAFT_STORAGE_KEY)).toBeNull();
  });

  it("rejects malformed JSON, version mismatches, and confirmation payloads", () => {
    const nowMs = Date.parse("2028-07-01T10:00:00.000Z");
    window.sessionStorage.setItem(BOOKING_DRAFT_STORAGE_KEY, "{not-json");
    expect(loadBookingDraft(nowMs)).toBeNull();
    expect(window.sessionStorage.getItem(BOOKING_DRAFT_STORAGE_KEY)).toBeNull();

    window.sessionStorage.setItem(
      BOOKING_DRAFT_STORAGE_KEY,
      JSON.stringify({
        version: 999,
        savedAt: nowMs,
        ownerUserId: null,
        step: "trip",
        trip: sampleTrip,
      }),
    );
    expect(loadBookingDraft(nowMs)).toBeNull();
    expect(window.sessionStorage.getItem(BOOKING_DRAFT_STORAGE_KEY)).toBeNull();

    expect(
      parseBookingDraft(
        {
          version: BOOKING_DRAFT_VERSION,
          savedAt: nowMs,
          ownerUserId: null,
          step: "confirmation",
          trip: sampleTrip,
        },
        nowMs,
      ),
    ).toBeNull();
  });

  it.each([
    "details",
    "access",
    "hold",
    "guestHoldToken",
    "holdToken",
    "token",
    "revalidation",
    "payment",
    "cardLast4",
    "cardBrand",
    "confirmation",
    "reference",
    "receiptReference",
    "name",
    "fullName",
    "email",
    "phone",
    "passengerName",
    "passengerPhone",
    "flight",
    "flightNumber",
    "organizationId",
    "organizationName",
    "quote",
  ])("rejects and clears payloads containing forbidden key %s", (key) => {
    const nowMs = Date.parse("2028-07-01T10:00:00.000Z");
    window.sessionStorage.setItem(
      BOOKING_DRAFT_STORAGE_KEY,
      JSON.stringify({
        version: BOOKING_DRAFT_VERSION,
        savedAt: nowMs,
        ownerUserId: null,
        step: "vehicle",
        trip: sampleTrip,
        [key]: "sensitive",
      }),
    );
    expect(loadBookingDraft(nowMs)).toBeNull();
    expect(window.sessionStorage.getItem(BOOKING_DRAFT_STORAGE_KEY)).toBeNull();
  });

  it("rejects and clears drafts if guestHoldToken is nested inside activeHold", () => {
    const nowMs = Date.parse("2028-07-01T10:00:00.000Z");
    window.sessionStorage.setItem(
      BOOKING_DRAFT_STORAGE_KEY,
      JSON.stringify({
        version: BOOKING_DRAFT_VERSION,
        savedAt: nowMs,
        ownerUserId: "usr_1",
        step: "payment",
        trip: sampleTrip,
        vehicle: sampleVehicle,
        accessKind: "customer",
        activeHold: {
          holdId: "hld_1",
          expiresAt: "2028-07-01T10:10:00.000Z",
          guestHoldToken: "secret-guest-token",
        },
      }),
    );
    expect(loadBookingDraft(nowMs)).toBeNull();
    expect(window.sessionStorage.getItem(BOOKING_DRAFT_STORAGE_KEY)).toBeNull();
  });

  it("drops model selection when timing is onDemand", () => {
    const nowMs = Date.parse("2028-07-01T10:00:00.000Z");
    saveBookingDraft({
      ownerUserId: null,
      step: "vehicle",
      trip: { ...sampleTrip, timing: "onDemand" },
      vehicle: sampleVehicle,
      nowMs,
    });
    expect(loadBookingDraft(nowMs)?.vehicle).toBeUndefined();
  });

  it("inline pre-hydration script sets dataset.bookingDraftStep for valid drafts and deletes it when absent/expired/invalid", () => {
    const runInlineScript = new Function(BOOKING_DRAFT_INLINE_SCRIPT);
    const nowMs = Date.now();

    for (const step of PERSISTED_BOOKING_STEPS) {
      window.sessionStorage.setItem(
        BOOKING_DRAFT_STORAGE_KEY,
        JSON.stringify({
          version: 1,
          savedAt: nowMs,
          step,
        }),
      );
      runInlineScript();
      expect(document.documentElement.dataset.bookingDraftStep).toBe(step);
    }

    // Expired draft deletes dataset
    window.sessionStorage.setItem(
      BOOKING_DRAFT_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        savedAt: nowMs - BOOKING_DRAFT_TTL_MS - 10_000,
        step: "details",
      }),
    );
    runInlineScript();
    expect(document.documentElement.dataset.bookingDraftStep).toBeUndefined();

    // Invalid step or confirmation deletes dataset
    document.documentElement.dataset.bookingDraftStep = "review";
    window.sessionStorage.setItem(
      BOOKING_DRAFT_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        savedAt: nowMs,
        step: "confirmation",
      }),
    );
    runInlineScript();
    expect(document.documentElement.dataset.bookingDraftStep).toBeUndefined();

    // Malformed JSON deletes dataset
    document.documentElement.dataset.bookingDraftStep = "payment";
    window.sessionStorage.setItem(BOOKING_DRAFT_STORAGE_KEY, "{broken");
    runInlineScript();
    expect(document.documentElement.dataset.bookingDraftStep).toBeUndefined();

    // Absent storage entry deletes dataset
    document.documentElement.dataset.bookingDraftStep = "vehicle";
    window.sessionStorage.removeItem(BOOKING_DRAFT_STORAGE_KEY);
    runInlineScript();
    expect(document.documentElement.dataset.bookingDraftStep).toBeUndefined();
  });

  it("handles throwing sessionStorage cleanly without throwing", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("QuotaExceeded / SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceeded / SecurityError");
    });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("QuotaExceeded / SecurityError");
    });

    expect(
      saveBookingDraft({
        ownerUserId: null,
        step: "trip",
        trip: sampleTrip,
      }),
    ).toBe(false);
    expect(loadBookingDraft()).toBeNull();
    expect(() => clearBookingDraft()).not.toThrow();
  });

  it("detects empty drafts accurately", () => {
    expect(isEmptyBookingDraft(initialJourney.draft.trip)).toBe(true);
    expect(
      isEmptyBookingDraft({
        ...initialJourney.draft.trip,
        pickup: "   ",
        destination: "\t ",
      }),
    ).toBe(true);
    expect(
      isEmptyBookingDraft({
        ...initialJourney.draft.trip,
        service: "pointToPoint",
        hours: "4",
      }),
    ).toBe(true);
    expect(
      isEmptyBookingDraft({
        ...initialJourney.draft.trip,
        service: "hourly",
        hours: "4",
      }),
    ).toBe(false);
    expect(isEmptyBookingDraft(initialJourney.draft.trip, "pyramids")).toBe(
      false,
    );
    expect(isEmptyBookingDraft(sampleTrip)).toBe(false);
  });

  it("clears existing draft and dataset when saving an empty Step 1 draft (including whitespace-only or stale hidden hours)", () => {
    const nowMs = Date.parse("2028-07-01T10:00:00.000Z");
    const emptyVariants = [
      initialJourney.draft.trip,
      {
        ...initialJourney.draft.trip,
        pickup: "   ",
        destination: "  ",
      },
      {
        ...initialJourney.draft.trip,
        service: "pointToPoint" as const,
        hours: "5",
      },
    ];

    for (const emptyTrip of emptyVariants) {
      saveBookingDraft({
        ownerUserId: null,
        step: "trip",
        trip: sampleTrip,
        nowMs,
      });
      document.documentElement.dataset.bookingDraftStep = "trip";
      expect(
        window.sessionStorage.getItem(BOOKING_DRAFT_STORAGE_KEY),
      ).not.toBeNull();

      const saved = saveBookingDraft({
        ownerUserId: null,
        step: "trip",
        trip: emptyTrip,
        nowMs: nowMs + 1000,
      });

      expect(saved).toBe(false);
      expect(
        window.sessionStorage.getItem(BOOKING_DRAFT_STORAGE_KEY),
      ).toBeNull();
      expect(document.documentElement.dataset.bookingDraftStep).toBeUndefined();
    }
  });
});
