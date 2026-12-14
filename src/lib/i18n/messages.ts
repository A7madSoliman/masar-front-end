import type arMessages from "../../../messages/ar.json";
import type enMessages from "../../../messages/en.json";
import type frMessages from "../../../messages/fr.json";
import type { AppLocale } from "./routing";

export type AppMessages = typeof arMessages;

type MessageTree = { [key: string]: string | MessageTree };
type Assert<T extends true> = T;

// Check both directions so extra nested keys also fail compilation.
type MatchesArabic<T extends MessageTree> = T extends AppMessages
  ? AppMessages extends T
    ? true
    : false
  : false;

export type MessageParityCheck = [
  Assert<MatchesArabic<typeof enMessages>>,
  Assert<MatchesArabic<typeof frMessages>>,
];

export async function loadMessages(locale: AppLocale): Promise<AppMessages> {
  switch (locale) {
    case "ar":
      return (await import("../../../messages/ar.json")).default;
    case "en":
      return (await import("../../../messages/en.json")).default;
    case "fr":
      return (await import("../../../messages/fr.json")).default;
  }
}
