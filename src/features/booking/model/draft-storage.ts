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
const MAX_TRIP_FIELD_LENGTH = 500;

export type PersistedBookingStep = "trip" | "vehicle";

/**
 * Strictly non-PII booking draft stored in `window.sessionStorage` only.
 * Never persists contact/passenger details, holds, tokens, payment fields,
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
}

export interface SaveBookingDraftInput {
  ownerUserId: string | null;
  step: Step;
  trip: Trip;
  packageId?: PackageId;
  vehicle?: VehicleSelection;
  nowMs?: number;
}

const VALID_SERVICES = new Set<Service>(["pointToPoint", "hourly"]);
const VALID_TIMINGS = new Set<Timing>(["scheduled", "onDemand"]);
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
const FORBIDDEN_PII_KEYS = new Set([
  "details",
  "access",
  "hold",
  "guestHoldToken",
  "revalidation",
  "payment",
  "cardLast4",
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

function clampPersistedStep(step: unknown): PersistedBookingStep | null {
  if (step === "trip") {
    return "trip";
  }
  if (
    step === "vehicle" ||
    step === "gateway" ||
    step === "details" ||
    step === "review" ||
    step === "payment"
  ) {
    return "vehicle";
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
): VehicleSelection | undefined {
  if (raw === undefined) {
    return undefined;
  }
  if (!isPlainRecord(raw)) {
    return undefined;
  }
  for (const key of Object.keys(raw)) {
    if (FORBIDDEN_PII_KEYS.has(key) || !ALLOWED_VEHICLE_KEYS.has(key)) {
      return undefined;
    }
  }
  const { kind, classId, modelId } = raw;
  if (
    typeof classId !== "string" ||
    !VALID_CLASS_IDS.has(classId as VehicleClassId)
  ) {
    return undefined;
  }
  if (kind === "class") {
    return { kind: "class", classId: classId as VehicleClassId };
  }
  if (kind === "model") {
    if (
      timing !== "scheduled" ||
      typeof modelId !== "string" ||
      !modelId.trim() ||
      modelId.length > MAX_MODEL_ID_LENGTH
    ) {
      return undefined;
    }
    return {
      kind: "model",
      classId: classId as VehicleClassId,
      modelId: modelId.trim(),
    };
  }
  return undefined;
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

function containsForbiddenKey(record: Record<string, unknown>): boolean {
  for (const key of Object.keys(record)) {
    if (FORBIDDEN_PII_KEYS.has(key)) {
      return true;
    }
  }
  return false;
}

/**
 * Checks whether a parsed object matches the strict non-PII draft schema,
 * enforces the 30-minute TTL, and clamps steps past `"vehicle"` back to `"vehicle"`.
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
  const step = clampPersistedStep(raw.step);
  if (!step) {
    return null;
  }
  const trip = sanitizeTrip(raw.trip);
  if (!trip) {
    return null;
  }
  const packageId = sanitizePackageId(raw.packageId);
  const vehicle = sanitizeVehicle(raw.vehicle, trip.timing);
  return {
    version: BOOKING_DRAFT_VERSION,
    savedAt: raw.savedAt,
    ownerUserId,
    step,
    trip,
    ...(packageId ? { packageId } : {}),
    ...(vehicle ? { vehicle } : {}),
  };
}

/**
 * Returns `true` when the trip has no meaningful user input or package context yet.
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
    trip.hours.trim() === "" &&
    trip.date.trim() === "" &&
    trip.time.trim() === "" &&
    trip.passengers.trim() === "1" &&
    trip.luggage.trim() === "0"
  );
}

/**
 * Saves only non-PII booking draft fields to `window.sessionStorage`.
 * Steps beyond `"vehicle"` are clamped to `"vehicle"`; `"confirmation"` clears
 * the stored draft instead of saving it.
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
  const clampedStep = clampPersistedStep(input.step);
  if (!clampedStep) {
    return false;
  }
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
  const packageId = sanitizePackageId(input.packageId);
  const vehicle =
    clampedStep === "vehicle"
      ? sanitizeVehicle(input.vehicle, trip.timing)
      : undefined;
  const ownerUserId =
    input.ownerUserId && input.ownerUserId.trim().length > 0
      ? input.ownerUserId.trim()
      : null;

  const payload: PersistedBookingDraft = {
    version: BOOKING_DRAFT_VERSION,
    savedAt: input.nowMs ?? Date.now(),
    ownerUserId,
    step: clampedStep,
    trip,
    ...(packageId ? { packageId } : {}),
    ...(vehicle ? { vehicle } : {}),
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
 * Removes any stored booking draft from `window.sessionStorage`.
 */
export function clearBookingDraft(): void {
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
