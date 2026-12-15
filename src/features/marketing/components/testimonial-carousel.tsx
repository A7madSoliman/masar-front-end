"use client";

import Image from "next/image";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { DirectionalIcon } from "@/components/ui/directional-icon";

export interface TestimonialItem {
  quote: string;
  author: string;
  role: string;
}

export interface TestimonialCarouselProps {
  title: string;
  prevLabel: string;
  nextLabel: string;
  items: ReadonlyArray<TestimonialItem>;
  portraitSrc: string;
  portraitWidth: number;
  portraitHeight: number;
  portraitAlt: string;
}

/**
 * Interactive client testimonial showcase paired with executive portrait imagery.
 */
export function TestimonialCarousel({
  title,
  prevLabel,
  nextLabel,
  items,
  portraitSrc,
  portraitWidth,
  portraitHeight,
  portraitAlt,
}: TestimonialCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const current = items[activeIndex] ?? items[0];

  if (!current) {
    return null;
  }

  function showPrevious() {
    setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
  }

  function showNext() {
    setActiveIndex((prev) => (prev + 1) % items.length);
  }

  return (
    <section className="py-16 sm:py-20">
      <Container>
        <div className="grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="space-y-6 text-start">
            <div className="space-y-3">
              <span
                aria-hidden="true"
                className="block h-1 w-14 rounded-full bg-brand-primary"
              />
              <h2 className="masar-heading-lg text-brand-primary">{title}</h2>
            </div>

            <Card surface="light" className="space-y-6">
              <CardContent className="space-y-6 pt-0">
                <p aria-live="polite" className="masar-body-lg text-[#191c1d]">
                  {current.quote}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
                  <div className="space-y-1 text-start">
                    <div
                      aria-hidden="true"
                      className="flex items-center gap-1 text-brand-secondary"
                    >
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <Star key={idx} className="size-4 fill-current" />
                      ))}
                    </div>
                    <p className="text-base font-bold text-[#191c1d]">
                      {current.author}
                    </p>
                    <p className="text-xs text-[#5b5f62]">{current.role}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label={prevLabel}
                      onClick={showPrevious}
                    >
                      <DirectionalIcon icon={ChevronLeft} className="size-5" />
                    </Button>
                    <Button
                      variant="secondary"
                      size="icon"
                      aria-label={nextLabel}
                      onClick={showNext}
                    >
                      <DirectionalIcon icon={ChevronRight} className="size-5" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="mx-auto w-full max-w-sm">
            <div className="overflow-hidden rounded-[var(--radius-lg)] border-2 border-brand-primary/45 bg-surface-elevated shadow-[var(--shadow-gold-glow)]">
              <Image
                src={portraitSrc}
                alt={portraitAlt}
                width={portraitWidth}
                height={portraitHeight}
                loading="lazy"
                sizes="(max-width: 1024px) 90vw, 384px"
                className="aspect-[3/4] w-full object-cover object-top"
              />
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
