// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BOOKING_DRAFT_STORAGE_KEY,
  BOOKING_DRAFT_TTL_MS,
  BOOKING_DRAFT_VERSION,
  clearBookingDraft,
  isEmptyBookingDraft,
  loadBookingDraft,
  parseBookingDraft,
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

afterEach(() => {
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe("draft-storage (non-PII sessionStorage)", () => {
  it("saves and reloads strictly non-PII booking draft fields", () => {
    const nowMs = 1_800_000_000_000;
    const saved = saveBookingDraft({
      ownerUserId: "usr_123",
      step: "vehicle",
      trip: sampleTrip,
      packageId: "pyramids",
      vehicle: {
        kind: "model",
        classId: "executive-sedan",
        modelId: "mercedes-e-class",
      },
      nowMs,
    });
    expect(saved).toBe(true);
    expect(window.localStorage.length).toBe(0);

    const raw = window.sessionStorage.getItem(BOOKING_DRAFT_STORAGE_KEY);
    expect(raw).not.toBeNull();
    const loaded = loadBookingDraft(nowMs + 1000);
    expect(loaded).toEqual({
      version: BOOKING_DRAFT_VERSION,
      savedAt: nowMs,
      ownerUserId: "usr_123",
      step: "vehicle",
      trip: sampleTrip,
      packageId: "pyramids",
      vehicle: {
        kind: "model",
        classId: "executive-sedan",
        modelId: "mercedes-e-class",
      },
    });
  });

  it.each(["gateway", "details", "review", "payment"] as const)(
    "clamps step %s down to vehicle on save and load",
    (step) => {
      const nowMs = 1_800_000_000_000;
      saveBookingDraft({
        ownerUserId: null,
        step,
        trip: sampleTrip,
        nowMs,
      });
      expect(loadBookingDraft(nowMs)?.step).toBe("vehicle");
    },
  );

  it("clears draft when saving at confirmation step", () => {
    const nowMs = 1_800_000_000_000;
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
  });

  it("rejects and clears expired drafts past the 30-minute TTL", () => {
    const nowMs = 1_800_000_000_000;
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
    const nowMs = 1_800_000_000_000;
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
    "revalidation",
    "payment",
    "cardLast4",
    "confirmation",
    "reference",
    "name",
    "email",
    "phone",
    "passengerName",
    "passengerPhone",
    "organizationId",
    "organizationName",
    "quote",
  ])("rejects and clears payloads containing forbidden key %s", (key) => {
    const nowMs = 1_800_000_000_000;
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

  it("drops model selection when timing is onDemand", () => {
    const nowMs = 1_800_000_000_000;
    saveBookingDraft({
      ownerUserId: null,
      step: "vehicle",
      trip: { ...sampleTrip, timing: "onDemand" },
      vehicle: {
        kind: "model",
        classId: "executive-sedan",
        modelId: "mercedes-e-class",
      },
      nowMs,
    });
    expect(loadBookingDraft(nowMs)?.vehicle).toBeUndefined();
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
    expect(isEmptyBookingDraft(initialJourney.draft.trip, "pyramids")).toBe(
      false,
    );
    expect(isEmptyBookingDraft(sampleTrip)).toBe(false);
  });
});
