import { useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/navigation";

export default function LocaleNotFoundPage() {
  const t = useTranslations("notFound");

  return (
    <main className="p-4">
      <h1>{t("title")}</h1>
      <p>{t("description")}</p>
      <Link href="/">{t("backHome")}</Link>
    </main>
  );
}
