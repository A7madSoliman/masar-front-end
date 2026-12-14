export interface MarketingMediaAsset {
  readonly src: string;
  readonly width: number;
  readonly height: number;
  readonly altKey:
    | "heroChauffeur"
    | "destPyramids"
    | "destAlexandria"
    | "destNewCairo"
    | "destNorthCoast"
    | "destOctober"
    | "destDowntown"
    | "corporateChauffeur"
    | "experienceAirport"
    | "experienceCabin"
    | "ctaLuxurySedan"
    | "founderOffice"
    | "clientPortrait";
}

export const MARKETING_MEDIA = {
  heroChauffeur: {
    src: "/images/marketing/hero-chauffeur.webp",
    width: 1920,
    height: 791,
    altKey: "heroChauffeur",
  },
  heroChauffeurMobile: {
    src: "/images/marketing/hero-chauffeur-mobile.webp",
    width: 1000,
    height: 1200,
    altKey: "heroChauffeur",
  },
  destPyramids: {
    src: "/images/marketing/dest-pyramids.webp",
    width: 960,
    height: 540,
    altKey: "destPyramids",
  },
  destAlexandria: {
    src: "/images/marketing/dest-alexandria.webp",
    width: 864,
    height: 1152,
    altKey: "destAlexandria",
  },
  destNewCairo: {
    src: "/images/marketing/dest-new-cairo.webp",
    width: 864,
    height: 1152,
    altKey: "destNewCairo",
  },
  destNorthCoast: {
    src: "/images/marketing/dest-north-coast.webp",
    width: 864,
    height: 1152,
    altKey: "destNorthCoast",
  },
  destOctober: {
    src: "/images/marketing/dest-october.webp",
    width: 960,
    height: 540,
    altKey: "destOctober",
  },
  destDowntown: {
    src: "/images/marketing/dest-downtown.webp",
    width: 960,
    height: 540,
    altKey: "destDowntown",
  },
  corporateChauffeur: {
    src: "/images/marketing/corporate-chauffeur.webp",
    width: 1344,
    height: 756,
    altKey: "corporateChauffeur",
  },
  experienceAirport: {
    src: "/images/marketing/experience-airport.webp",
    width: 960,
    height: 540,
    altKey: "experienceAirport",
  },
  experienceCabin: {
    src: "/images/marketing/experience-cabin.webp",
    width: 960,
    height: 540,
    altKey: "experienceCabin",
  },
  ctaLuxurySedan: {
    src: "/images/marketing/cta-luxury-sedan.webp",
    width: 1344,
    height: 756,
    altKey: "ctaLuxurySedan",
  },
  founderOffice: {
    src: "/images/marketing/founder-office.webp",
    width: 960,
    height: 720,
    altKey: "founderOffice",
  },
  clientPortrait: {
    src: "/images/marketing/client-portrait.webp",
    width: 864,
    height: 1152,
    altKey: "clientPortrait",
  },
} as const satisfies Record<string, MarketingMediaAsset>;
