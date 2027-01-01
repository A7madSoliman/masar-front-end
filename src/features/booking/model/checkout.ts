import type { Access, Details } from "./identity";
import type { PackageId } from "./handoff";
import type { Trip } from "./trip";
import {
  buildVehicleSearchQuery,
  evaluateSimulatedVehicleSearch,
  type VehicleQuote,
  type VehicleSelection,
} from "./vehicle-search";

/**
 * Isolated, deterministic checkout simulations that mirror future REST contracts.
 * These functions never collect real payment details and perform no network I/O.
 * Any real implementation would replace these boundaries behind the same inputs
 * and result shapes.
 */

export const SIMULATED_HOLD_DURATION_MS = 10 * 60 * 1000;
export const SIMULATED_LOW_TIME_WARNING_MS = 60 * 1000;
export const SIMULATED_PRICE_INCREASE = 25;
export const SIMULATED_PRICE_DECREASE = 15;

export const SIMULATED_TRIGGERS = {
  priceChange: "SIMULATE_PRICE_CHANGE",
  priceDrop: "SIMULATE_PRICE_DROP",
  noAvailability: "NO_AVAILABILITY",
  error: "SIMULATE_ERROR",
} as const;

const DEFAULT_DELAY_MS = 250;
let holdSequence = 0;
let referenceSequence = 0;

export interface CheckoutSimulationOptions {
  delayMs?: number;
  now?: () => number;
  holdDurationMs?: number;
}

export interface BookingSelectionInput {
  trip: Trip;
  packageId?: PackageId;
  vehicle: VehicleSelection;
  quote: VehicleQuote;
  details?: Details;
}

/** Future `POST /api/bookings/revalidate` request body. Read-only. */
export type RevalidateBookingInput = BookingSelectionInput;

/** `POST /api/v1/booking/holds` input model. */
export interface CreateBookingHoldInput extends BookingSelectionInput {
  access?: Access;
  details: Details;
  expectedTotal: number;
  scope?: "personal" | "corporate";
  organizationId?: string | null;
}

export type RevalidationResult =
  | { status: "valid"; quote: VehicleQuote }
  | {
      status: "priceChanged";
      previousQuote: VehicleQuote;
      updatedQuote: VehicleQuote;
    }
  | { status: "unavailable" }
  | {
      status: "error";
      errorCode?: string;
      fieldErrors?: Record<string, string[] | undefined>;
    };

export interface BookingHold {
  readonly holdId: string;
  readonly quote: VehicleQuote;
  /** Epoch milliseconds derived from the server or simulated clock. */
  readonly expiresAt: number;
  readonly guestHoldToken?: string | null;
  readonly quotedFareCents?: number;
  readonly scope?: "personal" | "corporate";
  readonly organizationId?: string | null;
}

export type SimulatedPaymentOutcome = "success" | "failure" | "cancellation";

/** `POST /api/v1/booking/payments` input model. */
export interface SubmitSimulatedPaymentInput {
  holdId: string;
  idempotencyKey: string;
  outcome: SimulatedPaymentOutcome;
  guestHoldToken?: string | null;
  paymentMethod?: {
    type: "card";
    brand?: "visa" | "mastercard" | "amex" | "card";
    last4: string;
  };
}

export interface ConfirmedBooking {
  readonly bookingReference: string;
  readonly receiptReference?: string;
  readonly confirmedAt: string;
  readonly trip: Readonly<Trip>;
  readonly packageId?: PackageId;
  readonly vehicle: Readonly<VehicleSelection>;
  readonly passenger: Readonly<Details>;
  readonly quote: Readonly<VehicleQuote>;
  readonly fareCents?: number;
  readonly scope?: "personal" | "corporate";
  readonly organizationName?: string | null;
  readonly cardBrand?: string | null;
  readonly cardLast4?: string | null;
  readonly access?: Readonly<Access>;
  readonly paymentStatus: "paid";
}

export type SimulatedPaymentResult =
  | { status: "paid"; booking: ConfirmedBooking }
  | {
      status: "pending";
      errorCode?: string;
      reconciliationRequired?: boolean;
    }
  | {
      status: "failed";
      errorCode?: string;
      isNetworkError?: boolean;
      fieldErrors?: Record<string, string[] | undefined>;
    }
  | { status: "cancelled"; errorCode?: string }
  | { status: "expired"; errorCode?: string };

export class BookingHoldRejectedError extends Error {
  readonly result: Exclude<RevalidationResult, { status: "valid" }>;

  constructor(result: Exclude<RevalidationResult, { status: "valid" }>) {
    super(`Simulated booking hold rejected: ${result.status}`);
    this.name = "BookingHoldRejectedError";
    this.result = result;
  }
}

export type RevalidateBookingService = (
  input: RevalidateBookingInput,
  options?: CheckoutSimulationOptions,
) => Promise<RevalidationResult>;

export type CreateBookingHoldService = (
  input: CreateBookingHoldInput,
  options?: CheckoutSimulationOptions,
) => Promise<BookingHold>;

export type SubmitSimulatedPaymentService = (
  input: SubmitSimulatedPaymentInput,
  options?: CheckoutSimulationOptions,
) => Promise<SimulatedPaymentResult>;

export type ReleaseBookingHoldResult =
  "released" | "payment_in_progress" | "ignored" | "failed" | void;

export type ReleaseBookingHoldService = (
  holdId: string,
  guestHoldToken?: string | null,
  options?: { keepalive?: boolean },
) => Promise<ReleaseBookingHoldResult> | ReleaseBookingHoldResult;

export interface SyncedBookingHold {
  status: "active" | "expired" | "released" | "consumed";
  expiresAt: number;
}

export type SyncBookingHoldService = (
  holdId: string,
  guestHoldToken?: string | null,
) => Promise<SyncedBookingHold | null>;

export interface RestoredHoldSnapshot {
  trip: Trip;
  packageId?: PackageId;
  vehicle: VehicleSelection;
  quote: VehicleQuote;
  details: Details;
  scope: "personal" | "corporate";
  organizationId: string | null;
}

export type RestoreBookingHoldResult =
  | {
      status: "active";
      hold: BookingHold;
      snapshot: RestoredHoldSnapshot;
    }
  | {
      status: "expired" | "released";
      snapshot?: RestoredHoldSnapshot;
    }
  | {
      status: "not_found";
    }
  | {
      status: "consumed";
    }
  | {
      status: "network_error";
      errorCode?: string;
    };

export type RestoreBookingHoldService = (
  holdId: string,
  locale?: "ar" | "en" | "fr",
  signal?: AbortSignal,
) => Promise<RestoreBookingHoldResult>;

function delay(ms: number): Promise<void> {
  return ms > 0
    ? new Promise((resolve) => setTimeout(resolve, ms))
    : Promise.resolve();
}

function cloneAndFreeze<T>(value: T): Readonly<T> {
  if (Array.isArray(value)) {
    return Object.freeze(
      value.map((item) => cloneAndFreeze(item)),
    ) as unknown as Readonly<T>;
  }
  if (value !== null && typeof value === "object") {
    const copy: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      copy[key] = cloneAndFreeze(item);
    }
    return Object.freeze(copy) as Readonly<T>;
  }
  return value as Readonly<T>;
}

function quoteMatches(left: VehicleQuote, right: VehicleQuote) {
  return (
    left.classId === right.classId &&
    left.modelId === right.modelId &&
    left.modelName === right.modelName &&
    left.amount === right.amount &&
    left.currency === right.currency &&
    left.pricingKind === right.pricingKind
  );
}

function triggerText(input: RevalidateBookingInput): string {
  const { trip, details } = input;
  return [
    trip.pickup,
    trip.destination,
    details?.name,
    details?.email,
    details?.phone,
    details?.passengerName,
    details?.passengerPhone,
    details?.flight,
  ]
    .filter(Boolean)
    .join(" ")
    .toUpperCase();
}

function resolveBaseQuote(input: RevalidateBookingInput): VehicleQuote | null {
  const search = evaluateSimulatedVehicleSearch(
    buildVehicleSearchQuery(input.trip, input.packageId),
  );
  if (search.status !== "ready") return null;
  const vehicleClass = search.classes.find(
    (item) => item.id === input.vehicle.classId,
  );
  if (
    !vehicleClass ||
    !vehicleClass.available ||
    !vehicleClass.eligibleForCapacity
  ) {
    return null;
  }
  const selection = input.vehicle;
  if (selection.kind === "class") {
    return {
      classId: selection.classId,
      amount: vehicleClass.amount,
      currency: vehicleClass.currency,
      pricingKind: vehicleClass.pricingKind,
    };
  }
  const model = vehicleClass.models.find(
    (item) => item.id === selection.modelId,
  );
  if (!model || !model.available) return null;
  return {
    classId: selection.classId,
    modelId: model.id,
    modelName: model.name,
    amount: model.amount,
    currency: vehicleClass.currency,
    pricingKind: vehicleClass.pricingKind,
  };
}

function evaluateRevalidation(
  input: RevalidateBookingInput,
): RevalidationResult {
  const text = triggerText(input);
  if (text.includes(SIMULATED_TRIGGERS.error)) {
    return { status: "error" };
  }
  if (text.includes(SIMULATED_TRIGGERS.noAvailability)) {
    return { status: "unavailable" };
  }
  const baseQuote = resolveBaseQuote(input);
  if (!baseQuote) return { status: "unavailable" };

  let currentAmount = baseQuote.amount;
  if (text.includes(SIMULATED_TRIGGERS.priceChange)) {
    currentAmount = baseQuote.amount + SIMULATED_PRICE_INCREASE;
  } else if (text.includes(SIMULATED_TRIGGERS.priceDrop)) {
    currentAmount = Math.max(1, baseQuote.amount - SIMULATED_PRICE_DECREASE);
  }

  const currentQuote: VehicleQuote = {
    ...baseQuote,
    amount: currentAmount,
  };
  if (!quoteMatches(input.quote, currentQuote)) {
    return {
      status: "priceChanged",
      previousQuote: input.quote,
      updatedQuote: currentQuote,
    };
  }
  return { status: "valid", quote: currentQuote };
}

/** Simulated read-only quote and availability check. */
export async function revalidateBookingQuote(
  input: RevalidateBookingInput,
  options?: CheckoutSimulationOptions,
): Promise<RevalidationResult> {
  await delay(options?.delayMs ?? DEFAULT_DELAY_MS);
  return evaluateRevalidation(input);
}

interface StoredHold {
  holdId: string;
  quote: VehicleQuote;
  expiresAt: number;
  status: "active" | "expired" | "consumed";
  snapshot: {
    trip: Trip;
    packageId?: PackageId;
    vehicle: VehicleSelection;
    passenger: Details;
    quote: VehicleQuote;
    access?: Access;
  };
  idempotencyKey?: string;
  confirmation?: ConfirmedBooking;
}

const holds = new Map<string, StoredHold>();
const paymentsByKey = new Map<string, ConfirmedBooking>();

function nextHoldId(): string {
  holdSequence += 1;
  return `HLD-${holdSequence.toString().padStart(6, "0")}`;
}

function createBookingReference(now: number): string {
  referenceSequence += 1;
  const stamp = new Date(now).toISOString().slice(0, 10).replaceAll("-", "");
  return `MSR-${stamp}-${referenceSequence.toString().padStart(4, "0")}`;
}

/**
 * Simulated atomic revalidate + hold creation.
 * Future `POST /api/bookings/holds`. Rejects with a typed result on drift.
 */
export async function createBookingHold(
  input: CreateBookingHoldInput,
  options?: CheckoutSimulationOptions,
): Promise<BookingHold> {
  await delay(options?.delayMs ?? DEFAULT_DELAY_MS);
  const result = evaluateRevalidation(input);
  if (result.status !== "valid") {
    throw new BookingHoldRejectedError(result);
  }
  if (input.expectedTotal !== result.quote.amount) {
    throw new BookingHoldRejectedError({
      status: "priceChanged",
      previousQuote: { ...result.quote, amount: input.expectedTotal },
      updatedQuote: result.quote,
    });
  }

  const now = (options?.now ?? Date.now)();
  const holdId = nextHoldId();
  const expiresAt =
    now + (options?.holdDurationMs ?? SIMULATED_HOLD_DURATION_MS);
  const frozenQuote = cloneAndFreeze(result.quote);
  const snapshot: StoredHold["snapshot"] = cloneAndFreeze({
    trip: input.trip,
    ...(input.packageId ? { packageId: input.packageId } : {}),
    vehicle: input.vehicle,
    passenger: input.details,
    quote: result.quote,
    ...(input.access ? { access: input.access } : {}),
  }) as StoredHold["snapshot"];

  holds.set(holdId, {
    holdId,
    quote: frozenQuote,
    expiresAt,
    status: "active",
    snapshot,
  });

  return Object.freeze({
    holdId,
    quote: frozenQuote,
    expiresAt,
  });
}

/**
 * Releases an active simulated hold when the customer edits the draft.
 * Future `DELETE /api/bookings/holds/:holdId`.
 */
export function releaseSimulatedHold(holdId: string): void {
  const record = holds.get(holdId);
  if (!record || record.status !== "active") return;
  holds.delete(holdId);
}

/**
 * Simulated full-payment submission against an active hold.
 * Future `POST /api/bookings/holds/:holdId/pay`.
 */
export async function submitSimulatedPayment(
  input: SubmitSimulatedPaymentInput,
  options?: CheckoutSimulationOptions,
): Promise<SimulatedPaymentResult> {
  const clock = options?.now ?? Date.now;
  const submittedAt = clock();
  const paymentKey = `${input.holdId}:${input.idempotencyKey}`;
  const cached = paymentsByKey.get(paymentKey);
  let confirmedRecord: StoredHold | undefined;
  let failed: "expired" | "failed" | "cancelled" | undefined;

  if (!cached) {
    const record = holds.get(input.holdId);
    if (!record) {
      failed = "expired";
    } else if (record.status === "consumed") {
      if (
        record.confirmation &&
        record.idempotencyKey === input.idempotencyKey
      ) {
        paymentsByKey.set(paymentKey, record.confirmation);
        confirmedRecord = record;
      } else {
        failed = "failed";
      }
    } else if (record.status === "expired" || submittedAt >= record.expiresAt) {
      record.status = "expired";
      failed = "expired";
    } else if (input.outcome === "failure") {
      failed = "failed";
    } else if (input.outcome === "cancellation") {
      failed = "cancelled";
    } else {
      confirmedRecord = record;
    }
  }

  await delay(options?.delayMs ?? DEFAULT_DELAY_MS);

  if (cached) return { status: "paid", booking: cached };
  if (failed) return { status: failed };
  const record = confirmedRecord;
  if (!record) return { status: "failed" };
  if (record.confirmation) {
    return { status: "paid", booking: record.confirmation };
  }

  const confirmedAtMs = clock();
  const confirmation = cloneAndFreeze<ConfirmedBooking>({
    bookingReference: createBookingReference(confirmedAtMs),
    confirmedAt: new Date(confirmedAtMs).toISOString(),
    trip: record.snapshot.trip,
    ...(record.snapshot.packageId
      ? { packageId: record.snapshot.packageId }
      : {}),
    vehicle: record.snapshot.vehicle,
    passenger: record.snapshot.passenger,
    quote: record.snapshot.quote,
    ...(record.snapshot.access ? { access: record.snapshot.access } : {}),
    paymentStatus: "paid",
  });
  record.status = "consumed";
  record.idempotencyKey = input.idempotencyKey;
  record.confirmation = confirmation;
  paymentsByKey.set(paymentKey, confirmation);
  return { status: "paid", booking: confirmation };
}
