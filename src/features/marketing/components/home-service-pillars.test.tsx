// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import {
  HomeServicePillars,
  type ServicePillarItem,
} from "@/features/marketing/components/home-service-pillars";

const PILLARS: readonly [
  ServicePillarItem,
  ServicePillarItem,
  ServicePillarItem,
] = [
  {
    key: "point",
    title: "نقطة إلى نقطة",
    body: "وسائل نقل متميزة بين الوجهات التي اخترتها\nمع الراحة والخصوصية والخدمة الدقيقة.",
    imageSrc: "/images/marketing/pillars-point.webp",
    imageWidth: 640,
    imageHeight: 386,
    imageAlt: "Map with golden location pin",
  },
  {
    key: "hourly",
    title: "خدمة كل ساعة",
    body: "استمتع بالمرونة الكاملة مع سائق مخصص متاح على مدار الساعة، وجاهز عندما يتطلب جدولك الزمني.",
    imageSrc: "/images/marketing/pillars-hourly.webp",
    imageWidth: 640,
    imageHeight: 279,
    imageAlt: "Golden winged clock",
  },
  {
    key: "corporate",
    title: "خدمات الشركات",
    body: "باقات شهرية مصممة للشركات، تمنحك تنقلات احترافية، وإدارة مرنة للحجوزات، وخدمة موثوقة لفريق العمل.",
    imageSrc: "/images/marketing/pillars-corporate.webp",
    imageWidth: 480,
    imageHeight: 398,
    imageAlt: "Corporate buildings and briefcase",
  },
];

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() {
        return false;
      },
    }),
  });

  class MockIntersectionObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.defineProperty(globalThis, "IntersectionObserver", {
    writable: true,
    configurable: true,
    value: MockIntersectionObserver,
  });
});

describe("HomeServicePillars", () => {
  it("renders the semantic heading, three pillar cards, localized alts and hidden decorative ellipses", () => {
    const { container } = render(
      <HomeServicePillars
        heading="ركائز الخدمة الثلاث للنقل التنفيذي"
        items={PILLARS}
        dir="rtl"
      />,
    );

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "ركائز الخدمة الثلاث للنقل التنفيذي",
      }),
    ).toBeInTheDocument();

    const titles = screen.getAllByRole("heading", { level: 3 });
    expect(titles.map((el) => el.textContent)).toEqual([
      "نقطة إلى نقطة",
      "خدمة كل ساعة",
      "خدمات الشركات",
    ]);

    expect(
      screen.getByRole("img", { name: "Map with golden location pin" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Golden winged clock" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Corporate buildings and briefcase" }),
    ).toBeInTheDocument();

    const decorativeEllipses = container.querySelectorAll(
      "[data-pillars-ellipse]",
    );
    expect(decorativeEllipses.length).toBeGreaterThanOrEqual(2);
    for (const ellipse of decorativeEllipses) {
      expect(ellipse).toHaveAttribute("aria-hidden", "true");
      const img = ellipse.querySelector("img");
      expect(img).toHaveAttribute("alt", "");
    }

    expect(
      container.querySelector("[data-pillars-clock-float]"),
    ).toBeInTheDocument();
  });
});
