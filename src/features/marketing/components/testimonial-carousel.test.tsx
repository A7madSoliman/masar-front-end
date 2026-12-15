// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  TestimonialCarousel,
  type TestimonialItem,
} from "@/features/marketing/components/testimonial-carousel";

const ITEMS: TestimonialItem[] = [
  {
    quote: "First chauffeur quote",
    author: "Ahmed Khaled",
    role: "Entrepreneur",
  },
  {
    quote: "Second executive quote",
    author: "Nada Mansour",
    role: "Corporate Operations",
  },
];

describe("TestimonialCarousel", () => {
  it("cycles smoothly forward and backward with wrap-around", () => {
    render(
      <TestimonialCarousel
        title="Client testimonials"
        prevLabel="Previous testimonial"
        nextLabel="Next testimonial"
        items={ITEMS}
        portraitSrc="/images/marketing/client-portrait.webp"
        portraitWidth={864}
        portraitHeight={1152}
        portraitAlt="Executive portrait"
      />,
    );

    expect(screen.getByText("First chauffeur quote")).toBeInTheDocument();
    expect(screen.getByText("Ahmed Khaled")).toBeInTheDocument();

    const prevButton = screen.getByRole("button", {
      name: "Previous testimonial",
    });
    const nextButton = screen.getByRole("button", { name: "Next testimonial" });

    fireEvent.click(nextButton);
    expect(screen.getByText("Second executive quote")).toBeInTheDocument();
    expect(screen.getByText("Nada Mansour")).toBeInTheDocument();

    fireEvent.click(nextButton);
    expect(screen.getByText("First chauffeur quote")).toBeInTheDocument();

    fireEvent.click(prevButton);
    expect(screen.getByText("Second executive quote")).toBeInTheDocument();
  });
});
