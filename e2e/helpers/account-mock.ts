import type { Page, Route } from "@playwright/test";
import type {
  AccountProfileApiDto,
  IndividualReceiptApiDto,
  PersonalBookingApiDto,
} from "../../src/lib/api/account";
import type { AuthUser } from "../../src/lib/api/auth";

export const E2E_DEFAULT_PROFILE: AccountProfileApiDto = {
  id: "usr_e2e_personal",
  email: "private-login@example.com",
  fullName: "Tarek El-Masry",
  phone: "+20 100 123 4567",
  emailVerified: true,
  emailVerifiedAt: "2026-11-01T09:00:00.000Z",
  createdAt: "2026-11-01T09:00:00.000Z",
  hasPassword: true,
  googleLinked: false,
  signInMethods: [
    { id: "email-password", linked: true },
    { id: "google", linked: false },
  ],
  memberships: [],
};

export interface MockBookingRecord {
  booking: PersonalBookingApiDto;
  cardBrand: string | null;
  cardLast4: string | null;
}

function makeMockRecord(
  partial: Partial<PersonalBookingApiDto> & {
    id: string;
    reference: string;
    receiptReference: string;
    status: PersonalBookingApiDto["status"];
    pickupLocation: string;
    dropoffLocation: string | null;
    scheduledAt: string;
    bookedAt: string;
    fareCents: number;
  },
  card: { brand: string | null; last4: string | null } = {
    brand: "visa",
    last4: "4242",
  },
): MockBookingRecord {
  const booking: PersonalBookingApiDto = {
    paymentStatus: "paid",
    service: "pointToPoint",
    timing: "scheduled",
    hours: null,
    vehicleClassSlug: "executive-sedan",
    vehicleClassName: "Executive Sedan",
    vehicleModel: "Mercedes-Benz E-Class",
    pricingKind: "customQuote",
    packageId: null,
    currency: "USD",
    contactName: E2E_DEFAULT_PROFILE.fullName,
    contactEmail: E2E_DEFAULT_PROFILE.email,
    contactPhone: E2E_DEFAULT_PROFILE.phone ?? "+201001234567",
    passengerName: E2E_DEFAULT_PROFILE.fullName,
    passengerPhone: null,
    isAirportPickup: false,
    flightNumber: null,
    receipt: {
      id: `rcp_${partial.id}`,
      receiptReference: partial.receiptReference,
      amountCents: partial.fareCents,
      currency: "USD",
      issuedAt: partial.bookedAt,
    },
    ...partial,
  };

  return {
    booking,
    cardBrand: card.brand,
    cardLast4: card.last4,
  };
}

export function createDefaultMockBookings(): MockBookingRecord[] {
  return [
    makeMockRecord(
      {
        id: "pbooking_0001",
        reference: "MSR-20261228-1001",
        receiptReference: "RCP-202612-1001",
        status: "booked",
        pickupLocation: "Cairo International Airport",
        dropoffLocation: "Four Seasons Nile Plaza, Garden City",
        scheduledAt: "2026-12-28T14:30:00.000Z",
        bookedAt: "2026-12-20T09:15:00.000Z",
        fareCents: 18000,
        isAirportPickup: true,
        flightNumber: "MS985",
      },
      { brand: "visa", last4: "4242" },
    ),
    makeMockRecord(
      {
        id: "pbooking_0003",
        reference: "MSR-20261222-1003",
        receiptReference: "RCP-202612-1003",
        status: "inProgress",
        service: "hourly",
        timing: "scheduled",
        hours: 4,
        pickupLocation: "Heliopolis",
        dropoffLocation: "Cairo Festival City",
        scheduledAt: "2026-12-22T15:00:00.000Z",
        bookedAt: "2026-12-19T20:05:00.000Z",
        vehicleClassSlug: "executive-suv",
        vehicleClassName: "Executive SUV",
        vehicleModel: "Mercedes-Benz V-Class",
        passengerName: "Mona El-Masry",
        fareCents: 24000,
      },
      { brand: "visa", last4: "4242" },
    ),
    makeMockRecord(
      {
        id: "pbooking_0002",
        reference: "MSR-20270103-1002",
        receiptReference: "RCP-202701-1002",
        status: "booked",
        timing: "onDemand",
        pickupLocation: "Zamalek",
        dropoffLocation: "New Cairo",
        scheduledAt: "2027-01-03T07:00:00.000Z",
        bookedAt: "2026-12-18T18:40:00.000Z",
        vehicleClassSlug: "luxury-sedan",
        vehicleClassName: "Luxury Sedan",
        vehicleModel: null,
        fareCents: 13000,
      },
      { brand: "mastercard", last4: "5555" },
    ),
    makeMockRecord({
      id: "pbooking_0004",
      reference: "MSR-20261210-1004",
      receiptReference: "RCP-202612-1004",
      status: "completed",
      pickupLocation: "New Cairo",
      dropoffLocation: "Giza Pyramids Plateau",
      scheduledAt: "2026-12-10T06:00:00.000Z",
      bookedAt: "2026-12-08T12:10:00.000Z",
      vehicleModel: "BMW 5 Series",
      fareCents: 16500,
    }),
    makeMockRecord({
      id: "pbooking_0006",
      reference: "MSR-20261205-1006",
      receiptReference: "RCP-202612-1006",
      status: "cancelled",
      pickupLocation: "Maadi",
      dropoffLocation: "Smart Village",
      scheduledAt: "2026-12-05T07:30:00.000Z",
      bookedAt: "2026-12-03T10:45:00.000Z",
      vehicleClassSlug: "executive-suv",
      vehicleClassName: "Executive SUV",
      vehicleModel: "Mercedes-Benz V-Class",
      fareCents: 9500,
    }),
    makeMockRecord({
      id: "pbooking_0005",
      reference: "MSR-20261128-1005",
      receiptReference: "RCP-202611-1005",
      status: "completed",
      timing: "onDemand",
      pickupLocation: "Downtown Cairo",
      dropoffLocation: "Cairo International Airport",
      scheduledAt: "2026-11-28T04:30:00.000Z",
      bookedAt: "2026-11-24T16:20:00.000Z",
      vehicleModel: null,
      passengerName: "Claire Dubois",
      fareCents: 11000,
    }),
    // Extra completed trips to exercise server pagination (> 10 rows -> 2 pages)
    ...Array.from({ length: 6 }, (_, index) => {
      const num = index + 7;
      const day = String(20 - index).padStart(2, "0");
      return makeMockRecord({
        id: `pbooking_00${String(num).padStart(2, "0")}`,
        reference: `MSR-202611${day}-10${String(num).padStart(2, "0")}`,
        receiptReference: `RCP-202611-10${String(num).padStart(2, "0")}`,
        status: "completed",
        pickupLocation: `Garden City Stop ${num}`,
        dropoffLocation: `New Cairo District ${num}`,
        scheduledAt: `2026-11-${day}T09:00:00.000Z`,
        bookedAt: `2026-11-${day}T08:00:00.000Z`,
        fareCents: 12000 + index * 500,
      });
    }),
  ];
}

function buildReceiptDto(record: MockBookingRecord): IndividualReceiptApiDto {
  const { booking, cardBrand, cardLast4 } = record;
  const receiptReference = booking.receiptReference ?? "RCP-202612-0000";
  return {
    id: `rcp_${booking.id}`,
    receiptReference,
    tripId: booking.id,
    paymentId: `pay_${booking.id}`,
    amountCents: booking.fareCents,
    currency: booking.currency,
    issuedAt: booking.bookedAt,
    payment: {
      id: `pay_${booking.id}`,
      status: "succeeded",
      paymentStatus: "paid",
      provider: "simulated",
      paidAt: booking.bookedAt,
      cardBrand,
      cardLast4,
    },
    trip: {
      id: booking.id,
      reference: booking.reference,
      status: booking.status,
      service: booking.service,
      timing: booking.timing,
      pickupLocation: booking.pickupLocation,
      dropoffLocation: booking.dropoffLocation,
      hours: booking.hours,
      scheduledAt: booking.scheduledAt,
      bookedAt: booking.bookedAt,
      vehicleClassSlug: booking.vehicleClassSlug,
      vehicleClassName: booking.vehicleClassName,
      vehicleModel: booking.vehicleModel,
      passengerName: booking.passengerName,
      contactName: booking.contactName,
      contactEmail: booking.contactEmail,
      contactPhone: booking.contactPhone,
      isAirportPickup: booking.isAirportPickup,
      flightNumber: booking.flightNumber,
    },
    snapshot: {
      tripReference: booking.reference,
      receiptReference,
      scope: "personal",
      passengerName: booking.passengerName,
      contactName: booking.contactName,
      contactEmail: booking.contactEmail,
      contactPhone: booking.contactPhone,
      pickupLocation: booking.pickupLocation,
      dropoffLocation: booking.dropoffLocation,
      hours: booking.hours,
      service: booking.service,
      timing: booking.timing,
      scheduledAt: booking.scheduledAt,
      bookedAt: booking.bookedAt,
      vehicleClass: booking.vehicleClassName,
      vehicleClassSlug: booking.vehicleClassSlug,
      vehicleModel: booking.vehicleModel,
      pricingKind: booking.pricingKind,
      packageId: booking.packageId,
      amountCents: booking.fareCents,
      currency: booking.currency,
      paymentStatus: "paid",
      provider: "simulated",
      cardBrand,
      cardLast4,
    },
  };
}

function corsHeaders(route: Route): Record<string, string> {
  const origin = route.request().headers()["origin"] ?? "http://127.0.0.1:3100";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Headers": "Content-Type, Accept",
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

export interface AccountMockOptions {
  initialProfile?: Partial<AccountProfileApiDto>;
  bookings?: MockBookingRecord[];
  syncAuthUser?: (user: AuthUser) => void;
  passwordMode?:
    "success" | "wrong_current" | "concurrent_409" | "rate_limit_429";
  cancelMode?:
    | "success"
    | "demo_restricted_403"
    | "already_cancelled_409"
    | "not_cancellable_409"
    | "window_closed_409";
}

export async function installAccountApiMock(
  page: Page,
  options: AccountMockOptions = {},
) {
  let profile: AccountProfileApiDto = {
    ...E2E_DEFAULT_PROFILE,
    ...options.initialProfile,
  };
  const records = options.bookings ?? createDefaultMockBookings();
  let passwordMode = options.passwordMode ?? "success";
  let cancelMode = options.cancelMode ?? "success";

  function computeSummary() {
    let upcomingBookings = 0;
    let completedBookings = 0;
    let cancelledBookings = 0;
    for (const item of records) {
      if (
        item.booking.status === "booked" ||
        item.booking.status === "inProgress"
      ) {
        upcomingBookings += 1;
      } else if (item.booking.status === "completed") {
        completedBookings += 1;
      } else if (item.booking.status === "cancelled") {
        cancelledBookings += 1;
      }
    }
    return {
      totalBookings: records.length,
      upcomingBookings,
      completedBookings,
      cancelledBookings,
    };
  }

  await page.route("**/api/v1/account/**", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: corsHeaders(route) });
      return;
    }

    const url = new URL(request.url());
    const path = url.pathname;

    if (
      path.endsWith("/api/v1/account/overview") &&
      request.method() === "GET"
    ) {
      const nextUpcoming =
        [...records]
          .filter((item) => item.booking.status === "booked")
          .sort(
            (a, b) =>
              a.booking.scheduledAt.localeCompare(b.booking.scheduledAt) ||
              a.booking.reference.localeCompare(b.booking.reference),
          )[0]?.booking ?? null;

      const recentBookings = [...records]
        .sort(
          (a, b) =>
            b.booking.bookedAt.localeCompare(a.booking.bookedAt) ||
            b.booking.reference.localeCompare(a.booking.reference),
        )
        .slice(0, 3)
        .map((item) => item.booking);

      await fulfillJson(route, 200, {
        status: "success",
        data: {
          summary: computeSummary(),
          nextUpcomingBooking: nextUpcoming,
          recentBookings,
        },
      });
      return;
    }

    if (
      path.endsWith("/api/v1/account/bookings") &&
      request.method() === "GET"
    ) {
      const pageNum = Math.max(
        1,
        Number.parseInt(url.searchParams.get("page") ?? "1", 10) || 1,
      );
      const limit = Math.min(
        50,
        Math.max(
          1,
          Number.parseInt(url.searchParams.get("limit") ?? "10", 10) || 10,
        ),
      );
      const statusParam = url.searchParams.get("status") ?? "all";
      const searchParam = (url.searchParams.get("search") ?? "")
        .trim()
        .toLowerCase();
      const sortParam = url.searchParams.get("sort") ?? "bookedAt_desc";

      let filtered = [...records];
      if (statusParam !== "all") {
        filtered = filtered.filter(
          (item) => item.booking.status === statusParam,
        );
      }
      if (searchParam) {
        const hasSearchableTerm = /[\p{L}\p{N}]/u.test(searchParam);
        filtered = hasSearchableTerm
          ? filtered.filter(({ booking }) =>
              [
                booking.reference,
                booking.receiptReference ?? "",
                booking.passengerName,
                booking.pickupLocation,
                booking.dropoffLocation ?? "",
              ].some((value) => value.toLowerCase().includes(searchParam)),
            )
          : [];
      }

      filtered.sort((a, b) => {
        switch (sortParam) {
          case "bookedAt_asc":
            return (
              a.booking.bookedAt.localeCompare(b.booking.bookedAt) ||
              a.booking.reference.localeCompare(b.booking.reference)
            );
          case "scheduledAt_asc":
            return (
              a.booking.scheduledAt.localeCompare(b.booking.scheduledAt) ||
              a.booking.reference.localeCompare(b.booking.reference)
            );
          case "scheduledAt_desc":
            return (
              b.booking.scheduledAt.localeCompare(a.booking.scheduledAt) ||
              b.booking.reference.localeCompare(a.booking.reference)
            );
          case "bookedAt_desc":
          default:
            return (
              b.booking.bookedAt.localeCompare(a.booking.bookedAt) ||
              b.booking.reference.localeCompare(a.booking.reference)
            );
        }
      });

      const total = filtered.length;
      const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
      const slice = filtered
        .slice((pageNum - 1) * limit, pageNum * limit)
        .map((item) => item.booking);

      await fulfillJson(route, 200, {
        status: "success",
        data: {
          bookings: slice,
          pagination: {
            page: pageNum,
            limit,
            total,
            totalPages,
          },
        },
      });
      return;
    }

    const cancelMatch = /\/api\/v1\/account\/bookings\/([^/]+)\/cancel$/.exec(
      path,
    );
    if (cancelMatch && request.method() === "POST") {
      if (cancelMode === "demo_restricted_403") {
        await fulfillJson(route, 403, {
          status: "fail",
          data: {
            code: "DEMO_ACCOUNT_RESTRICTED",
            message:
              "Booking cancellations are disabled for the shared portfolio demo account",
          },
        });
        return;
      }

      const identifier = decodeURIComponent(cancelMatch[1]!);
      const found = records.find(
        (item) =>
          item.booking.reference === identifier ||
          item.booking.id === identifier,
      );
      if (!found) {
        await fulfillJson(route, 404, {
          status: "fail",
          data: {
            code: "BOOKING_NOT_FOUND",
            message: "Booking was not found",
          },
        });
        return;
      }

      if (
        cancelMode === "already_cancelled_409" ||
        found.booking.status === "cancelled"
      ) {
        await fulfillJson(route, 409, {
          status: "fail",
          data: {
            code: "TRIP_ALREADY_CANCELLED",
            message: "Booking has already been cancelled",
          },
        });
        return;
      }

      if (
        cancelMode === "not_cancellable_409" ||
        found.booking.status === "inProgress" ||
        found.booking.status === "completed"
      ) {
        await fulfillJson(route, 409, {
          status: "fail",
          data: {
            code: "TRIP_NOT_CANCELLABLE",
            message: "Only booked trips can be cancelled",
          },
        });
        return;
      }

      if (
        cancelMode === "window_closed_409" ||
        Date.parse(found.booking.scheduledAt) <= Date.now()
      ) {
        await fulfillJson(route, 409, {
          status: "fail",
          data: {
            code: "CANCELLATION_WINDOW_CLOSED",
            message:
              "Bookings can only be cancelled before the scheduled departure time",
          },
        });
        return;
      }

      found.booking = {
        ...found.booking,
        status: "cancelled",
      };
      const receipt =
        found.booking.receiptReference === null ? null : buildReceiptDto(found);
      // Matches BE PR #24: no top-level `receipt` key in cancel response.
      await fulfillJson(route, 200, {
        status: "success",
        data: {
          booking: {
            ...found.booking,
            payment: receipt?.payment ?? null,
          },
        },
      });
      return;
    }

    const bookingDetailMatch = /\/api\/v1\/account\/bookings\/([^/]+)$/.exec(
      path,
    );
    if (bookingDetailMatch && request.method() === "GET") {
      const identifier = decodeURIComponent(bookingDetailMatch[1]!);
      const found = records.find(
        (item) =>
          item.booking.reference === identifier ||
          item.booking.id === identifier,
      );
      if (!found) {
        await fulfillJson(route, 404, {
          status: "fail",
          data: {
            code: "BOOKING_NOT_FOUND",
            message: "Booking was not found",
          },
        });
        return;
      }

      const receipt =
        found.booking.receiptReference === null ? null : buildReceiptDto(found);
      await fulfillJson(route, 200, {
        status: "success",
        data: {
          booking: {
            ...found.booking,
            payment: receipt?.payment ?? null,
          },
          receipt,
        },
      });
      return;
    }

    if (
      path.endsWith("/api/v1/account/profile") &&
      request.method() === "GET"
    ) {
      await fulfillJson(route, 200, {
        status: "success",
        data: {
          profile,
          summary: computeSummary(),
        },
      });
      return;
    }

    if (
      path.endsWith("/api/v1/account/profile") &&
      request.method() === "PATCH"
    ) {
      const body = parseJsonBody(route);
      const nextFullName =
        typeof body.fullName === "string"
          ? body.fullName.trim()
          : profile.fullName;
      const nextPhone =
        "phone" in body
          ? typeof body.phone === "string"
            ? body.phone.trim()
            : null
          : profile.phone;

      profile = {
        ...profile,
        fullName: nextFullName,
        phone: nextPhone,
      };
      options.syncAuthUser?.({
        id: profile.id,
        email: profile.email,
        fullName: profile.fullName,
        phone: profile.phone,
        emailVerified: profile.emailVerified,
        emailVerifiedAt: profile.emailVerifiedAt,
        createdAt: profile.createdAt,
        memberships: [...profile.memberships],
      });

      await fulfillJson(route, 200, {
        status: "success",
        data: { profile },
      });
      return;
    }

    if (
      path.endsWith("/api/v1/account/change-password") &&
      request.method() === "POST"
    ) {
      const body = parseJsonBody(route);
      const currentPassword =
        typeof body.currentPassword === "string" ? body.currentPassword : "";

      if (
        passwordMode === "wrong_current" ||
        currentPassword === "WrongPass1!"
      ) {
        await fulfillJson(route, 400, {
          status: "fail",
          data: {
            code: "INVALID_CURRENT_PASSWORD",
            message: "Current password is incorrect",
            fields: { currentPassword: ["Current password is incorrect"] },
          },
        });
        return;
      }

      if (passwordMode === "concurrent_409") {
        await fulfillJson(route, 409, {
          status: "fail",
          data: {
            code: "PASSWORD_CHANGED_CONCURRENTLY",
            message: "Password or session state changed concurrently.",
          },
        });
        return;
      }

      if (passwordMode === "rate_limit_429") {
        await fulfillJson(route, 429, {
          status: "fail",
          data: {
            code: "RATE_LIMIT_EXCEEDED",
            message: "Too many authentication attempts.",
          },
        });
        return;
      }

      await fulfillJson(route, 200, {
        status: "success",
        data: { message: "Password updated successfully" },
      });
      return;
    }

    await fulfillJson(route, 404, {
      status: "fail",
      data: { code: "ROUTE_NOT_FOUND", message: `Route ${path} not found` },
    });
  });

  return {
    setPasswordMode: (
      nextMode:
        "success" | "wrong_current" | "concurrent_409" | "rate_limit_429",
    ) => {
      passwordMode = nextMode;
    },
    setCancelMode: (
      nextMode:
        | "success"
        | "demo_restricted_403"
        | "already_cancelled_409"
        | "not_cancellable_409"
        | "window_closed_409",
    ) => {
      cancelMode = nextMode;
    },
    getProfile: () => profile,
  };
}
