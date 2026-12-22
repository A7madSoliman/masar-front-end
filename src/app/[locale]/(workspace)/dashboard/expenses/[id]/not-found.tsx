import { ArrowLeft, FileQuestion } from "lucide-react";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { DirectionalIcon } from "@/components/ui/directional-icon";
import { Link } from "@/lib/i18n/navigation";
import { routing } from "@/lib/i18n/routing";
import { cn } from "@/lib/utils";

export default async function ExpenseStatementNotFound() {
  const requestedLocale = await rootLocale();
  const locale = hasLocale(routing.locales, requestedLocale)
    ? requestedLocale
    : routing.defaultLocale;
  const t = await getTranslations({
    locale,
    namespace: "dashboard.expenses.notFound",
  });

  return (
    <Card
      surface="light"
      padding="md"
      data-expense-not-found
      className="mx-auto max-w-xl rounded-[12px] border-border text-start shadow-[var(--shadow-card)]"
    >
      <CardHeader className="gap-2">
        <span
          aria-hidden="true"
          className="inline-flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand-link"
        >
          <FileQuestion className="size-6" />
        </span>
        <p className="text-xs font-semibold tracking-[0.14em] text-brand-link uppercase">
          {t("code")}
        </p>
        <CardTitle as="h1" className="masar-heading-md">
          {t("title")}
        </CardTitle>
        <CardDescription className="masar-body">
          {t("description")}
        </CardDescription>
      </CardHeader>
      <CardFooter>
        <Link
          href="/dashboard/expenses"
          className={cn(
            buttonVariants({ variant: "primary", size: "md", shape: "pill" }),
            "min-h-12 w-full sm:w-auto",
          )}
        >
          <DirectionalIcon icon={ArrowLeft} className="size-4" />
          <span>{t("back")}</span>
        </Link>
      </CardFooter>
    </Card>
  );
}
