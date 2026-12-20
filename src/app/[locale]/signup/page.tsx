import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { Signup } from "@/features/auth/signup";
import { getLocaleAlternates } from "@/lib/i18n/metadata";
import { routing } from "@/lib/i18n/routing";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/signup">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};

  const { auth } = await getMessages({ locale });
  return {
    title: auth.title,
    description: auth.description,
    alternates: getLocaleAlternates(locale, "/signup"),
  };
}

export default async function SignupPage({
  params,
}: PageProps<"/[locale]/signup">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const { auth } = await getMessages({ locale });
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="relative isolate overflow-hidden bg-black px-4 pt-10 pb-10 sm:pt-16 sm:pb-[118px]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[77px] -z-10 h-[1295px] w-[1112px] -translate-x-1/2 sm:top-[-400px] sm:h-[1794px] sm:w-[2096px]"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(255,222,172,0.26) 0%, rgba(255,222,172,0.12) 30%, rgba(255,222,172,0.03) 56%, transparent 72%)",
        }}
      />
      <Signup labels={auth} />
    </main>
  );
}
