import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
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

/**
 * Honest pre-launch milestone preview page for deferred booking and auth destinations.
 */
export async function DeferredMilestoneView({
  milestone,
  children,
}: {
  milestone: "booking" | "login";
  children?: ReactNode;
}) {
  const t = await getTranslations(`deferred.${milestone}`);

  const secondaryHref = milestone === "booking" ? "/contact" : "/corporate";

  return (
    <main id="main-content" tabIndex={-1} className="py-16 sm:py-24">
      <Container size="narrow">
        <Card surface="elevated" className="space-y-4 text-start">
          <CardHeader className="space-y-3">
            <div className="flex">
              <Badge variant="brand" surface="dark">
                {t("badge")}
              </Badge>
            </div>
            <CardTitle as="h1" className="masar-heading-lg">
              {t("title")}
            </CardTitle>
            <CardDescription className="masar-body">
              {t("description")}
            </CardDescription>
          </CardHeader>

          {children}
          <CardFooter className="gap-3">
            <Link
              href="/"
              className={cn(buttonVariants({ variant: "primary", size: "lg" }))}
            >
              <DirectionalIcon icon={ArrowLeft} className="size-4" />
              <span>{t("primaryCta")}</span>
            </Link>
            <Link
              href={secondaryHref}
              className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
            >
              {t("secondaryCta")}
            </Link>
          </CardFooter>
        </Card>
      </Container>
    </main>
  );
}
