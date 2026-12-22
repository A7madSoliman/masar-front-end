import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { routing } from "@/lib/i18n/routing";

export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  if (process.env.NODE_ENV !== "development") {
    return {};
  }

  return {
    title: "Design System Specimen",
    robots: {
      index: false,
      follow: false,
    },
  };
}

export default async function DesignSystemSpecimenPage({
  params,
}: PageProps<"/[locale]/design-system">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const { Specimen } =
    process.env.NODE_ENV === "development"
      ? await import("./_components/specimen")
      : notFound();
  return <Specimen />;
}
