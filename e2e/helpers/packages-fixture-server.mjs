import http from "node:http";

const PORT = Number(process.env.PACKAGES_FIXTURE_PORT ?? 4199);

const FIXTURE_RESPONSE = {
  status: "success",
  data: {
    currency: "USD",
    minStartingFareCents: 8500,
    packages: [
      {
        id: "00000000-0000-4000-8000-000000000101",
        slug: "pyramids",
        nameEn: "Cairo Airport - Giza Pyramids",
        nameAr: "مطار القاهرة - أهرامات الجيزة",
        nameFr: "Aéroport du Caire - Pyramides de Gizeh",
        baseFareCents: 12000,
        startingFareCents: 12000,
        currency: "USD",
        imageUrl: "/images/marketing/packages/pyramids.webp",
        sortOrder: 1,
        updatedAt: "2026-12-30T16:00:00.000Z",
      },
      {
        id: "00000000-0000-4000-8000-000000000102",
        slug: "coast",
        nameEn: "Cairo Airport - North Coast",
        nameAr: "مطار القاهرة - الساحل الشمالي",
        nameFr: "Aéroport du Caire - Côte Nord",
        baseFareCents: 24000,
        startingFareCents: 24000,
        currency: "USD",
        imageUrl: "/images/marketing/packages/coast.webp",
        sortOrder: 2,
        updatedAt: "2026-12-30T16:00:00.000Z",
      },
      {
        id: "00000000-0000-4000-8000-000000000103",
        slug: "settlement",
        nameEn: "Cairo Airport - Fifth Settlement",
        nameAr: "مطار القاهرة - التجمع الخامس",
        nameFr: "Aéroport du Caire - Cinquième District",
        baseFareCents: 11000,
        startingFareCents: 11000,
        currency: "USD",
        imageUrl: "/images/marketing/packages/settlement.webp",
        sortOrder: 3,
        updatedAt: "2026-12-30T16:00:00.000Z",
      },
      {
        id: "00000000-0000-4000-8000-000000000104",
        slug: "alexandria",
        nameEn: "Cairo Airport - Alexandria",
        nameAr: "مطار القاهرة - الإسكندرية",
        nameFr: "Aéroport du Caire - Alexandrie",
        baseFareCents: 21000,
        startingFareCents: 21000,
        currency: "USD",
        imageUrl: "/images/marketing/packages/alexandria.webp",
        sortOrder: 4,
        updatedAt: "2026-12-30T16:00:00.000Z",
      },
      {
        id: "00000000-0000-4000-8000-000000000105",
        slug: "october",
        nameEn: "Cairo Airport - 6th of October City",
        nameAr: "مطار القاهرة - 6 أكتوبر",
        nameFr: "Aéroport du Caire - Ville du 6 Octobre",
        baseFareCents: 11500,
        startingFareCents: 11500,
        currency: "USD",
        imageUrl: "/images/marketing/packages/october.webp",
        sortOrder: 5,
        updatedAt: "2026-12-30T16:00:00.000Z",
      },
      {
        id: "00000000-0000-4000-8000-000000000106",
        slug: "ramses",
        nameEn: "Cairo Airport - Ramses Hotel",
        nameAr: "مطار القاهرة - فندق رمسيس",
        nameFr: "Aéroport du Caire - Hôtel Ramsès",
        baseFareCents: 8500,
        startingFareCents: 8500,
        currency: "USD",
        imageUrl: "/images/marketing/packages/ramses.webp",
        sortOrder: 6,
        updatedAt: "2026-12-30T16:00:00.000Z",
      },
    ],
    classSupplements: [
      {
        vehicleClassSlug: "executive-sedan",
        supplementCents: 0,
        onDemandPremiumCents: 1500,
      },
      {
        vehicleClassSlug: "luxury-sedan",
        supplementCents: 5500,
        onDemandPremiumCents: 1500,
      },
      {
        vehicleClassSlug: "executive-suv",
        supplementCents: 7000,
        onDemandPremiumCents: 1500,
      },
    ],
  },
};

const body = JSON.stringify(FIXTURE_RESPONSE);

const FLEET_CAPACITY_RESPONSE = {
  status: "success",
  data: {
    maxPassengers: 6,
    maxLuggage: 5,
    classes: [
      { slug: "executive-sedan", maxPassengers: 3, maxLuggage: 2 },
      { slug: "luxury-sedan", maxPassengers: 3, maxLuggage: 3 },
      { slug: "executive-suv", maxPassengers: 6, maxLuggage: 5 },
    ],
  },
};

const fleetCapacityBody = JSON.stringify(FLEET_CAPACITY_RESPONSE);

const server = http.createServer((req, res) => {
  if (req.method === "GET" && req.url === "/api/v1/packages") {
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Cache-Control":
        "public, max-age=0, s-maxage=30, stale-while-revalidate=60",
    });
    res.end(body);
    return;
  }

  if (req.method === "GET" && req.url === "/api/v1/booking/fleet-capacity") {
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Cache-Control":
        "public, max-age=0, s-maxage=30, stale-while-revalidate=60",
    });
    res.end(fleetCapacityBody);
    return;
  }

  if (req.method === "GET" && req.url === "/api/v1/auth/me") {
    res.writeHead(401, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        status: "fail",
        data: { code: "UNAUTHORIZED", message: "Authentication required" },
      }),
    );
    return;
  }

  if (req.method === "GET" && (req.url === "/health" || req.url === "/ready")) {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        status: "success",
        data: {
          status: "ok",
          database: "connected",
          uptimeSeconds: 1,
          timestamp: new Date().toISOString(),
        },
      }),
    );
    return;
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(
    JSON.stringify({
      status: "fail",
      data: { code: "NOT_FOUND", message: "Not found" },
    }),
  );
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Packages fixture server listening on http://127.0.0.1:${PORT}`);
});
