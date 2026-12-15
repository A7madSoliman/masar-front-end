// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import {
  HomeHowItWorks,
  type HowItWorksStepItem,
} from "@/features/marketing/components/home-how-it-works";

const STEPS: readonly [
  HowItWorksStepItem,
  HowItWorksStepItem,
  HowItWorksStepItem,
] = [
  {
    id: "route",
    title: "حدّد مسارك",
    body: "أدخل نقطة الانطلاق والوجهة، أو اختر عدد الساعات التي ترغب في حجز سيارة مع سائق خلالها.",
  },
  {
    id: "ride",
    title: "اختر رحلتك",
    body: "اختر الخدمة أو الرحلة المناسبة لاحتياجاتك، سواء كانت رحلة إلى وجهة محددة أو حجزًا بالساعة.",
  },
  {
    id: "confirm",
    title: "ادفع وأكّد الحجز",
    body: "أكمل حجزك في خطوات بسيطة، واستعد لتجربة تنقّل مريحة وسلسة.",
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

describe("HomeHowItWorks", () => {
  it("renders the semantic heading, ordered 3-step timeline, localized device alts and decorative glow", () => {
    const { container } = render(
      <HomeHowItWorks
        heading="كيف تعمل الخدمة"
        steps={STEPS}
        laptop={{
          src: "/images/marketing/how-laptop.webp",
          width: 1498,
          height: 1050,
          alt: "Laptop displaying MASAR",
        }}
        phone={{
          src: "/images/marketing/how-phone.webp",
          width: 700,
          height: 1050,
          alt: "Smartphone displaying MASAR",
        }}
        dir="rtl"
      />,
    );

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "كيف تعمل الخدمة",
      }),
    ).toBeInTheDocument();

    const list = screen.getByRole("list");
    expect(list.tagName).toBe("OL");

    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(3);

    const stepTitles = screen.getAllByRole("heading", { level: 3 });
    expect(stepTitles.map((el) => el.textContent)).toEqual([
      "حدّد مسارك",
      "اختر رحلتك",
      "ادفع وأكّد الحجز",
    ]);

    expect(
      screen.getByRole("img", { name: "Laptop displaying MASAR" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Smartphone displaying MASAR" }),
    ).toBeInTheDocument();

    const glow = container.querySelector("[data-how-glow]");
    expect(glow).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelector("[data-how-phone]")).toBeInTheDocument();
  });
});
