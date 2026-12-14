import { ArrowLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { DirectionalIcon } from "@/components/ui/directional-icon";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";

export default function LocaleNotFoundPage() {
  const t = useTranslations("notFound");

  return (
    <main id="main-content" tabIndex={-1} className="py-16 sm:py-24">
      <Container size="narrow">
        <Card surface="elevated" padding="md" className="space-y-2 text-start">
          <CardHeader>
            <p className="font-display text-sm font-semibold tracking-widest text-brand-primary">
              {t("code")}
            </p>
            <CardTitle as="h1" className="masar-heading-lg">
              {t("title")}
            </CardTitle>
            <CardDescription className="masar-body">
              {t("description")}
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Link
              href="/"
              className={cn(buttonVariants({ variant: "primary", size: "lg" }))}
            >
              <DirectionalIcon icon={ArrowLeft} className="size-4" />
              <span>{t("backHome")}</span>
            </Link>
          </CardFooter>
        </Card>
      </Container>
    </main>
  );
}
