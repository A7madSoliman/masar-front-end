// @vitest-environment jsdom
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import {
  clearBookingDraft,
  loadBookingDraft,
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
};

vi.mock("@/features/auth", () => ({
  useOptionalAuthSession: () => mockSession,
}));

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

afterEach(() => {
  window.sessionStorage.clear();
  clearBookingHandoff();
  mockSession.status = "unauthenticated";
  mockSession.user = null;
  vi.restoreAllMocks();
});

describe("useBookingJourney draft persistence", () => {
  it("clamps a stored step past vehicle back to vehicle and triggers fresh live vehicle search", async () => {
    const searchVehicles = vi.fn(instantSearch);
    saveBookingDraft({
      ownerUserId: null,
      step: "review",
      trip: validTrip,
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
      expect(result.current.step).toBe("vehicle");
    });
    expect(result.current.trip).toEqual(validTrip);
    await waitFor(() => {
      expect(searchVehicles).toHaveBeenCalledTimes(1);
    });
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

  it("waits until session is no longer loading before restoring a user-owned draft", async () => {
    mockSession.status = "loading";
    mockSession.user = null;
    saveBookingDraft({
      ownerUserId: "usr_1",
      step: "vehicle",
      trip: validTrip,
    });
    const searchVehicles = vi.fn(instantSearch);

    const { result, rerender } = renderHook(() =>
      useBookingJourney({
        labels,
        packageLabels,
        fleetCapacity: testFleetCapacity,
        capacityLoading: false,
        searchVehicles,
      }),
    );

    // Still loading: draft is NOT discarded and NOT restored yet
    expect(result.current.step).toBe("trip");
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
      expect(result.current.step).toBe("vehicle");
    });
    expect(result.current.trip.pickup).toBe(validTrip.pickup);
    await waitFor(() => {
      expect(searchVehicles).toHaveBeenCalledTimes(1);
    });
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
});
