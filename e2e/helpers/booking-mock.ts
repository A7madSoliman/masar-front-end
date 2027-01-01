import type { Page, Route } from "@playwright/test";

export interface BookingMockState {
  releasedHoldIds: string[];
  holdRequests: Array<Record<string, unknown>>;
  paymentRequests: Array<{
    body: Record<string, unknown>;
    idempotencyKey: string | null;
    guestHoldToken: string | null;
  }>;
  expireNextPayment: boolean;
  failNextPayment: boolean;
  cancelNextPayment: boolean;
  soldOutClassSlugs: string[];
}

const PACKAGE_BASE_CENTS: Record<string, number> = {
  pyramids: 12000,
  coast: 24000,
  settlement: 11000,
  alexandria: 21000,
  october: 11500,
  ramses: 8500,
};

const FLEET = [
  {
    id: "cls-executive-sedan",
    slug: "executive-sedan",
    nameEn: "Executive Sedan",
    nameAr: "سيدان تنفيذية",
    nameFr: "Berline exécutive",
    maxPassengers: 3,
    maxLuggage: 2,
    baseFareCents: 8500,
    hourlyRateCents: 4500,
    packageSupplementCents: 0,
    models: [
      {
        id: "mdl-e-class",
        slug: "mercedes-e-class",
        displayName: "Mercedes-Benz E-Class",
        priceDeltaCents: 1500,
      },
      {
        id: "mdl-5-series",
        slug: "bmw-5-series",
        displayName: "BMW 5 Series",
        priceDeltaCents: 1000,
      },
    ],
  },
  {
    id: "cls-luxury-sedan",
    slug: "luxury-sedan",
    nameEn: "Luxury Sedan",
    nameAr: "سيدان فاخرة",
    nameFr: "Berline de luxe",
    maxPassengers: 3,
    maxLuggage: 3,
    baseFareCents: 14500,
    hourlyRateCents: 7500,
    packageSupplementCents: 5500,
    models: [
      {
        id: "mdl-s-class",
        slug: "mercedes-s-class",
        displayName: "Mercedes-Benz S-Class",
        priceDeltaCents: 2500,
      },
      {
        id: "mdl-7-series",
        slug: "bmw-7-series",
        displayName: "BMW 7 Series",
        priceDeltaCents: 2000,
      },
    ],
  },
  {
    id: "cls-executive-suv",
    slug: "executive-suv",
    nameEn: "Executive SUV",
    nameAr: "دفع رباعي تنفيذية",
    nameFr: "SUV exécutif",
    maxPassengers: 6,
    maxLuggage: 5,
    baseFareCents: 16500,
    hourlyRateCents: 8500,
    packageSupplementCents: 7000,
    models: [
      {
        id: "mdl-v-class",
        slug: "mercedes-v-class",
        displayName: "Mercedes-Benz V-Class",
        priceDeltaCents: 2000,
      },
      {
        id: "mdl-escalade",
        slug: "cadillac-escalade",
        displayName: "Cadillac Escalade",
        priceDeltaCents: 3000,
      },
    ],
  },
] as const;

function routeFactorCents(pickup: string, dropoff: string): number {
  const combined = `${pickup.trim().toLowerCase()}|${dropoff.trim().toLowerCase()}`;
  let hash = 0;
  for (let i = 0; i < combined.length; i += 1) {
    hash = (hash * 31 + combined.charCodeAt(i)) % 1000;
  }
  return (10 + (hash % 45)) * 100;
}

function corsHeaders(route: Route): Record<string, string> {
  const origin = route.request().headers()["origin"] ?? "http://127.0.0.1:3100";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Headers":
      "Content-Type, Accept, Idempotency-Key, X-Hold-Token",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  };
}

function fulfillJson(route: Route, status: number, body: unknown) {
  return route.fulfill({
    status,
    contentType: "application/json",
    headers: corsHeaders(route),
    body: JSON.stringify(body),
  });
}

function parseJsonBody(route: Route): Record<string, unknown> {
  const raw = route.request().postData();
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function computeFareCents(
  vehicleClass: (typeof FLEET)[number],
  payload: Record<string, unknown>,
  modelDeltaCents: number,
  includePriceDrift = false,
): { fareCents: number; pricingKind: "fixedPackage" | "customQuote" } {
  const service = String(payload.service ?? "pointToPoint");
  const timing = String(payload.timing ?? "scheduled");
  const pickup = String(payload.pickupLocation ?? "");
  const dropoff = String(payload.dropoffLocation ?? "");
  const packageId =
    typeof payload.packageId === "string" ? payload.packageId : null;
  const hours = typeof payload.hours === "number" ? payload.hours : 1;
  const onDemandPremium = timing === "onDemand" ? 1500 : 0;

  let pricingKind: "fixedPackage" | "customQuote" = "customQuote";
  let baseCents: number;
  if (packageId && Object.hasOwn(PACKAGE_BASE_CENTS, packageId)) {
    pricingKind = "fixedPackage";
    baseCents =
      PACKAGE_BASE_CENTS[packageId]! + vehicleClass.packageSupplementCents;
  } else if (service === "hourly") {
    baseCents = vehicleClass.hourlyRateCents * hours;
  } else {
    baseCents = vehicleClass.baseFareCents + routeFactorCents(pickup, dropoff);
  }

  let total = baseCents + onDemandPremium + modelDeltaCents;
  if (
    includePriceDrift &&
    pickup.toUpperCase().includes("SIMULATE_PRICE_CHANGE")
  ) {
    total += 2500;
  }
  return { fareCents: total, pricingKind };
}

interface StoredHold {
  id: string;
  status: "active" | "consumed" | "expired" | "released";
  expiresAt: string;
  quotedFareCents: number;
  guestHoldToken: string | null;
  scope: "personal" | "corporate";
  organizationId: string | null;
  payload: Record<string, unknown>;
  vehicleClass: (typeof FLEET)[number];
  vehicleModel: (typeof FLEET)[number]["models"][number] | null;
}

export async function installBookingApiMock(
  page: Page,
  options?: { getCurrentUser?: () => { id: string } | null },
): Promise<{
  state: BookingMockState;
  expireNextPayment: () => void;
  failNextPayment: () => void;
  cancelNextPayment: () => void;
  setSoldOutClasses: (slugs: string[]) => void;
  expireActiveHolds: () => void;
  releaseActiveHolds: () => void;
  consumeActiveHolds: () => void;
  deleteActiveHolds: () => void;
}> {
  const state: BookingMockState = {
    releasedHoldIds: [],
    holdRequests: [],
    paymentRequests: [],
    expireNextPayment: false,
    failNextPayment: false,
    cancelNextPayment: false,
    soldOutClassSlugs: [],
  };

  let holdSeq = 0;
  let tripSeq = 0;
  const holds = new Map<string, StoredHold>();
  const paymentsByKey = new Map<string, Record<string, unknown>>();

  await page.route("**/api/v1/booking/**", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") {
      await route.fulfill({
        status: 204,
        headers: corsHeaders(route),
      });
      return;
    }

    const url = new URL(request.url());
    const path = url.pathname;
    const body = parseJsonBody(route);
    const nowIso = new Date().toISOString();

    if (
      path.endsWith("/api/v1/booking/search") &&
      request.method() === "POST"
    ) {
      const passengers = Number(body.passengers ?? 1);
      const luggage = Number(body.luggage ?? 0);
      const timing = String(body.timing ?? "scheduled");
      const soldOut = new Set(state.soldOutClassSlugs);

      const classes = FLEET.map((item) => {
        const eligibleForCapacity =
          item.maxPassengers >= passengers && item.maxLuggage >= luggage;
        const available = eligibleForCapacity && !soldOut.has(item.slug);
        const availableUnits = available ? item.models.length : 0;
        const classFare = computeFareCents(item, body, 0, false);
        const models =
          timing === "scheduled"
            ? item.models.map((model) => {
                const modelFare = computeFareCents(
                  item,
                  body,
                  model.priceDeltaCents,
                  false,
                );
                return {
                  id: model.id,
                  slug: model.slug,
                  displayName: model.displayName,
                  priceDeltaCents: model.priceDeltaCents,
                  fareCents: modelFare.fareCents,
                  fareBreakdown: {
                    baseCents: modelFare.fareCents,
                    routeFactorCents: 0,
                    packageSupplementCents: 0,
                    onDemandPremiumCents: 0,
                    modelDeltaCents: model.priceDeltaCents,
                    totalCents: modelFare.fareCents,
                  },
                  available,
                };
              })
            : [];

        return {
          id: item.id,
          slug: item.slug,
          nameEn: item.nameEn,
          nameAr: item.nameAr,
          nameFr: item.nameFr,
          maxPassengers: item.maxPassengers,
          maxLuggage: item.maxLuggage,
          eligibleForCapacity,
          available,
          availableUnits,
          fareCents: classFare.fareCents,
          fareBreakdown: {
            baseCents: classFare.fareCents,
            routeFactorCents: 0,
            packageSupplementCents: 0,
            onDemandPremiumCents: timing === "onDemand" ? 1500 : 0,
            modelDeltaCents: 0,
            totalCents: classFare.fareCents,
          },
          currency: "USD",
          pricingKind: classFare.pricingKind,
          models,
        };
      });

      const hasAnyEligible = classes.some((item) => item.eligibleForCapacity);
      const hasAnyAvailable = classes.some(
        (item) => item.eligibleForCapacity && item.available,
      );
      const emptyReason = !hasAnyEligible
        ? "capacity"
        : hasAnyAvailable
          ? null
          : "availability";

      await fulfillJson(route, 200, {
        status: "success",
        data: {
          resultStatus: hasAnyAvailable ? "ready" : "empty",
          emptyReason,
          pricingKind: body.packageId ? "fixedPackage" : "customQuote",
          packageId: body.packageId ?? null,
          currency: "USD",
          service: body.service ?? "pointToPoint",
          timing,
          scheduledAt: body.scheduledAt ?? nowIso,
          quoteGeneratedAt: nowIso,
          classes,
        },
      });
      return;
    }

    if (
      path.endsWith("/api/v1/booking/revalidate") &&
      request.method() === "POST"
    ) {
      const vehicleClass = FLEET.find(
        (c) => c.slug === body.vehicleClassId || c.id === body.vehicleClassId,
      );
      if (!vehicleClass) {
        await fulfillJson(route, 404, {
          status: "fail",
          data: {
            code: "VEHICLE_CLASS_NOT_FOUND",
            message: "Selected vehicle class was not found",
          },
        });
        return;
      }

      const vehicleModel =
        typeof body.vehicleModelId === "string"
          ? (vehicleClass.models.find(
              (m) =>
                m.slug === body.vehicleModelId || m.id === body.vehicleModelId,
            ) ?? null)
          : null;

      if (body.timing === "onDemand" && body.vehicleModelId) {
        await fulfillJson(route, 422, {
          status: "fail",
          data: {
            code: "MODEL_NOT_ALLOWED_FOR_ON_DEMAND",
            message: "Class only for on-demand",
          },
        });
        return;
      }

      const fare = computeFareCents(
        vehicleClass,
        body,
        vehicleModel?.priceDeltaCents ?? 0,
        true,
      );
      const expected =
        typeof body.expectedFareCents === "number"
          ? body.expectedFareCents
          : null;
      const priceChanged = expected !== null && expected !== fare.fareCents;

      await fulfillJson(route, 200, {
        status: "success",
        data: {
          revalidationStatus: priceChanged ? "priceChanged" : "valid",
          available: true,
          priceChanged,
          previousFareCents: expected,
          fareDeltaCents: expected !== null ? fare.fareCents - expected : 0,
          fareCents: fare.fareCents,
          currency: "USD",
          pricingKind: fare.pricingKind,
          packageId: body.packageId ?? null,
          fareBreakdown: {
            baseCents: fare.fareCents,
            routeFactorCents: 0,
            packageSupplementCents: 0,
            onDemandPremiumCents: 0,
            modelDeltaCents: vehicleModel?.priceDeltaCents ?? 0,
            totalCents: fare.fareCents,
          },
          service: body.service ?? "pointToPoint",
          timing: body.timing ?? "scheduled",
          scheduledAt: body.scheduledAt ?? nowIso,
          revalidatedAt: nowIso,
          vehicleClass: {
            id: vehicleClass.id,
            slug: vehicleClass.slug,
            nameEn: vehicleClass.nameEn,
            nameAr: vehicleClass.nameAr,
            nameFr: vehicleClass.nameFr,
            maxPassengers: vehicleClass.maxPassengers,
            maxLuggage: vehicleClass.maxLuggage,
            availableUnits: vehicleClass.models.length,
          },
          vehicleModel: vehicleModel
            ? {
                id: vehicleModel.id,
                slug: vehicleModel.slug,
                displayName: vehicleModel.displayName,
                priceDeltaCents: vehicleModel.priceDeltaCents,
              }
            : null,
        },
      });
      return;
    }

    if (path.endsWith("/api/v1/booking/holds") && request.method() === "POST") {
      state.holdRequests.push(body);
      const vehicleClass = FLEET.find(
        (c) => c.slug === body.vehicleClassId || c.id === body.vehicleClassId,
      );
      if (!vehicleClass) {
        await fulfillJson(route, 404, {
          status: "fail",
          data: {
            code: "VEHICLE_CLASS_NOT_FOUND",
            message: "Selected vehicle class was not found",
          },
        });
        return;
      }
      const vehicleModel =
        typeof body.vehicleModelId === "string"
          ? (vehicleClass.models.find(
              (m) =>
                m.slug === body.vehicleModelId || m.id === body.vehicleModelId,
            ) ?? null)
          : null;

      const fare = computeFareCents(
        vehicleClass,
        body,
        vehicleModel?.priceDeltaCents ?? 0,
        true,
      );
      holdSeq += 1;
      const id = `00000000-0000-4000-8000-${String(holdSeq).padStart(12, "0")}`;
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      const cookieHeader = request.headers()["cookie"] ?? "";
      const hasAuthCookie =
        /(?:^|;\s*)masar_auth_hint=(?:personal|corporate)(?:;|$)/.test(
          cookieHeader,
        );
      const isAuthenticated = Boolean(
        options?.getCurrentUser?.() || hasAuthCookie,
      );
      const guestHoldToken = isAuthenticated
        ? null
        : `guest-hmac-token-${String(holdSeq).padStart(8, "0")}`;
      const scope = body.scope === "corporate" ? "corporate" : "personal";
      const organizationId =
        scope === "corporate" && typeof body.organizationId === "string"
          ? body.organizationId
          : null;

      holds.set(id, {
        id,
        status: "active",
        expiresAt,
        quotedFareCents: fare.fareCents,
        guestHoldToken,
        scope,
        organizationId,
        payload: body,
        vehicleClass,
        vehicleModel,
      });

      await fulfillJson(route, 201, {
        status: "success",
        data: {
          hold: {
            id,
            scope,
            organizationId,
            status: "active",
            service: body.service ?? "pointToPoint",
            timing: body.timing ?? "scheduled",
            pickupLocation: body.pickupLocation ?? "",
            dropoffLocation: body.dropoffLocation ?? null,
            hours: body.hours ?? null,
            scheduledAt: body.scheduledAt ?? nowIso,
            passengers: body.passengers ?? 1,
            luggage: body.luggage ?? 0,
            pricingKind: fare.pricingKind,
            packageId: body.packageId ?? null,
            quotedFareCents: fare.fareCents,
            currency: "USD",
            contactName: body.contactName ?? "",
            contactEmail: body.contactEmail ?? "",
            contactPhone: body.contactPhone ?? "",
            passengerName: body.passengerName ?? body.contactName ?? "",
            passengerPhone: body.passengerPhone ?? null,
            isAirportPickup: Boolean(body.isAirportPickup),
            flightNumber: body.flightNumber ?? null,
            expiresAt,
            expiresInMs: 10 * 60 * 1000,
            vehicleClass: {
              id: vehicleClass.id,
              slug: vehicleClass.slug,
              nameEn: vehicleClass.nameEn,
              nameAr: vehicleClass.nameAr,
              nameFr: vehicleClass.nameFr,
            },
            vehicleModel: vehicleModel
              ? {
                  id: vehicleModel.id,
                  slug: vehicleModel.slug,
                  displayName: vehicleModel.displayName,
                  priceDeltaCents: vehicleModel.priceDeltaCents,
                }
              : null,
            createdAt: nowIso,
          },
          guestHoldToken,
        },
      });
      return;
    }

    const holdMatch = /\/api\/v1\/booking\/holds\/([^/]+)$/.exec(path);
    if (holdMatch && request.method() === "GET") {
      const holdId = decodeURIComponent(holdMatch[1]!);
      const record = holds.get(holdId);
      if (!record) {
        await fulfillJson(route, 404, {
          status: "fail",
          data: { code: "HOLD_NOT_FOUND", message: "Hold not found" },
        });
        return;
      }
      const tokenHeader =
        request.headers()["x-hold-token"] ??
        request.headers()["X-Hold-Token"] ??
        null;
      if (record.guestHoldToken && tokenHeader !== record.guestHoldToken) {
        await fulfillJson(route, 404, {
          status: "fail",
          data: { code: "HOLD_NOT_FOUND", message: "Hold not found" },
        });
        return;
      }
      const expiresInMs = Math.max(
        0,
        Date.parse(record.expiresAt) - Date.now(),
      );
      await fulfillJson(route, 200, {
        status: "success",
        data: {
          hold: {
            id: record.id,
            scope: record.scope,
            organizationId: record.organizationId,
            status: record.status,
            service: record.payload.service ?? "pointToPoint",
            timing: record.payload.timing ?? "scheduled",
            pickupLocation: record.payload.pickupLocation ?? "",
            dropoffLocation: record.payload.dropoffLocation ?? null,
            hours: record.payload.hours ?? null,
            scheduledAt: record.payload.scheduledAt ?? nowIso,
            passengers: record.payload.passengers ?? 1,
            luggage: record.payload.luggage ?? 0,
            pricingKind: record.payload.packageId
              ? "fixedPackage"
              : "customQuote",
            packageId: record.payload.packageId ?? null,
            quotedFareCents: record.quotedFareCents,
            currency: "USD",
            contactName: record.payload.contactName ?? "",
            contactEmail: record.payload.contactEmail ?? "",
            contactPhone: record.payload.contactPhone ?? "",
            passengerName:
              record.payload.passengerName ?? record.payload.contactName ?? "",
            passengerPhone: record.payload.passengerPhone ?? null,
            isAirportPickup: Boolean(record.payload.isAirportPickup),
            flightNumber: record.payload.flightNumber ?? null,
            expiresAt: record.expiresAt,
            expiresInMs,
            vehicleClass: {
              id: record.vehicleClass.id,
              slug: record.vehicleClass.slug,
              nameEn: record.vehicleClass.nameEn,
              nameAr: record.vehicleClass.nameAr,
              nameFr: record.vehicleClass.nameFr,
            },
            vehicleModel: record.vehicleModel
              ? {
                  id: record.vehicleModel.id,
                  slug: record.vehicleModel.slug,
                  displayName: record.vehicleModel.displayName,
                  priceDeltaCents: record.vehicleModel.priceDeltaCents,
                }
              : null,
            createdAt: nowIso,
          },
        },
      });
      return;
    }

    if (holdMatch && request.method() === "DELETE") {
      const holdId = decodeURIComponent(holdMatch[1]!);
      state.releasedHoldIds.push(holdId);
      const record = holds.get(holdId);
      if (record && record.status === "active") {
        record.status = "released";
      }
      await fulfillJson(route, 200, {
        status: "success",
        data: {
          id: holdId,
          status: "released",
          releasedAt: nowIso,
        },
      });
      return;
    }

    if (
      path.endsWith("/api/v1/booking/payments") &&
      request.method() === "POST"
    ) {
      const idempotencyKey =
        request.headers()["idempotency-key"] ??
        request.headers()["Idempotency-Key"] ??
        null;
      const guestHoldToken =
        request.headers()["x-hold-token"] ??
        request.headers()["X-Hold-Token"] ??
        null;
      state.paymentRequests.push({
        body,
        idempotencyKey,
        guestHoldToken,
      });

      if (!idempotencyKey || idempotencyKey.length < 8) {
        await fulfillJson(route, 400, {
          status: "fail",
          data: {
            code: "VALIDATION_ERROR",
            message: "Idempotency-Key is required",
          },
        });
        return;
      }

      const replay = paymentsByKey.get(idempotencyKey);
      if (replay) {
        await fulfillJson(route, 200, {
          status: "success",
          data: { ...replay, idempotentReplay: true },
        });
        return;
      }

      const holdId = String(body.holdId ?? "");
      const hold = holds.get(holdId);
      if (!hold) {
        await fulfillJson(route, 404, {
          status: "fail",
          data: { code: "HOLD_NOT_FOUND", message: "Hold not found" },
        });
        return;
      }

      if (state.expireNextPayment || hold.status === "expired") {
        state.expireNextPayment = false;
        hold.status = "expired";
        await fulfillJson(route, 410, {
          status: "fail",
          data: { code: "HOLD_EXPIRED", message: "Booking hold has expired" },
        });
        return;
      }

      const outcome = state.failNextPayment
        ? "failure"
        : state.cancelNextPayment
          ? "cancellation"
          : String(body.simulateOutcome ?? "success");
      if (state.failNextPayment) {
        state.failNextPayment = false;
      }
      if (state.cancelNextPayment) {
        state.cancelNextPayment = false;
      }
      if (outcome === "failure") {
        hold.expiresAt = new Date(
          Math.max(Date.parse(hold.expiresAt), Date.now() + 2 * 60 * 1000),
        ).toISOString();
        await fulfillJson(route, 402, {
          status: "fail",
          data: {
            code: "PAYMENT_FAILED",
            message: "Payment was declined by the payment provider",
          },
        });
        return;
      }

      if (outcome === "cancellation") {
        hold.expiresAt = new Date(
          Math.max(Date.parse(hold.expiresAt), Date.now() + 2 * 60 * 1000),
        ).toISOString();
        await fulfillJson(route, 409, {
          status: "fail",
          data: {
            code: "PAYMENT_CANCELLED",
            message: "Payment was cancelled before completion",
          },
        });
        return;
      }

      hold.status = "consumed";
      tripSeq += 1;
      const suffix = String(tripSeq).padStart(4, "0");
      const bookingReference = `MSR-20261227-${suffix}`;
      const receiptReference = `RCP-202612-${suffix}`;
      const paymentMethod = body.paymentMethod as
        { brand?: string; last4?: string } | undefined;
      const submittedLast4 =
        typeof paymentMethod?.last4 === "string" ? paymentMethod.last4 : null;
      const card =
        submittedLast4 && /^\d{4}$/.test(submittedLast4)
          ? { brand: paymentMethod?.brand ?? "card", last4: submittedLast4 }
          : null;
      const responseData = {
        bookingReference,
        confirmedAt: nowIso,
        paymentStatus: "paid",
        idempotentReplay: false,
        trip: {
          id: `trip-e2e-${suffix}`,
          reference: bookingReference,
          scope: hold.scope,
          organizationId: hold.organizationId,
          requesterMemberId: hold.scope === "corporate" ? "mem_e2e_1" : null,
          requesterNameSnapshot:
            hold.scope === "corporate" ? "Layla Mansour" : null,
          status: "booked",
          paymentStatus: "paid",
          service: hold.payload.service ?? "pointToPoint",
          timing: hold.payload.timing ?? "scheduled",
          pickupLocation: String(hold.payload.pickupLocation ?? ""),
          dropoffLocation:
            typeof hold.payload.dropoffLocation === "string"
              ? hold.payload.dropoffLocation
              : null,
          hours:
            typeof hold.payload.hours === "number" ? hold.payload.hours : null,
          scheduledAt: String(hold.payload.scheduledAt ?? nowIso),
          bookedAt: nowIso,
          vehicleClassSlug: hold.vehicleClass.slug,
          vehicleClassName: hold.vehicleClass.nameEn,
          vehicleModel: hold.vehicleModel?.displayName ?? null,
          pricingKind: hold.payload.packageId ? "fixedPackage" : "customQuote",
          packageId:
            typeof hold.payload.packageId === "string"
              ? hold.payload.packageId
              : null,
          fareCents: hold.quotedFareCents,
          currency: "USD",
          contactName: String(hold.payload.contactName ?? ""),
          contactEmail: String(hold.payload.contactEmail ?? ""),
          contactPhone: String(hold.payload.contactPhone ?? ""),
          passengerName: String(
            hold.payload.passengerName ?? hold.payload.contactName ?? "",
          ),
          passengerPhone:
            typeof hold.payload.passengerPhone === "string"
              ? hold.payload.passengerPhone
              : null,
          isAirportPickup: Boolean(hold.payload.isAirportPickup),
          flightNumber:
            typeof hold.payload.flightNumber === "string"
              ? hold.payload.flightNumber
              : null,
        },
        payment: {
          id: `pay-e2e-${suffix}`,
          tripId: `trip-e2e-${suffix}`,
          bookingHoldId: hold.id,
          idempotencyKey,
          amountCents: hold.quotedFareCents,
          currency: "USD",
          status: "succeeded",
          provider: "simulated",
          providerReference: `sim_e2e_${suffix}`,
          paidAt: nowIso,
          card,
        },
        receipt: {
          id: `rcp-e2e-${suffix}`,
          tripId: `trip-e2e-${suffix}`,
          paymentId: `pay-e2e-${suffix}`,
          receiptReference,
          amountCents: hold.quotedFareCents,
          currency: "USD",
          issuedAt: nowIso,
          snapshot: {
            organizationName:
              hold.scope === "corporate" ? "Nukhba Executive Group" : null,
            cardBrand: card?.brand ?? null,
            cardLast4: card?.last4 ?? null,
          },
        },
      };

      paymentsByKey.set(idempotencyKey, responseData);
      await fulfillJson(route, 201, {
        status: "success",
        data: responseData,
      });
      return;
    }

    await fulfillJson(route, 404, {
      status: "fail",
      data: { code: "ROUTE_NOT_FOUND", message: `Route ${path} not found` },
    });
  });

  return {
    state,
    expireNextPayment: () => {
      state.expireNextPayment = true;
    },
    failNextPayment: () => {
      state.failNextPayment = true;
    },
    cancelNextPayment: () => {
      state.cancelNextPayment = true;
    },
    setSoldOutClasses: (slugs: string[]) => {
      state.soldOutClassSlugs = [...slugs];
    },
    expireActiveHolds: () => {
      const pastIso = new Date(Date.now() - 60_000).toISOString();
      for (const hold of holds.values()) {
        if (hold.status === "active") {
          hold.status = "expired";
          hold.expiresAt = pastIso;
        }
      }
    },
    releaseActiveHolds: () => {
      for (const hold of holds.values()) {
        if (hold.status === "active") {
          hold.status = "released";
        }
      }
    },
    consumeActiveHolds: () => {
      for (const hold of holds.values()) {
        if (hold.status === "active") {
          hold.status = "consumed";
        }
      }
    },
    deleteActiveHolds: () => {
      holds.clear();
    },
  };
}
