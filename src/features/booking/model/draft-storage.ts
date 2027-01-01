import { validateTripCore } from "./cairo-schedule";
import type { PackageId } from "./handoff";
import type { Step } from "./journey-types";
import type { Service, Timing, Trip } from "./trip";
import type { VehicleClassId, VehicleSelection } from "./vehicle-search";

export const BOOKING_DRAFT_STORAGE_KEY = "masar.booking.draft.v1";
export const BOOKING_DRAFT_VERSION = 1;
export const BOOKING_DRAFT_TTL_MS = 30 * 60 * 1000;
const MAX_FUTURE_SKEW_MS = 60 * 1000;
const MAX_PACKAGE_ID_LENGTH = 64;
const MAX_MODEL_ID_LENGTH = 80;
const MAX_HOLD_ID_LENGTH = 128;
const MAX_EXPIRES_AT_LENGTH = 64;
const MAX_TRIP_FIELD_LENGTH = 500;

export const PERSISTED_BOOKING_STEPS = [
  "trip",
  "vehicle",
  "gateway",
  "details",
  "review",
  "payment",
] as const;

export type PersistedBookingStep = (typeof PERSISTED_BOOKING_STEPS)[number];
export type PersistedAccessKind = "customer" | "guest";

/**
 * Non-PII hold resume pointer persisted ONLY for authenticated (`customer`)
 * sessions on the payment step. Never stores `guestHoldToken` or any PII.
 */
export interface PersistedActiveHold {
  holdId: string;
  expiresAt: string;
}

/**
 * Strictly non-PII booking draft stored in `window.sessionStorage` only.
 * Never persists contact/passenger details, guest hold tokens, payment fields,
 * booking references, quotes, or corporate organization identifiers.
 */
export interface PersistedBookingDraft {
  version: typeof BOOKING_DRAFT_VERSION;
  savedAt: number;
  ownerUserId: string | null;
  step: PersistedBookingStep;
  trip: Trip;
  packageId?: PackageId;
  vehicle?: VehicleSelection;
  bookingForOther?: boolean;
  accessKind?: PersistedAccessKind | null;
  activeHold?: PersistedActiveHold | null;
}

export interface SaveBookingDraftInput {
  ownerUserId: string | null;
  step: Step;
  trip: Trip;
  packageId?: PackageId;
  vehicle?: VehicleSelection;
  bookingForOther?: boolean;
  accessKind?: PersistedAccessKind | null;
  activeHold?: PersistedActiveHold | null;
  nowMs?: number;
}

/**
 * Hardcoded pre-hydration inline script (zero dynamic interpolation) that reads
 * the non-PII `masar.booking.draft.v1` entry from `sessionStorage` before first
 * paint, verifies version, non-expired `savedAt`, and valid step, and mirrors
 * `step` onto `document.documentElement.dataset.bookingDraftStep`.
 */
export const BOOKING_DRAFT_INLINE_SCRIPT =
  "(function(){try{var raw=window.sessionStorage.getItem('masar.booking.draft.v1');if(!raw){delete document.documentElement.dataset.bookingDraftStep;return;}var d=JSON.parse(raw);var now=Date.now();if(d&&typeof d==='object'&&d.version===1&&typeof d.savedAt==='number'&&isFinite(d.savedAt)&&d.savedAt>0&&d.savedAt<=now+60000&&now-d.savedAt<=1800000&&typeof d.step==='string'&&/^(?:trip|vehicle|gateway|details|review|payment)$/.test(d.step)){document.documentElement.dataset.bookingDraftStep=d.step;}else{delete document.documentElement.dataset.bookingDraftStep;}}catch(e){try{delete document.documentElement.dataset.bookingDraftStep;}catch(_){}}})();";

const VALID_STEPS = new Set<PersistedBookingStep>(PERSISTED_BOOKING_STEPS);
const VALID_SERVICES = new Set<Service>(["pointToPoint", "hourly"]);
const VALID_TIMINGS = new Set<Timing>(["scheduled", "onDemand"]);
const VALID_ACCESS_KINDS = new Set<PersistedAccessKind>(["customer", "guest"]);
const VALID_CLASS_IDS = new Set<VehicleClassId>([
  "executive-sedan",
  "luxury-sedan",
  "executive-suv",
]);
const ALLOWED_TOP_LEVEL_KEYS = new Set([
  "version",
  "savedAt",
  "ownerUserId",
  "step",
  "trip",
  "packageId",
  "vehicle",
  "bookingForOther",
  "accessKind",
  "activeHold",
]);
const ALLOWED_TRIP_KEYS = new Set([
  "service",
  "timing",
  "pickup",
  "destination",
  "hours",
  "date",
  "time",
  "passengers",
  "luggage",
]);
const ALLOWED_VEHICLE_KEYS = new Set(["kind", "classId", "modelId"]);
const ALLOWED_ACTIVE_HOLD_KEYS = new Set(["holdId", "expiresAt"]);
const FORBIDDEN_PII_KEYS = new Set([
  "details",
  "access",
  "hold",
  "guestHoldToken",
  "holdToken",
  "token",
  "revalidation",
  "payment",
  "paymentMethod",
  "cardLast4",
  "cardBrand",
  "idempotencyKey",
  "confirmation",
  "reference",
  "bookingReference",
  "receiptReference",
  "name",
  "fullName",
  "contactName",
  "email",
  "contactEmail",
  "phone",
  "contactPhone",
  "passengerName",
  "passengerPhone",
  "flight",
  "flightNumber",
  "password",
  "corporate",
  "organizationId",
  "organizationName",
  "quote",
]);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getSessionStorage(): Storage | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function containsForbiddenKey(record: Record<string, unknown>): boolean {
  for (const key of Object.keys(record)) {
    if (FORBIDDEN_PII_KEYS.has(key)) {
      return true;
    }
  }
  return false;
}

function parsePersistedStep(step: unknown): PersistedBookingStep | null {
  if (
    typeof step === "string" &&
    VALID_STEPS.has(step as PersistedBookingStep)
  ) {
    return step as PersistedBookingStep;
  }
  return null;
}

function sanitizeTrip(raw: unknown): Trip | null {
  if (!isPlainRecord(raw)) {
    return null;
  }
  for (const key of Object.keys(raw)) {
    if (FORBIDDEN_PII_KEYS.has(key) || !ALLOWED_TRIP_KEYS.has(key)) {
      return null;
    }
  }
  const {
    service,
    timing,
    pickup,
    destination,
    hours,
    date,
    time,
    passengers,
    luggage,
  } = raw;
  if (
    typeof service !== "string" ||
    !VALID_SERVICES.has(service as Service) ||
    typeof timing !== "string" ||
    !VALID_TIMINGS.has(timing as Timing)
  ) {
    return null;
  }
  const stringFields = [
    pickup,
    destination,
    hours,
    date,
    time,
    passengers,
    luggage,
  ];
  if (
    stringFields.some(
      (field) =>
        typeof field !== "string" || field.length > MAX_TRIP_FIELD_LENGTH,
    )
  ) {
    return null;
  }
  return {
    service: service as Service,
    timing: timing as Timing,
    pickup: pickup as string,
    destination: destination as string,
    hours: hours as string,
    date: date as string,
    time: time as string,
    passengers: passengers as string,
    luggage: luggage as string,
  };
}

function sanitizeVehicle(
  raw: unknown,
  timing: Timing,
): { ok: true; value: VehicleSelection | undefined } | { ok: false } {
  if (raw === undefined) {
    return { ok: true, value: undefined };
  }
  if (!isPlainRecord(raw)) {
    return { ok: true, value: undefined };
  }
  for (const key of Object.keys(raw)) {
    if (FORBIDDEN_PII_KEYS.has(key)) {
      return { ok: false };
    }
    if (!ALLOWED_VEHICLE_KEYS.has(key)) {
      return { ok: true, value: undefined };
    }
  }
  const { kind, classId, modelId } = raw;
  if (
    typeof classId !== "string" ||
    !VALID_CLASS_IDS.has(classId as VehicleClassId)
  ) {
    return { ok: true, value: undefined };
  }
  if (kind === "class") {
    return {
      ok: true,
      value: { kind: "class", classId: classId as VehicleClassId },
    };
  }
  if (kind === "model") {
    if (
      timing !== "scheduled" ||
      typeof modelId !== "string" ||
      !modelId.trim() ||
      modelId.length > MAX_MODEL_ID_LENGTH
    ) {
      return { ok: true, value: undefined };
    }
    return {
      ok: true,
      value: {
        kind: "model",
        classId: classId as VehicleClassId,
        modelId: modelId.trim(),
      },
    };
  }
  return { ok: true, value: undefined };
}

function sanitizePackageId(raw: unknown): PackageId | undefined {
  if (typeof raw !== "string") {
    return undefined;
  }
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_PACKAGE_ID_LENGTH) {
    return undefined;
  }
  return trimmed;
}

function sanitizeAccessKind(
  raw: unknown,
): { ok: true; value: PersistedAccessKind | null } | { ok: false } {
  if (raw === undefined || raw === null) {
    return { ok: true, value: null };
  }
  if (
    typeof raw === "string" &&
    VALID_ACCESS_KINDS.has(raw as PersistedAccessKind)
  ) {
    return { ok: true, value: raw as PersistedAccessKind };
  }
  return { ok: false };
}

function sanitizeActiveHold(
  raw: unknown,
  allowHold: boolean,
): { ok: true; value: PersistedActiveHold | null } | { ok: false } {
  if (raw === undefined || raw === null) {
    return { ok: true, value: null };
  }
  if (!isPlainRecord(raw)) {
    return { ok: false };
  }
  for (const key of Object.keys(raw)) {
    if (FORBIDDEN_PII_KEYS.has(key) || !ALLOWED_ACTIVE_HOLD_KEYS.has(key)) {
      return { ok: false };
    }
  }
  if (!allowHold) {
    // Guests may never persist or restore holds from sessionStorage.
    return { ok: true, value: null };
  }
  const { holdId, expiresAt } = raw;
  if (
    typeof holdId !== "string" ||
    !holdId.trim() ||
    holdId.trim().length > MAX_HOLD_ID_LENGTH ||
    typeof expiresAt !== "string" ||
    !expiresAt.trim() ||
    expiresAt.trim().length > MAX_EXPIRES_AT_LENGTH ||
    Number.isNaN(Date.parse(expiresAt.trim()))
  ) {
    return { ok: true, value: null };
  }
  return {
    ok: true,
    value: {
      holdId: holdId.trim(),
      expiresAt: expiresAt.trim(),
    },
  };
}

function enforceStepInvariants(input: {
  step: PersistedBookingStep;
  ownerUserId: string | null;
  trip: Trip;
  vehicle?: VehicleSelection;
  accessKind: PersistedAccessKind | null;
  activeHold: PersistedActiveHold | null;
  nowMs: number;
}): {
  step: PersistedBookingStep;
  vehicle?: VehicleSelection;
  accessKind: PersistedAccessKind | null;
  activeHold: PersistedActiveHold | null;
} {
  let step = input.step;
  const vehicle = input.vehicle;
  let accessKind = input.accessKind;
  let activeHold = input.activeHold;

  if (step !== "trip") {
    const tripErrors = validateTripCore(input.trip, input.nowMs);
    if (Object.keys(tripErrors).length > 0) {
      return {
        step: "trip",
        vehicle: undefined,
        accessKind,
        activeHold: null,
      };
    }
  }

  if (step === "trip") {
    return {
      step: "trip",
      vehicle: undefined,
      accessKind,
      activeHold: null,
    };
  }

  const requiresVehicle =
    step === "gateway" ||
    step === "details" ||
    step === "review" ||
    step === "payment";
  if (requiresVehicle && !vehicle) {
    step = "vehicle";
    activeHold = null;
  }

  if (step === "vehicle") {
    return {
      step: "vehicle",
      vehicle,
      accessKind,
      activeHold: null,
    };
  }

  // Authenticated drafts always belong to customer mode; unauthenticated drafts
  // cannot advance past gateway without explicit guest mode.
  if (input.ownerUserId !== null && accessKind === null) {
    accessKind = "customer";
  }

  const requiresAccess =
    step === "details" || step === "review" || step === "payment";
  if (requiresAccess && input.ownerUserId === null && accessKind !== "guest") {
    return {
      step: "gateway",
      vehicle,
      accessKind: null,
      activeHold: null,
    };
  }

  if (step !== "payment") {
    activeHold = null;
  } else if (input.ownerUserId !== null) {
    if (accessKind !== "customer" || !activeHold) {
      step = "review";
      activeHold = null;
    }
  } else {
    // Guest payment reloads never store a hold token; retain step="payment"
    // with activeHold=null so the hook can show the guest privacy notice while
    // falling back cleanly to details.
    activeHold = null;
  }

  return { step, vehicle, accessKind, activeHold };
}

/**
 * Checks whether a parsed object matches the strict non-PII draft schema,
 * enforces the 30-minute TTL, rejects any PII/token keys, and clamps steps
 * whose prerequisite invariants are not met.
 */
export function parseBookingDraft(
  raw: unknown,
  nowMs: number = Date.now(),
): PersistedBookingDraft | null {
  if (!isPlainRecord(raw)) {
    return null;
  }
  if (containsForbiddenKey(raw)) {
    return null;
  }
  for (const key of Object.keys(raw)) {
    if (!ALLOWED_TOP_LEVEL_KEYS.has(key)) {
      return null;
    }
  }
  if (raw.version !== BOOKING_DRAFT_VERSION) {
    return null;
  }
  if (
    typeof raw.savedAt !== "number" ||
    !Number.isFinite(raw.savedAt) ||
    raw.savedAt <= 0 ||
    raw.savedAt > nowMs + MAX_FUTURE_SKEW_MS ||
    nowMs - raw.savedAt > BOOKING_DRAFT_TTL_MS
  ) {
    return null;
  }
  let ownerUserId: string | null = null;
  if (raw.ownerUserId === null) {
    ownerUserId = null;
  } else if (
    typeof raw.ownerUserId === "string" &&
    raw.ownerUserId.trim().length > 0 &&
    raw.ownerUserId.trim().length <= 128
  ) {
    ownerUserId = raw.ownerUserId.trim();
  } else {
    return null;
  }
  const rawStep = parsePersistedStep(raw.step);
  if (!rawStep) {
    return null;
  }
  const trip = sanitizeTrip(raw.trip);
  if (!trip) {
    return null;
  }
  if (
    raw.bookingForOther !== undefined &&
    typeof raw.bookingForOther !== "boolean"
  ) {
    return null;
  }
  const bookingForOther = Boolean(raw.bookingForOther);
  const accessKindResult = sanitizeAccessKind(raw.accessKind);
  if (!accessKindResult.ok) {
    return null;
  }
  const vehicleResult = sanitizeVehicle(raw.vehicle, trip.timing);
  if (!vehicleResult.ok) {
    return null;
  }
  const allowHold =
    ownerUserId !== null && accessKindResult.value === "customer";
  const activeHoldResult = sanitizeActiveHold(raw.activeHold, allowHold);
  if (!activeHoldResult.ok) {
    return null;
  }

  const packageId = sanitizePackageId(raw.packageId);
  const normalized = enforceStepInvariants({
    step: rawStep,
    ownerUserId,
    trip,
    vehicle: vehicleResult.value,
    accessKind: accessKindResult.value,
    activeHold: activeHoldResult.value,
    nowMs,
  });

  return {
    version: BOOKING_DRAFT_VERSION,
    savedAt: raw.savedAt,
    ownerUserId,
    step: normalized.step,
    trip,
    ...(packageId ? { packageId } : {}),
    ...(normalized.vehicle ? { vehicle: normalized.vehicle } : {}),
    bookingForOther,
    accessKind: normalized.accessKind,
    activeHold: normalized.activeHold,
  };
}

/**
 * Returns `true` when the trip has no meaningful user input or package context yet.
 * Ignores inactive `hours` when `service === "pointToPoint"` so hidden stale hourly
 * values cannot keep an otherwise empty point-to-point draft alive.
 */
export function isEmptyBookingDraft(
  trip: Trip,
  packageId?: PackageId,
): boolean {
  if (packageId) {
    return false;
  }
  return (
    trip.service === "pointToPoint" &&
    trip.timing === "scheduled" &&
    trip.pickup.trim() === "" &&
    trip.destination.trim() === "" &&
    trip.date.trim() === "" &&
    trip.time.trim() === "" &&
    trip.passengers.trim() === "1" &&
    trip.luggage.trim() === "0"
  );
}

/**
 * Saves strictly non-PII booking draft fields to `window.sessionStorage`.
 * Never stores PII or `guestHoldToken`. `"confirmation"` and empty Step 1
 * drafts clear the draft.
 */
export function saveBookingDraft(input: SaveBookingDraftInput): boolean {
  const storage = getSessionStorage();
  if (!storage) {
    return false;
  }
  if (input.step === "confirmation") {
    clearBookingDraft();
    return false;
  }
  const rawStep = parsePersistedStep(input.step);
  if (!rawStep) {
    return false;
  }
  const nowMs = input.nowMs ?? Date.now();
  const trip = sanitizeTrip({
    service: input.trip.service,
    timing: input.trip.timing,
    pickup: input.trip.pickup,
    destination: input.trip.destination,
    hours: input.trip.hours,
    date: input.trip.date,
    time: input.trip.time,
    passengers: input.trip.passengers,
    luggage: input.trip.luggage,
  });
  if (!trip) {
    return false;
  }
  const ownerUserId =
    input.ownerUserId && input.ownerUserId.trim().length > 0
      ? input.ownerUserId.trim()
      : null;
  const packageId = sanitizePackageId(input.packageId);
  const bookingForOther = Boolean(input.bookingForOther);
  const accessKindResult = sanitizeAccessKind(input.accessKind);
  const accessKind = accessKindResult.ok ? accessKindResult.value : null;
  const vehicleResult = sanitizeVehicle(input.vehicle, trip.timing);
  const vehicle = vehicleResult.ok ? vehicleResult.value : undefined;
  const allowHold =
    ownerUserId !== null && accessKind === "customer" && rawStep === "payment";
  const activeHoldResult = sanitizeActiveHold(input.activeHold, allowHold);
  const activeHold = activeHoldResult.ok ? activeHoldResult.value : null;

  const normalized = enforceStepInvariants({
    step: rawStep,
    ownerUserId,
    trip,
    vehicle,
    accessKind,
    activeHold,
    nowMs,
  });

  if (normalized.step === "trip" && isEmptyBookingDraft(trip, packageId)) {
    clearBookingDraft();
    return false;
  }

  const payload: PersistedBookingDraft = {
    version: BOOKING_DRAFT_VERSION,
    savedAt: nowMs,
    ownerUserId,
    step: normalized.step,
    trip,
    ...(packageId ? { packageId } : {}),
    ...(normalized.vehicle ? { vehicle: normalized.vehicle } : {}),
    bookingForOther,
    accessKind: normalized.accessKind,
    activeHold: normalized.activeHold,
  };

  try {
    storage.setItem(BOOKING_DRAFT_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

/**
 * Loads and validates the non-PII booking draft from `window.sessionStorage`.
 * Removes malformed, expired, version-mismatched, or PII-contaminated payloads.
 */
export function loadBookingDraft(
  nowMs: number = Date.now(),
): PersistedBookingDraft | null {
  const storage = getSessionStorage();
  if (!storage) {
    return null;
  }
  let rawText: string | null = null;
  try {
    rawText = storage.getItem(BOOKING_DRAFT_STORAGE_KEY);
  } catch {
    return null;
  }
  if (!rawText) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(rawText);
    const draft = parseBookingDraft(parsed, nowMs);
    if (!draft) {
      clearBookingDraft();
      return null;
    }
    return draft;
  } catch {
    clearBookingDraft();
    return null;
  }
}

/**
 * Synchronously peeks the valid persisted booking step without mutating storage.
 * Safe for `useSyncExternalStore` client snapshots.
 */
export function peekBookingDraftStep(
  nowMs: number = Date.now(),
): PersistedBookingStep | null {
  const storage = getSessionStorage();
  if (!storage) {
    return null;
  }
  try {
    const rawText = storage.getItem(BOOKING_DRAFT_STORAGE_KEY);
    if (!rawText) {
      return null;
    }
    const parsed: unknown = JSON.parse(rawText);
    return parseBookingDraft(parsed, nowMs)?.step ?? null;
  } catch {
    return null;
  }
}

/**
 * Removes `data-booking-draft-step` from `<html>` once restoration settles.
 */
export function clearBookingDraftDataset(): void {
  if (typeof document === "undefined") {
    return;
  }
  const root = document.documentElement;
  if (!root) {
    return;
  }
  delete root.dataset.bookingDraftStep;
}

/**
 * Removes any stored booking draft from `window.sessionStorage` and clears
 * `data-booking-draft-step` from `<html>`.
 */
export function clearBookingDraft(): void {
  clearBookingDraftDataset();
  const storage = getSessionStorage();
  if (!storage) {
    return;
  }
  try {
    storage.removeItem(BOOKING_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage access errors in restricted browsing contexts.
  }
}
