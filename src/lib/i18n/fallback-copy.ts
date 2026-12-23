export const FALLBACK_LOCALES = ["ar", "en", "fr"] as const;
export type FallbackLocale = (typeof FALLBACK_LOCALES)[number];
export const DEFAULT_FALLBACK_LOCALE: FallbackLocale = "ar";

export function resolveFallbackLocale(value: unknown): FallbackLocale {
  if (
    typeof value === "string" &&
    (FALLBACK_LOCALES as readonly string[]).includes(value)
  ) {
    return value as FallbackLocale;
  }
  return DEFAULT_FALLBACK_LOCALE;
}

export const ERROR_FALLBACK_COPY = {
  ar: {
    brand: "مَسَار",
    eyebrow: "خطأ غير متوقع",
    title: "حدث خطأ غير متوقع",
    description:
      "تعذر عرض هذا الجزء من الصفحة. حاول مرة أخرى، أو عد إلى الصفحة الرئيسية للمتابعة.",
    retry: "المحاولة مرة أخرى",
    home: "العودة إلى الرئيسية",
  },
  en: {
    brand: "MASAR",
    eyebrow: "Unexpected error",
    title: "Something went wrong",
    description:
      "We couldn't display this part of the page. Try again, or return to the home page to continue.",
    retry: "Try again",
    home: "Back to home",
  },
  fr: {
    brand: "MASAR",
    eyebrow: "Erreur inattendue",
    title: "Une erreur s’est produite",
    description:
      "Nous n’avons pas pu afficher cette partie de la page. Réessayez ou revenez à l’accueil pour continuer.",
    retry: "Réessayer",
    home: "Retour à l’accueil",
  },
} as const;

export function getErrorFallbackCopy(locale: unknown) {
  return ERROR_FALLBACK_COPY[resolveFallbackLocale(locale)];
}
