import type { PackageId } from "./handoff";
import type { Service, Timing, Trip } from "./trip";

export type VehicleClassId =
  "executive-sedan" | "luxury-sedan" | "executive-suv";

export type PricingKind = "fixedPackage" | "customQuote";

export type VehicleSelection =
  | { kind: "class"; classId: VehicleClassId }
  | { kind: "model"; classId: VehicleClassId; modelId: string };

export interface VehicleQuote {
  classId: VehicleClassId;
  className?: string;
  modelId?: string;
  modelName?: string;
  amount: number;
  fareCents?: number;
  currency: string;
  pricingKind: PricingKind;
}

export interface SimulatedVehicleModel {
  id: string;
  name: string;
  available: boolean;
  /** Illustrative total amount in USD for this specific model. */
  amount: number;
  /** Authoritative server-calculated fare in integer USD cents. */
  fareCents?: number;
}

export interface SimulatedVehicleClass {
  id: VehicleClassId;
  imageSrc: string;
  maxPassengers: number;
  maxLuggage: number;
  available: boolean;
  availableUnits?: number;
  eligibleForCapacity: boolean;
  localizedName?: string;
  /** Illustrative total amount in USD for class-level assignment. */
  amount: number;
  /** Authoritative server-calculated fare in integer USD cents. */
  fareCents?: number;
  currency: string;
  pricingKind: PricingKind;
  /** Specific models are only selectable for scheduled trips. */
  models: SimulatedVehicleModel[];
}

export interface VehicleSearchQuery {
  service: Service;
  timing: Timing;
  pickup: string;
  destination: string;
  hours: number | null;
  date: string;
  time: string;
  passengers: number;
  luggage: number;
  packageId?: PackageId;
}

export type VehicleSearchResult =
  | {
      status: "ready";
      pricingKind: PricingKind;
      currency: string;
      classes: SimulatedVehicleClass[];
    }
  | {
      status: "empty";
      reason: "capacity" | "availability";
    }
  | {
      status: "error";
      code: "SERVICE_UNAVAILABLE";
      errorCode?: string;
      fieldErrors?: Record<string, string[] | undefined>;
    };

export type VehicleSearchService = (
  query: VehicleSearchQuery,
) => Promise<VehicleSearchResult>;

interface FleetClassSpec {
  id: VehicleClassId;
  imageSrc: string;
  maxPassengers: number;
  maxLuggage: number;
  basePointToPoint: number;
  hourlyRate: number;
  packageSupplement: number;
  models: readonly { id: string; name: string; supplement: number }[];
}

const SIMULATED_FLEET: readonly FleetClassSpec[] = [
  {
    id: "executive-sedan",
    imageSrc: "/images/marketing/cta-luxury-sedan.webp",
    maxPassengers: 3,
    maxLuggage: 2,
    basePointToPoint: 85,
    hourlyRate: 45,
    packageSupplement: 0,
    models: [
      { id: "mercedes-e-class", name: "Mercedes-Benz E-Class", supplement: 15 },
      { id: "bmw-5-series", name: "BMW 5 Series", supplement: 10 },
    ],
  },
  {
    id: "luxury-sedan",
    imageSrc: "/images/marketing/pillars-point.webp",
    maxPassengers: 3,
    maxLuggage: 3,
    basePointToPoint: 145,
    hourlyRate: 75,
    packageSupplement: 55,
    models: [
      { id: "mercedes-s-class", name: "Mercedes-Benz S-Class", supplement: 25 },
      { id: "bmw-7-series", name: "BMW 7 Series", supplement: 20 },
    ],
  },
  {
    id: "executive-suv",
    imageSrc: "/images/marketing/pillars-corporate.webp",
    maxPassengers: 6,
    maxLuggage: 5,
    basePointToPoint: 165,
    hourlyRate: 85,
    packageSupplement: 70,
    models: [
      { id: "mercedes-v-class", name: "Mercedes-Benz V-Class", supplement: 20 },
      { id: "cadillac-escalade", name: "Cadillac Escalade", supplement: 30 },
    ],
  },
];

/**
 * Explicitly illustrative, non-production fixed package base fares (USD).
 * Mirrors the homepage preview baseline while remaining clearly simulated.
 */
const SIMULATED_PACKAGE_BASE_FARE: Record<PackageId, number> = {
  pyramids: 120,
  coast: 240,
  settlement: 110,
  alexandria: 210,
  october: 115,
  ramses: 85,
};

function computeDeterministicRouteFactor(
  pickup: string,
  destination: string,
): number {
  const combined = `${pickup.trim().toLowerCase()}|${destination.trim().toLowerCase()}`;
  let hash = 0;
  for (let i = 0; i < combined.length; i += 1) {
    hash = (hash * 31 + combined.charCodeAt(i)) % 1000;
  }
  return 10 + (hash % 45);
}

export function buildVehicleSearchQuery(
  trip: Trip,
  packageId?: PackageId,
): VehicleSearchQuery {
  const parsedHours = Number(trip.hours.trim());
  return {
    service: trip.service,
    timing: trip.timing,
    pickup: trip.pickup.trim(),
    destination: trip.destination.trim(),
    hours:
      trip.service === "hourly" &&
      Number.isFinite(parsedHours) &&
      parsedHours > 0
        ? parsedHours
        : null,
    date: trip.date.trim(),
    time: trip.time.trim(),
    passengers: Math.max(1, Number.parseInt(trip.passengers.trim(), 10) || 1),
    luggage: Math.max(0, Number.parseInt(trip.luggage.trim(), 10) || 0),
    packageId,
  };
}

/**
 * Synchronous deterministic evaluation of simulated availability and illustrative pricing.
 */
export function evaluateSimulatedVehicleSearch(
  query: VehicleSearchQuery,
): VehicleSearchResult {
  const triggerText = `${query.pickup} ${query.destination}`.toUpperCase();

  if (triggerText.includes("SIMULATE_ERROR")) {
    return { status: "error", code: "SERVICE_UNAVAILABLE" };
  }

  if (triggerText.includes("NO_AVAILABILITY")) {
    return { status: "empty", reason: "availability" };
  }

  const pricingKind: PricingKind = query.packageId
    ? "fixedPackage"
    : "customQuote";
  const routeFactor = computeDeterministicRouteFactor(
    query.pickup,
    query.destination,
  );
  const onDemandPremium = query.timing === "onDemand" ? 15 : 0;

  const classes: SimulatedVehicleClass[] = SIMULATED_FLEET.map((spec) => {
    const eligibleForCapacity =
      spec.maxPassengers >= query.passengers &&
      spec.maxLuggage >= query.luggage;

    let amount: number;
    if (
      query.packageId &&
      Object.hasOwn(SIMULATED_PACKAGE_BASE_FARE, query.packageId)
    ) {
      amount =
        SIMULATED_PACKAGE_BASE_FARE[query.packageId]! +
        spec.packageSupplement +
        onDemandPremium;
    } else if (query.service === "hourly") {
      const hours = Math.max(1, Math.ceil(query.hours ?? 1));
      amount = spec.hourlyRate * hours + onDemandPremium;
    } else {
      amount = spec.basePointToPoint + routeFactor + onDemandPremium;
    }

    const models: SimulatedVehicleModel[] =
      query.timing === "scheduled"
        ? spec.models.map((model) => ({
            id: model.id,
            name: model.name,
            available: eligibleForCapacity,
            amount: amount + model.supplement,
          }))
        : [];

    return {
      id: spec.id,
      imageSrc: spec.imageSrc,
      maxPassengers: spec.maxPassengers,
      maxLuggage: spec.maxLuggage,
      available: eligibleForCapacity,
      eligibleForCapacity,
      amount,
      currency: "USD",
      pricingKind,
      models,
    };
  });

  if (!classes.some((item) => item.eligibleForCapacity)) {
    return { status: "empty", reason: "capacity" };
  }

  return {
    status: "ready",
    pricingKind,
    currency: "USD",
    classes,
  };
}

/**
 * Narrow async service boundary for vehicle availability and pricing search.
 * Can be replaced with a real backend integration in a later milestone without changing UI consumers.
 */
export async function searchSimulatedVehicles(
  query: VehicleSearchQuery,
  options?: { delayMs?: number },
): Promise<VehicleSearchResult> {
  const delayMs = options?.delayMs ?? 120;
  if (delayMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  return evaluateSimulatedVehicleSearch(query);
}
