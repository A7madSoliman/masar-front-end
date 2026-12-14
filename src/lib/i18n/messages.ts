import type arMessages from "../../../messages/ar.json";
import type enMessages from "../../../messages/en.json";
import type frMessages from "../../../messages/fr.json";
import type { AppLocale } from "./routing";

export type AppMessages = typeof arMessages;

type AssertExactKeys<A, B> = [keyof A] extends [keyof B]
  ? [keyof B] extends [keyof A]
    ? {
        [K in keyof A]: A[K] extends Record<string, unknown>
          ? B[K] extends Record<string, unknown>
            ? AssertExactKeys<A[K], B[K]>
            : ["Shape mismatch at key", K]
          : B[K] extends string
            ? true
            : ["Expected string at key", K];
      }
    : ["Extra keys", Exclude<keyof B, keyof A>]
  : ["Missing keys", Exclude<keyof A, keyof B>];

type VerifyAllTrue<T> = T extends true
  ? true
  : T extends Record<string, unknown>
    ? { [K in keyof T]: VerifyAllTrue<T[K]> }[keyof T] extends true
      ? true
      : never
    : never;

type RequireTrue<T extends true> = T;

export type MessageParityCheck = [
  RequireTrue<VerifyAllTrue<AssertExactKeys<AppMessages, typeof enMessages>>>,
  RequireTrue<VerifyAllTrue<AssertExactKeys<AppMessages, typeof frMessages>>>,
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
