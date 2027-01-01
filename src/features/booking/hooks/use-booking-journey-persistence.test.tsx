// @vitest-environment jsdom
import type * as AuthModule from "@/features/auth";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import type {
  RestoreBookingHoldService,
  RevalidateBookingService,
} from "../model/checkout";
import {
  BOOKING_DRAFT_STORAGE_KEY,
  clearBookingDraft,
  loadBookingDraft,
  peekBookingDraftStep,
  saveBookingDraft,
} from "../model/draft-storage";
import { clearBookingHandoff, stageBookingHandoff } from "../model/handoff";
import { initialJourney } from "../model/journey-types";
import { useBookingJourney } from "./use-booking-journey";
import {
  instantSearch,
  packageLabels,
  testFleetCapacity,
} from "../components/booking-journey.test-helpers";

const mockSession = {
  status: "unauthenticated" as
    "loading" | "authenticated" | "unauthenticated" | "error",
  user: null as {
    id: string;
    email: string;
    fullName: string;
    phone: string | null;
  } | null,
  memberships: [] as Array<{
    memberId: string;
    organizationId: string;
    organizationName: string;
    role: string;
    status: string;
    joinedAt: string;
  }>,
};

vi.mock("@/features/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof AuthModule>();
  return {
    ...actual,
    useOptionalAuthSession: () => mockSession,
  };
});

const labels = en.deferred.booking.journey;

const validTrip = {
  ...initialJourney.draft.trip,
  pickup: "Cairo International Airport",
  destination: "Four Seasons Nile Plaza",
  date: "2028-07-10",
  time: "12:00",
  passengers: "2",
  luggage: "1",
};

const validVehicle = {
  kind: "class" as const,
  classId: "executive-sedan" as const,
};

const validRevalidate: RevalidateBookingService = async (input) => ({
  status: "valid",
  quote: input.quote,
});

afterEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  delete document.documentElement.dataset.bookingDraftStep;
  clearBookingHandoff();
  mockSession.status = "unauthenticated";
  mockSession.user = null;
  mockSession.memberships = [];
  vi.restoreAllMocks();
});

describe("useBookingJourney exact step & hold persistence", () => {
  it("stays on details for signed-in self (auto-filled contact, no privacy notice) and signed-in other (privacy notice + empty passenger fields)", async () => {
    mockSession.status = "authenticated";
    mockSession.user = {
      id: "usr_1",
      email: "salma@example.com",
      fullName: "Salma Mansour",
      phone: "+201001234567",
    };

    // 1. Signed-in self on details
    saveBookingDraft({
      ownerUserId: "usr_1",
      step: "details",
      trip: validTrip,
      vehicle: validVehicle,
      accessKind: "customer",
      bookingForOther: false,
    });

    const selfHook = renderHook(() =>
      useBookingJourney({
        labels,
        packageLabels,
        fleetCapacity: testFleetCapacity,
        capacityLoading: false,
        searchVehicles: instantSearch,
      }),
    );

    await waitFor(() => {
      expect(selfHook.result.current.isRestoringDraft).toBe(false);
    });
    expect(selfHook.result.current.step).toBe("details");
    expect(selfHook.result.current.restoreNotice).toBeNull();
    expect(selfHook.result.current.details).toMatchObject({
      name: "Salma Mansour",
      phone: "+201001234567",
      email: "salma@example.com",
      other: false,
    });
    selfHook.unmount();

    // 2. Signed-in other on details
    saveBookingDraft({
      ownerUserId: "usr_1",
      step: "details",
      trip: validTrip,
      vehicle: validVehicle,
      accessKind: "customer",
      bookingForOther: true,
    });

    const otherHook = renderHook(() =>
      useBookingJourney({
        labels,
        packageLabels,
        fleetCapacity: testFleetCapacity,
        capacityLoading: false,
        searchVehicles: instantSearch,
      }),
    );

    await waitFor(() => {
      expect(otherHook.result.current.isRestoringDraft).toBe(false);
    });
    expect(otherHook.result.current.step).toBe("details");
    expect(otherHook.result.current.restoreNotice?.kind).toBe(
      "passengerPrivacy",
    );
    expect(otherHook.result.current.details).toMatchObject({
      name: "Salma Mansour",
      phone: "+201001234567",
      email: "salma@example.com",
      other: true,
      passengerName: "",
      passengerPhone: "",
    });
  });

  it("stays on details for guest with privacy notice and preserves bookingForOther with zero PII persisted", async () => {
    saveBookingDraft({
      ownerUserId: null,
      step: "details",
      trip: validTrip,
      vehicle: validVehicle,
      accessKind: "guest",
      bookingForOther: true,
    });

    const { result } = renderHook(() =>
      useBookingJourney({
        labels,
        packageLabels,
        fleetCapacity: testFleetCapacity,
        capacityLoading: false,
        searchVehicles: instantSearch,
      }),
    );

    await waitFor(() => {
      expect(result.current.isRestoringDraft).toBe(false);
    });
    expect(result.current.step).toBe("details");
    expect(result.current.access).toEqual({ kind: "guest" });
    expect(result.current.details?.other).toBe(true);
    expect(result.current.details?.name).toBe("");
    expect(result.current.restoreNotice?.kind).toBe("detailsPrivacy");
    expect(window.localStorage.length).toBe(0);
  });

  it("stays directly on review for signed-in self with complete valid account contact, and steps back one step to details for signed-in other or missing phone", async () => {
    mockSession.status = "authenticated";
    mockSession.user = {
      id: "usr_1",
      email: "salma@example.com",
      fullName: "Salma Mansour",
      phone: "+201001234567",
    };
    const revalidate = vi.fn(validRevalidate);

    // 1. Signed-in self -> stays directly on review
    saveBookingDraft({
      ownerUserId: "usr_1",
      step: "review",
      trip: validTrip,
      vehicle: validVehicle,
      accessKind: "customer",
      bookingForOther: false,
    });

    const selfReview = renderHook(() =>
      useBookingJourney({
        labels,
        packageLabels,
        fleetCapacity: testFleetCapacity,
        capacityLoading: false,
        searchVehicles: instantSearch,
        services: { revalidate },
      }),
    );

    await waitFor(() => {
      expect(selfReview.result.current.isRestoringDraft).toBe(false);
    });
    expect(selfReview.result.current.step).toBe("review");
    expect(selfReview.result.current.revalidation.status).toBe("valid");
    expect(selfReview.result.current.details).toMatchObject({
      name: "Salma Mansour",
      phone: "+201001234567",
      email: "salma@example.com",
      other: false,
    });
    expect(revalidate).toHaveBeenCalledTimes(1);
    selfReview.unmount();

    // 2. Signed-in other -> steps back cleanly one step to details (NOT vehicle)
    saveBookingDraft({
      ownerUserId: "usr_1",
      step: "review",
      trip: validTrip,
      vehicle: validVehicle,
      accessKind: "customer",
      bookingForOther: true,
    });

    const otherReview = renderHook(() =>
      useBookingJourney({
        labels,
        packageLabels,
        fleetCapacity: testFleetCapacity,
        capacityLoading: false,
        searchVehicles: instantSearch,
        services: { revalidate },
      }),
    );

    await waitFor(() => {
      expect(otherReview.result.current.isRestoringDraft).toBe(false);
    });
    expect(otherReview.result.current.step).toBe("details");
    expect(otherReview.result.current.details?.other).toBe(true);
    expect(otherReview.result.current.restoreNotice?.kind).toBe(
      "passengerPrivacy",
    );
    otherReview.unmount();

    // 3. Signed-in self with phone: null -> steps back cleanly one step to details
    mockSession.user = {
      id: "usr_1",
      email: "salma@example.com",
      fullName: "Salma Mansour",
      phone: null,
    };
    saveBookingDraft({
      ownerUserId: "usr_1",
      step: "review",
      trip: validTrip,
      vehicle: validVehicle,
      accessKind: "customer",
      bookingForOther: false,
    });

    const noPhoneReview = renderHook(() =>
      useBookingJourney({
        labels,
        packageLabels,
        fleetCapacity: testFleetCapacity,
        capacityLoading: false,
        searchVehicles: instantSearch,
        services: { revalidate },
      }),
    );

    await waitFor(() => {
      expect(noPhoneReview.result.current.isRestoringDraft).toBe(false);
    });
    expect(noPhoneReview.result.current.step).toBe("details");
    expect(noPhoneReview.result.current.restoreNotice?.kind).toBe(
      "detailsPrivacy",
    );
  });

  it("restores an active authenticated payment hold directly onto payment, and handles expired, 404, consumed, and guest payment reloads cleanly", async () => {
    mockSession.status = "authenticated";
    mockSession.user = {
      id: "usr_corp",
      email: "layla@nukhba.example",
      fullName: "Layla Mansour",
      phone: "+201001112201",
    };
    mockSession.memberships = [
      {
        memberId: "mem_1",
        organizationId: "org_1",
        organizationName: "Nukhba Executive Group",
        role: "admin",
        status: "active",
        joinedAt: "2026-11-01T09:00:00.000Z",
      },
    ];

    const futureExpires = Date.now() + 8 * 60 * 1000;
    const baseSnapshot = {
      trip: validTrip,
      vehicle: validVehicle,
      quote: {
        classId: "executive-sedan" as const,
        className: "Executive Sedan",
        amount: 120,
        fareCents: 12000,
        currency: "USD",
        pricingKind: "customQuote" as const,
      },
      details: {
        name: "Layla Mansour",
        phone: "+201001112201",
        email: "layla@nukhba.example",
        other: false,
        passengerName: "",
        passengerPhone: "",
        airport: true,
        flight: "MS123",
      },
      scope: "corporate" as const,
      organizationId: "org_1",
    };

    // 1. Active hold -> stays directly on payment with restored corporate scope & countdown
    const restoreActive = vi.fn<RestoreBookingHoldService>(async () => ({
      status: "active",
      hold: {
        holdId: "hld_active_1",
        quote: baseSnapshot.quote,
        expiresAt: futureExpires,
        guestHoldToken: null,
        quotedFareCents: 12000,
        scope: "corporate",
        organizationId: "org_1",
      },
      snapshot: baseSnapshot,
    }));
    saveBookingDraft({
      ownerUserId: "usr_corp",
      step: "payment",
      trip: validTrip,
      vehicle: validVehicle,
      accessKind: "customer",
      activeHold: {
        holdId: "hld_active_1",
        expiresAt: new Date(futureExpires).toISOString(),
      },
    });

    const activeHook = renderHook(() =>
      useBookingJourney({
        labels,
        packageLabels,
        fleetCapacity: testFleetCapacity,
        capacityLoading: false,
        searchVehicles: instantSearch,
        services: { restoreHold: restoreActive, revalidate: validRevalidate },
      }),
    );

    await waitFor(() => {
      expect(activeHook.result.current.isRestoringDraft).toBe(false);
    });
    expect(restoreActive).toHaveBeenCalledWith(
      "hld_active_1",
      "en",
      expect.any(AbortSignal),
    );
    expect(activeHook.result.current.step).toBe("payment");
    expect(activeHook.result.current.hold?.holdId).toBe("hld_active_1");
    expect(activeHook.result.current.hold?.expiresAt).toBe(futureExpires);
    expect(activeHook.result.current.corporate).toEqual({
      organizationId: "org_1",
      organizationName: "Nukhba Executive Group",
    });
    expect(activeHook.result.current.details?.flight).toBe("MS123");
    activeHook.unmount();

    // 2. Expired hold -> falls back to review with holdExpired notice
    const restoreExpired = vi.fn<RestoreBookingHoldService>(async () => ({
      status: "expired",
      snapshot: baseSnapshot,
    }));
    saveBookingDraft({
      ownerUserId: "usr_corp",
      step: "payment",
      trip: validTrip,
      vehicle: validVehicle,
      accessKind: "customer",
      activeHold: {
        holdId: "hld_exp_1",
        expiresAt: new Date(futureExpires).toISOString(),
      },
    });

    const expiredHook = renderHook(() =>
      useBookingJourney({
        labels,
        packageLabels,
        fleetCapacity: testFleetCapacity,
        capacityLoading: false,
        searchVehicles: instantSearch,
        services: { restoreHold: restoreExpired, revalidate: validRevalidate },
      }),
    );

    await waitFor(() => {
      expect(expiredHook.result.current.isRestoringDraft).toBe(false);
    });
    expect(expiredHook.result.current.step).toBe("review");
    expect(expiredHook.result.current.hold).toBeNull();
    expect(expiredHook.result.current.restoreNotice?.kind).toBe("holdExpired");
    expiredHook.unmount();

    // 3. 404 not_found hold -> falls back cleanly to review with holdNotFound notice
    const restoreMissing = vi.fn<RestoreBookingHoldService>(async () => ({
      status: "not_found",
    }));
    saveBookingDraft({
      ownerUserId: "usr_corp",
      step: "payment",
      trip: validTrip,
      vehicle: validVehicle,
      accessKind: "customer",
      activeHold: {
        holdId: "hld_404",
        expiresAt: new Date(futureExpires).toISOString(),
      },
    });

    const missingHook = renderHook(() =>
      useBookingJourney({
        labels,
        packageLabels,
        fleetCapacity: testFleetCapacity,
        capacityLoading: false,
        searchVehicles: instantSearch,
        services: { restoreHold: restoreMissing, revalidate: validRevalidate },
      }),
    );

    await waitFor(() => {
      expect(missingHook.result.current.isRestoringDraft).toBe(false);
    });
    expect(missingHook.result.current.step).toBe("review");
    expect(missingHook.result.current.restoreNotice?.kind).toBe("holdNotFound");
    missingHook.unmount();

    // 4. Consumed hold -> clears draft cleanly and surfaces holdAlreadyConsumed
    const restoreConsumed = vi.fn<RestoreBookingHoldService>(async () => ({
      status: "consumed",
    }));
    saveBookingDraft({
      ownerUserId: "usr_corp",
      step: "payment",
      trip: validTrip,
      vehicle: validVehicle,
      accessKind: "customer",
      activeHold: {
        holdId: "hld_consumed",
        expiresAt: new Date(futureExpires).toISOString(),
      },
    });

    const consumedHook = renderHook(() =>
      useBookingJourney({
        labels,
        packageLabels,
        fleetCapacity: testFleetCapacity,
        capacityLoading: false,
        searchVehicles: instantSearch,
        services: { restoreHold: restoreConsumed },
      }),
    );

    await waitFor(() => {
      expect(consumedHook.result.current.isRestoringDraft).toBe(false);
    });
    expect(consumedHook.result.current.step).toBe("trip");
    expect(consumedHook.result.current.restoreNotice?.kind).toBe(
      "holdAlreadyConsumed",
    );
    expect(loadBookingDraft()).toBeNull();
    consumedHook.unmount();

    // 5. Guest payment reload (no guestHoldToken stored) -> falls back cleanly to details with guestPaymentPrivacy notice
    mockSession.status = "unauthenticated";
    mockSession.user = null;
    mockSession.memberships = [];
    saveBookingDraft({
      ownerUserId: null,
      step: "payment",
      trip: validTrip,
      vehicle: validVehicle,
      accessKind: "guest",
      bookingForOther: false,
      activeHold: null,
    });

    const guestPaymentHook = renderHook(() =>
      useBookingJourney({
        labels,
        packageLabels,
        fleetCapacity: testFleetCapacity,
        capacityLoading: false,
        searchVehicles: instantSearch,
      }),
    );

    await waitFor(() => {
      expect(guestPaymentHook.result.current.isRestoringDraft).toBe(false);
    });
    expect(guestPaymentHook.result.current.step).toBe("details");
    expect(guestPaymentHook.result.current.restoreNotice?.kind).toBe(
      "guestPaymentPrivacy",
    );
  });

  it("keeps restored trip inputs editable and clamps to trip when scheduled date is in the past", async () => {
    const searchVehicles = vi.fn(instantSearch);
    const pastTrip = { ...validTrip, date: "2020-01-01" };
    saveBookingDraft({
      ownerUserId: null,
      step: "vehicle",
      trip: pastTrip,
    });

    const { result } = renderHook(() =>
      useBookingJourney({
        labels,
        packageLabels,
        fleetCapacity: testFleetCapacity,
        capacityLoading: false,
        searchVehicles,
      }),
    );

    await waitFor(() => {
      expect(result.current.trip.pickup).toBe(pastTrip.pickup);
    });
    expect(result.current.step).toBe("trip");
    expect(result.current.trip.date).toBe("2020-01-01");
    expect(searchVehicles).not.toHaveBeenCalled();
  });

  it("lets a fresh homepage handoff override any older stored draft", async () => {
    saveBookingDraft({
      ownerUserId: null,
      step: "vehicle",
      trip: validTrip,
    });
    stageBookingHandoff({
      kind: "search",
      trip: {
        service: "hourly",
        pickup: "Zamalek",
        hours: "4",
        date: "2028-08-12",
        time: "15:00",
      },
    });

    const { result } = renderHook(() =>
      useBookingJourney({
        labels,
        packageLabels,
        fleetCapacity: testFleetCapacity,
        capacityLoading: false,
        searchVehicles: instantSearch,
      }),
    );

    await waitFor(() => {
      expect(result.current.trip.pickup).toBe("Zamalek");
    });
    expect(result.current.step).toBe("trip");
    expect(result.current.trip.service).toBe("hourly");
    expect(result.current.trip.hours).toBe("4");
  });

  it("discards a stored draft when ownerUserId does not match the resolved user", async () => {
    mockSession.status = "unauthenticated";
    mockSession.user = null;
    saveBookingDraft({
      ownerUserId: "usr_other_person",
      step: "vehicle",
      trip: validTrip,
    });

    const { result } = renderHook(() =>
      useBookingJourney({
        labels,
        packageLabels,
        fleetCapacity: testFleetCapacity,
        capacityLoading: false,
        searchVehicles: instantSearch,
      }),
    );

    await waitFor(() => {
      expect(loadBookingDraft()).toBeNull();
    });
    expect(result.current.step).toBe("trip");
    expect(result.current.trip.pickup).toBe("");
  });

  it("waits until session is no longer loading before restoring a user-owned draft and explicitly releases active hold on sign-out", async () => {
    mockSession.status = "loading";
    mockSession.user = null;
    const futureExpires = Date.now() + 8 * 60 * 1000;
    const releaseHold = vi.fn().mockResolvedValue("released");
    const restoreHold = vi.fn<RestoreBookingHoldService>(async () => ({
      status: "active",
      hold: {
        holdId: "hld_signout_1",
        quote: {
          classId: "executive-sedan",
          amount: 120,
          currency: "USD",
          pricingKind: "customQuote",
        },
        expiresAt: futureExpires,
        guestHoldToken: null,
      },
      snapshot: {
        trip: validTrip,
        vehicle: validVehicle,
        quote: {
          classId: "executive-sedan",
          amount: 120,
          currency: "USD",
          pricingKind: "customQuote",
        },
        details: {
          name: "Test User",
          phone: "+201001234567",
          email: "user@example.com",
          other: false,
          passengerName: "",
          passengerPhone: "",
          airport: false,
          flight: "",
        },
        scope: "personal",
        organizationId: null,
      },
    }));
    saveBookingDraft({
      ownerUserId: "usr_1",
      step: "payment",
      trip: validTrip,
      vehicle: validVehicle,
      accessKind: "customer",
      activeHold: {
        holdId: "hld_signout_1",
        expiresAt: new Date(futureExpires).toISOString(),
      },
    });

    const { result, rerender } = renderHook(() =>
      useBookingJourney({
        labels,
        packageLabels,
        fleetCapacity: testFleetCapacity,
        capacityLoading: false,
        searchVehicles: instantSearch,
        services: { restoreHold, releaseHold },
      }),
    );

    // Still loading: isRestoringDraft stays true and draft is NOT discarded
    expect(result.current.isRestoringDraft).toBe(true);
    expect(result.current.restoringStep).toBe("payment");
    expect(loadBookingDraft()).not.toBeNull();

    mockSession.status = "authenticated";
    mockSession.user = {
      id: "usr_1",
      email: "user@example.com",
      fullName: "Test User",
      phone: "+201001234567",
    };
    rerender();

    await waitFor(() => {
      expect(result.current.isRestoringDraft).toBe(false);
    });
    expect(result.current.step).toBe("payment");

    // Signing out explicitly releases the active hold and clears draft
    mockSession.status = "unauthenticated";
    mockSession.user = null;
    rerender();

    await waitFor(() => {
      expect(releaseHold).toHaveBeenCalledWith("hld_signout_1", null, {
        keepalive: true,
      });
    });
    expect(loadBookingDraft()).toBeNull();
  });

  it("clears stored draft on newBooking reset", async () => {
    const { result } = renderHook(() =>
      useBookingJourney({
        labels,
        packageLabels,
        fleetCapacity: testFleetCapacity,
        capacityLoading: false,
        searchVehicles: instantSearch,
      }),
    );

    act(() => {
      result.current.dispatch({ type: "edit", changes: validTrip });
    });

    await waitFor(() => {
      expect(loadBookingDraft()?.trip.pickup).toBe(validTrip.pickup);
    });

    act(() => {
      result.current.dispatch({ type: "newBooking" });
    });

    expect(loadBookingDraft()).toBeNull();
    clearBookingDraft();
  });

  it("clears stored draft when Step 1 fields are cleared back to defaults (single-shot and char-by-char) so remount starts empty", async () => {
    // 1. Single-shot clear across pickup, destination, and passengers
    const first = renderHook(() =>
      useBookingJourney({
        labels,
        packageLabels,
        fleetCapacity: testFleetCapacity,
        capacityLoading: false,
        searchVehicles: instantSearch,
      }),
    );

    act(() => {
      first.result.current.dispatch({
        type: "edit",
        changes: {
          pickup: "Cairo International Airport",
          destination: "Four Seasons Nile Plaza",
          passengers: "3",
        },
      });
    });

    await waitFor(() => {
      expect(loadBookingDraft()?.trip.pickup).toBe(
        "Cairo International Airport",
      );
    });
    document.documentElement.dataset.bookingDraftStep = "trip";

    act(() => {
      first.result.current.dispatch({
        type: "edit",
        changes: {
          pickup: "",
          destination: "",
          passengers: "1",
        },
      });
    });

    await waitFor(() => {
      expect(loadBookingDraft()).toBeNull();
    });
    expect(peekBookingDraftStep()).toBeNull();
    expect(window.sessionStorage.getItem(BOOKING_DRAFT_STORAGE_KEY)).toBeNull();
    expect(document.documentElement.dataset.bookingDraftStep).toBeUndefined();
    first.unmount();

    const remountedAfterSingleShot = renderHook(() =>
      useBookingJourney({
        labels,
        packageLabels,
        fleetCapacity: testFleetCapacity,
        capacityLoading: false,
        searchVehicles: instantSearch,
      }),
    );
    expect(remountedAfterSingleShot.result.current.isRestoringDraft).toBe(
      false,
    );
    expect(remountedAfterSingleShot.result.current.step).toBe("trip");
    expect(remountedAfterSingleShot.result.current.trip).toEqual(
      initialJourney.draft.trip,
    );

    // 2. Character-by-character backspace down to empty string
    act(() => {
      remountedAfterSingleShot.result.current.dispatch({
        type: "edit",
        changes: { pickup: "Cairo" },
      });
    });
    await waitFor(() => {
      expect(loadBookingDraft()?.trip.pickup).toBe("Cairo");
    });
    document.documentElement.dataset.bookingDraftStep = "trip";

    for (const partial of ["Cair", "Cai", "Ca", "C"]) {
      act(() => {
        remountedAfterSingleShot.result.current.dispatch({
          type: "edit",
          changes: { pickup: partial },
        });
      });
      await waitFor(() => {
        expect(loadBookingDraft()?.trip.pickup).toBe(partial);
      });
    }

    act(() => {
      remountedAfterSingleShot.result.current.dispatch({
        type: "edit",
        changes: { pickup: "" },
      });
    });

    await waitFor(() => {
      expect(loadBookingDraft()).toBeNull();
    });
    expect(peekBookingDraftStep()).toBeNull();
    expect(window.sessionStorage.getItem(BOOKING_DRAFT_STORAGE_KEY)).toBeNull();
    expect(document.documentElement.dataset.bookingDraftStep).toBeUndefined();
    remountedAfterSingleShot.unmount();

    const remountedAfterBackspace = renderHook(() =>
      useBookingJourney({
        labels,
        packageLabels,
        fleetCapacity: testFleetCapacity,
        capacityLoading: false,
        searchVehicles: instantSearch,
      }),
    );
    expect(remountedAfterBackspace.result.current.isRestoringDraft).toBe(false);
    expect(remountedAfterBackspace.result.current.step).toBe("trip");
    expect(remountedAfterBackspace.result.current.trip.pickup).toBe("");
  });

  it("clears a restored guest Step 1 draft when emptied even while sessionStatus is error", async () => {
    mockSession.status = "error";
    mockSession.user = null;
    saveBookingDraft({
      ownerUserId: null,
      step: "trip",
      trip: {
        ...initialJourney.draft.trip,
        pickup: "Cairo International Airport",
      },
    });
    document.documentElement.dataset.bookingDraftStep = "trip";

    const { result, unmount } = renderHook(() =>
      useBookingJourney({
        labels,
        packageLabels,
        fleetCapacity: testFleetCapacity,
        capacityLoading: false,
        searchVehicles: instantSearch,
      }),
    );

    await waitFor(() => {
      expect(result.current.isRestoringDraft).toBe(false);
    });
    expect(result.current.step).toBe("trip");
    expect(result.current.trip.pickup).toBe("Cairo International Airport");

    act(() => {
      result.current.dispatch({
        type: "edit",
        changes: { pickup: "" },
      });
    });

    await waitFor(() => {
      expect(loadBookingDraft()).toBeNull();
    });
    expect(peekBookingDraftStep()).toBeNull();
    expect(document.documentElement.dataset.bookingDraftStep).toBeUndefined();
    unmount();

    const remounted = renderHook(() =>
      useBookingJourney({
        labels,
        packageLabels,
        fleetCapacity: testFleetCapacity,
        capacityLoading: false,
        searchVehicles: instantSearch,
      }),
    );
    expect(remounted.result.current.isRestoringDraft).toBe(false);
    expect(remounted.result.current.trip.pickup).toBe("");
  });
});
