import { Baskervville, DM_Sans, IBM_Plex_Sans_Arabic } from "next/font/google";

export const ibmPlexSansArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-arabic",
  display: "swap",
  preload: false,
});

export const baskervville = Baskervville({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-display-latin",
  display: "swap",
  preload: false,
});

export const dmSans = DM_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans-latin",
  display: "swap",
  preload: false,
});

export const fontVariablesClassName = [
  ibmPlexSansArabic.variable,
  baskervville.variable,
  dmSans.variable,
].join(" ");
