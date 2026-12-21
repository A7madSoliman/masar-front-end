"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { motion, useInView, useReducedMotion } from "motion/react";
import { PILLARS_DECORATION_ELLIPSE } from "@/features/marketing/data/media";
import { cn } from "@/lib/utils";
import styles from "./home-service-pillars.module.css";

const ENTRANCE_EASE = [0, 0, 0.15, 1] as const;

export type ServicePillarKey = "point" | "hourly" | "corporate";

export interface ServicePillarItem {
  readonly key: ServicePillarKey;
  readonly title: string;
  readonly body: string;
  readonly imageSrc: string;
  readonly imageWidth: number;
  readonly imageHeight: number;
  readonly imageAlt: string;
}

export interface HomeServicePillarsProps {
  heading: string;
  items: readonly [ServicePillarItem, ServicePillarItem, ServicePillarItem];
  dir: "rtl" | "ltr";
}

function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return isMobile;
}

const ILLUSTRATION_CLASS: Record<ServicePillarKey, string | undefined> = {
  point: styles.illustrationPoint,
  hourly: styles.illustrationHourly,
  corporate: styles.illustrationCorporate,
};

interface PillarCardSlotProps {
  item: ServicePillarItem;
  dir: "rtl" | "ltr";
  isMobile: boolean;
  prefersReducedMotion: boolean;
}

function PillarCardSlot({
  item,
  dir,
  isMobile,
  prefersReducedMotion,
}: PillarCardSlotProps) {
  const slotRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(slotRef, { once: true, amount: 0.2 });

  const isCenter = item.key === "hourly";
  const isLeft = item.key === "point";
  const sideCardOffset = isMobile ? 51.61 : 60;
  const centerCardY = isMobile ? 34.41 : 40;
  const ellipseMobileOffset = 26.61;

  const cardInitial = isCenter
    ? { opacity: 0, y: centerCardY, scale: 0.96 }
    : { opacity: 0, x: isLeft ? -sideCardOffset : sideCardOffset };
  const cardTarget = isCenter
    ? { opacity: 1, y: 0, scale: 1 }
    : { opacity: 1, x: 0 };
  const cardTransition = prefersReducedMotion
    ? { duration: 0 }
    : isCenter
      ? { duration: 1.1, delay: 0, ease: ENTRANCE_EASE }
      : { duration: 1, delay: 0.35, ease: ENTRANCE_EASE };

  const ellipseTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 1, delay: 0.15, ease: ENTRANCE_EASE };

  const shouldShow = prefersReducedMotion || isInView;

  const medallionInner = (
    <div className={styles.circle}>
      <div
        className={cn(styles.illustrationWrap, ILLUSTRATION_CLASS[item.key])}
      >
        <Image
          src={item.imageSrc}
          alt={item.imageAlt}
          width={item.imageWidth}
          height={item.imageHeight}
          sizes="(max-width: 767px) 270px, 315px"
          className={styles.illustration}
        />
      </div>
      <div className={styles.titlePlate}>
        <h3 dir={dir} className={styles.cardTitle}>
          {item.title}
        </h3>
      </div>
    </div>
  );

  return (
    <div ref={slotRef} className={styles.cardSlot}>
      {/* Mobile per-card decorative side ellipses */}
      <motion.div
        aria-hidden="true"
        data-pillars-ellipse={`mobile-${item.key}-left`}
        className={cn(styles.ellipseMobile, styles.ellipseMobileLeft)}
        initial={
          prefersReducedMotion
            ? { opacity: 1, x: 0 }
            : { opacity: 0, x: -ellipseMobileOffset }
        }
        animate={
          shouldShow
            ? { opacity: 1, x: 0 }
            : { opacity: 0, x: -ellipseMobileOffset }
        }
        transition={ellipseTransition}
      >
        <Image
          src={PILLARS_DECORATION_ELLIPSE.src}
          alt=""
          width={PILLARS_DECORATION_ELLIPSE.width}
          height={PILLARS_DECORATION_ELLIPSE.height}
          loading="eager"
          sizes="60px"
          className={styles.ellipseImg}
        />
      </motion.div>
      <motion.div
        aria-hidden="true"
        data-pillars-ellipse={`mobile-${item.key}-right`}
        className={cn(styles.ellipseMobile, styles.ellipseMobileRight)}
        initial={
          prefersReducedMotion
            ? { opacity: 1, x: 0 }
            : { opacity: 0, x: ellipseMobileOffset }
        }
        animate={
          shouldShow
            ? { opacity: 1, x: 0 }
            : { opacity: 0, x: ellipseMobileOffset }
        }
        transition={ellipseTransition}
      >
        <Image
          src={PILLARS_DECORATION_ELLIPSE.src}
          alt=""
          width={PILLARS_DECORATION_ELLIPSE.width}
          height={PILLARS_DECORATION_ELLIPSE.height}
          loading="eager"
          sizes="60px"
          className={styles.ellipseImg}
        />
      </motion.div>

      <motion.article
        data-pillars-card={item.key}
        className={styles.card}
        initial={prefersReducedMotion ? cardTarget : cardInitial}
        animate={shouldShow ? cardTarget : cardInitial}
        transition={cardTransition}
      >
        <div className={styles.medallion}>
          {isCenter ? (
            <div data-pillars-clock-float className={styles.medallionFloat}>
              {medallionInner}
            </div>
          ) : (
            medallionInner
          )}
        </div>
        <div dir={dir} className={styles.body}>
          <p className={styles.description}>{item.body}</p>
        </div>
      </motion.article>
    </div>
  );
}

/**
 * Homepage "Three Pillars of Executive Mobility" section with layered circular
 * medallions, golden radial title plates, decorative side ellipses and
 * per-element entrance choreography.
 */
export function HomeServicePillars({
  heading,
  items,
  dir,
}: HomeServicePillarsProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const sectionInView = useInView(sectionRef, { once: true, amount: 0.15 });
  const prefersReducedMotion = Boolean(useReducedMotion());
  const isMobile = useIsMobileViewport();

  const ellipseDesktopOffset = 55;
  const shouldShowSection = prefersReducedMotion || sectionInView;
  const ellipseDesktopTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 1, delay: 0.15, ease: ENTRANCE_EASE };

  return (
    <section
      ref={sectionRef}
      data-home-service-pillars
      aria-labelledby="home-service-pillars-heading"
      className={styles.section}
    >
      {/* Desktop decorative side ellipses */}
      <motion.div
        aria-hidden="true"
        data-pillars-ellipse="desktop-left"
        className={cn(styles.ellipseDesktop, styles.ellipseDesktopLeft)}
        initial={
          prefersReducedMotion
            ? { opacity: 1, x: 0 }
            : { opacity: 0, x: -ellipseDesktopOffset }
        }
        animate={
          shouldShowSection
            ? { opacity: 1, x: 0 }
            : { opacity: 0, x: -ellipseDesktopOffset }
        }
        transition={ellipseDesktopTransition}
      >
        <Image
          src={PILLARS_DECORATION_ELLIPSE.src}
          alt=""
          width={PILLARS_DECORATION_ELLIPSE.width}
          height={PILLARS_DECORATION_ELLIPSE.height}
          loading="eager"
          sizes="124px"
          className={styles.ellipseImg}
        />
      </motion.div>
      <motion.div
        aria-hidden="true"
        data-pillars-ellipse="desktop-right"
        className={cn(styles.ellipseDesktop, styles.ellipseDesktopRight)}
        initial={
          prefersReducedMotion
            ? { opacity: 1, x: 0 }
            : { opacity: 0, x: ellipseDesktopOffset }
        }
        animate={
          shouldShowSection
            ? { opacity: 1, x: 0 }
            : { opacity: 0, x: ellipseDesktopOffset }
        }
        transition={ellipseDesktopTransition}
      >
        <Image
          src={PILLARS_DECORATION_ELLIPSE.src}
          alt=""
          width={PILLARS_DECORATION_ELLIPSE.width}
          height={PILLARS_DECORATION_ELLIPSE.height}
          loading="eager"
          sizes="124px"
          className={styles.ellipseImg}
        />
      </motion.div>

      <div className={styles.inner}>
        <motion.h2
          id="home-service-pillars-heading"
          data-pillars-heading
          className={styles.heading}
          initial={
            prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: -28 }
          }
          animate={
            shouldShowSection ? { opacity: 1, y: 0 } : { opacity: 0, y: -28 }
          }
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 0.9, ease: ENTRANCE_EASE }
          }
        >
          {heading}
        </motion.h2>

        {/* Preserve exact visual left -> center -> right order across locales */}
        <div dir="ltr" className={styles.grid}>
          {items.map((item) => (
            <PillarCardSlot
              key={item.key}
              item={item}
              dir={dir}
              isMobile={isMobile}
              prefersReducedMotion={prefersReducedMotion}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
