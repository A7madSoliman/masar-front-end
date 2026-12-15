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
    | "clientPortrait"
    | "pillarsPoint"
    | "pillarsHourly"
    | "pillarsCorporate"
    | "howLaptop"
    | "howPhone";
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
    src: "/images/marketing/experience/arrival-masar.webp",
    width: 1536,
    height: 1024,
    altKey: "experienceAirport",
  },
  experienceCabin: {
    src: "/images/marketing/experience/cabin.webp",
    width: 1536,
    height: 1024,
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
  pillarsPoint: {
    src: "/images/marketing/pillars-point.webp",
    width: 640,
    height: 386,
    altKey: "pillarsPoint",
  },
  pillarsHourly: {
    src: "/images/marketing/pillars-hourly.webp",
    width: 640,
    height: 279,
    altKey: "pillarsHourly",
  },
  pillarsCorporate: {
    src: "/images/marketing/pillars-corporate.webp",
    width: 480,
    height: 398,
    altKey: "pillarsCorporate",
  },
  howLaptop: {
    src: "/images/marketing/how-laptop.webp",
    width: 1498,
    height: 1050,
    altKey: "howLaptop",
  },
  howPhone: {
    src: "/images/marketing/how-phone.webp",
    width: 700,
    height: 1050,
    altKey: "howPhone",
  },
} as const satisfies Record<string, MarketingMediaAsset>;

export const PILLARS_DECORATION_ELLIPSE = {
  src: "/images/marketing/pillars-ellipse.webp",
  width: 256,
  height: 256,
} as const;
