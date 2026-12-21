"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { motion, useInView, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import styles from "./home-how-it-works.module.css";

const OPACITY_EASE = [0.22, 1, 0.36, 1] as const;
const TRANSFORM_EASE = [0.16, 1, 0.3, 1] as const;

export interface HowItWorksStepItem {
  readonly id: "route" | "ride" | "confirm";
  readonly title: string;
  readonly body: string;
}

export interface HomeHowItWorksProps {
  heading: string;
  steps: readonly [HowItWorksStepItem, HowItWorksStepItem, HowItWorksStepItem];
  laptop: {
    readonly src: string;
    readonly width: number;
    readonly height: number;
    readonly alt: string;
  };
  phone: {
    readonly src: string;
    readonly width: number;
    readonly height: number;
    readonly alt: string;
  };
  dir: "rtl" | "ltr";
}

function useIsDesktopStage(): boolean {
  const [isDesktop, setIsDesktop] = useState(true);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1280px)");
    const update = () => setIsDesktop(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return isDesktop;
}

function GoldenRadioMarker() {
  const gradientId = useId();
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        transform="translate(2, 2)"
        d="M10 20C4.477 20 0 15.523 0 10C0 4.477 4.477 0 10 0C15.523 0 20 4.477 20 10C20 15.523 15.523 20 10 20ZM10 18C12.1217 18 14.1566 17.1571 15.6569 15.6569C17.1571 14.1566 18 12.1217 18 10C18 7.87827 17.1571 5.84344 15.6569 4.34315C14.1566 2.84285 12.1217 2 10 2C7.87827 2 5.84344 2.84285 4.34315 4.34315C2.84285 5.84344 2 7.87827 2 10C2 12.1217 2.84285 14.1566 4.34315 15.6569C5.84344 17.1571 7.87827 18 10 18ZM10 15C8.67392 15 7.40215 14.4732 6.46447 13.5355C5.52678 12.5979 5 11.3261 5 10C5 8.67392 5.52678 7.40215 6.46447 6.46447C7.40215 5.52678 8.67392 5 10 5C11.3261 5 12.5979 5.52678 13.5355 6.46447C14.4732 7.40215 15 8.67392 15 10C15 11.3261 14.4732 12.5979 13.5355 13.5355C12.5979 14.4732 11.3261 15 10 15Z"
        fill={`url(#${gradientId})`}
      />
      <defs>
        <linearGradient
          id={gradientId}
          x1="-11.6482"
          y1="9.99903"
          x2="20.29"
          y2="9.99903"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#BF904E" />
          <stop offset="0.677885" stopColor="#D6B373" />
          <stop offset="1" stopColor="#C39553" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function WhiteCircleMarker() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M12 22C6.477 22 2 17.523 2 12C2 6.477 6.477 2 12 2C17.523 2 22 6.477 22 12C22 17.523 17.523 22 12 22ZM12 20C14.1217 20 16.1566 19.1571 17.6569 17.6569C19.1571 16.1566 20 14.1217 20 12C20 9.87827 19.1571 7.84344 17.6569 6.34315C16.1566 4.84285 14.1217 4 12 4C9.87827 4 7.84344 4.84285 6.34315 6.34315C4.84285 7.84344 4 9.87827 4 12C4 14.1217 4.84285 16.1566 6.34315 17.6569C7.84344 19.1571 9.87827 20 12 20Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

/**
 * Homepage How It Works section with asymmetrical laptop/smartphone device
 * composition, golden ambient glow, 3-step semantic timeline, and per-layer
 * entrance choreography.
 */
export function HomeHowItWorks({
  heading,
  steps,
  laptop,
  phone,
  dir,
}: HomeHowItWorksProps) {
  const glowFilterId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const devicesRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);

  const isDesktop = useIsDesktopStage();
  const prefersReducedMotion = useReducedMotion() ?? false;

  const sectionInView = useInView(sectionRef, { once: true, amount: 0.2 });
  const devicesInView = useInView(devicesRef, { once: true, amount: 0.2 });
  const timelineInView = useInView(timelineRef, { once: true, amount: 0.18 });

  const showDevices =
    prefersReducedMotion || (isDesktop ? sectionInView : devicesInView);
  const showTimeline =
    prefersReducedMotion || (isDesktop ? sectionInView : timelineInView);

  const laptopStartX = isDesktop ? -40 : -16.94;

  // Desktop delays follow the exact 0 / 140 / 630 / 910 / 1150 / 1390 ms choreography.
  // Mobile timeline triggers independently when scrolled into view while preserving
  // the exact 280 ms heading->step1 and 240 ms step-to-step cadence.
  const headingDelay = isDesktop ? 0.63 : 0;
  const stepDelays = isDesktop
    ? ([0.91, 1.15, 1.39] as const)
    : ([0.28, 0.52, 0.76] as const);

  const glowTransition = prefersReducedMotion
    ? { duration: 0 }
    : {
        opacity: { duration: 1.68, delay: 0, ease: OPACITY_EASE },
        scale: { duration: 1.96, delay: 0, ease: TRANSFORM_EASE },
      };

  const laptopTransition = prefersReducedMotion
    ? { duration: 0 }
    : {
        opacity: { duration: 1.68, delay: 0.14, ease: OPACITY_EASE },
        x: { duration: 1.68, delay: 0.14, ease: TRANSFORM_EASE },
      };

  const headingTransition = prefersReducedMotion
    ? { duration: 0 }
    : {
        opacity: { duration: 1.26, delay: headingDelay, ease: OPACITY_EASE },
        y: { duration: 1.26, delay: headingDelay, ease: TRANSFORM_EASE },
      };

  return (
    <section
      ref={sectionRef}
      aria-labelledby="how-it-works-title"
      data-home-how-it-works
      className={styles.section}
    >
      <div dir="ltr" className={styles.stage}>
        {/* Asymmetrical Device Composition: Glow -> Laptop -> Smartphone */}
        <div ref={devicesRef} data-how-devices className={styles.devices}>
          <motion.div
            aria-hidden="true"
            data-how-glow
            className={styles.glowSlot}
            style={{ transformOrigin: "50% 50%" }}
            initial={
              prefersReducedMotion
                ? { opacity: 1, scale: 1 }
                : { opacity: 0, scale: 0.88 }
            }
            animate={
              showDevices
                ? { opacity: 1, scale: 1 }
                : { opacity: 0, scale: 0.88 }
            }
            transition={glowTransition}
          >
            <div className={styles.glowSvgWrap}>
              <svg
                preserveAspectRatio="none"
                viewBox="0 0 1139.8 1139.8"
                fill="none"
                className={styles.glowSvg}
              >
                <g filter={`url(#${glowFilterId})`}>
                  <circle cx="569.9" cy="569.9" r="210" fill="#FFDEAC" />
                </g>
                <defs>
                  <filter
                    id={glowFilterId}
                    x="0"
                    y="0"
                    width="1139.8"
                    height="1139.8"
                    filterUnits="userSpaceOnUse"
                    colorInterpolationFilters="sRGB"
                  >
                    <feFlood floodOpacity="0" result="BackgroundImageFix" />
                    <feBlend
                      mode="normal"
                      in="SourceGraphic"
                      in2="BackgroundImageFix"
                      result="shape"
                    />
                    <feGaussianBlur
                      stdDeviation="179.95"
                      result="effect1_foregroundBlur"
                    />
                  </filter>
                </defs>
              </svg>
            </div>
          </motion.div>

          <motion.div
            data-how-laptop
            className={styles.laptopMotion}
            initial={
              prefersReducedMotion
                ? { opacity: 1, x: 0 }
                : { opacity: 0, x: laptopStartX }
            }
            animate={
              showDevices
                ? { opacity: 1, x: 0 }
                : { opacity: 0, x: laptopStartX }
            }
            transition={laptopTransition}
          >
            <div className={styles.laptopRotate}>
              <div className={styles.laptopFrame}>
                <Image
                  src={laptop.src}
                  alt={laptop.alt}
                  width={laptop.width}
                  height={laptop.height}
                  sizes="(max-width: 767px) 312px, (max-width: 1279px) 460px, 735px"
                  className={styles.laptopImg}
                />
              </div>
            </div>
          </motion.div>

          {/* Smartphone has no independent motion track */}
          <div data-how-phone className={styles.phoneWrap}>
            <div className={styles.phoneRotate}>
              <div className={styles.phoneFrame}>
                <Image
                  src={phone.src}
                  alt={phone.alt}
                  width={phone.width}
                  height={phone.height}
                  sizes="(max-width: 767px) 150px, (max-width: 1279px) 220px, 333px"
                  className={styles.phoneImg}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Localized Timeline Content */}
        <div ref={timelineRef} dir={dir} className={styles.content}>
          <motion.h2
            id="how-it-works-title"
            data-how-heading
            className={styles.heading}
            initial={
              prefersReducedMotion
                ? { opacity: 1, y: 0 }
                : { opacity: 0, y: 22 }
            }
            animate={
              showTimeline ? { opacity: 1, y: 0 } : { opacity: 0, y: 22 }
            }
            transition={headingTransition}
          >
            {heading}
          </motion.h2>

          <ol className={styles.timeline}>
            {steps.map((step, index) => {
              const isFirst = index === 0;
              const isLast = index === steps.length - 1;
              const delay = stepDelays[index] ?? 0.91;
              const stepTransition = prefersReducedMotion
                ? { duration: 0 }
                : {
                    opacity: {
                      duration: 1.19,
                      delay,
                      ease: OPACITY_EASE,
                    },
                    y: {
                      duration: 1.19,
                      delay,
                      ease: TRANSFORM_EASE,
                    },
                  };

              return (
                <motion.li
                  key={step.id}
                  data-how-step={step.id}
                  className={styles.stepItem}
                  initial={
                    prefersReducedMotion
                      ? { opacity: 1, y: 0 }
                      : { opacity: 0, y: 28 }
                  }
                  animate={
                    showTimeline ? { opacity: 1, y: 0 } : { opacity: 0, y: 28 }
                  }
                  transition={stepTransition}
                >
                  <div className={styles.stepRail} aria-hidden="true">
                    <span className={styles.marker}>
                      {isFirst ? <GoldenRadioMarker /> : <WhiteCircleMarker />}
                    </span>
                    {!isLast ? (
                      <span
                        className={cn(
                          styles.connector,
                          isFirst
                            ? styles.connectorActive
                            : styles.connectorMuted,
                        )}
                      />
                    ) : null}
                  </div>

                  <div
                    className={cn(
                      styles.stepCopy,
                      isLast && styles.stepCopyLast,
                    )}
                  >
                    <h3
                      className={cn(
                        styles.stepTitle,
                        isFirst && styles.stepTitleActive,
                      )}
                    >
                      {step.title}
                    </h3>
                    <p className={styles.stepBody}>{step.body}</p>
                  </div>
                </motion.li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
