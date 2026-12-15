import { getTranslations } from "next-intl/server";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { Separator } from "@/components/ui/separator";

/**
 * Clean pre-launch legal document view for Terms & Conditions and Privacy Policy.
 */
export async function LegalPageView({
  document,
}: {
  document: "terms" | "privacy";
}) {
  const t = await getTranslations(`legal.${document}`);

  const sections = [
    { title: t("sections.oneTitle"), body: t("sections.oneBody") },
    { title: t("sections.twoTitle"), body: t("sections.twoBody") },
    { title: t("sections.threeTitle"), body: t("sections.threeBody") },
  ];

  return (
    <main id="main-content" tabIndex={-1} className="py-12 sm:py-20">
      <Container size="narrow">
        <Card surface="light" className="space-y-6 text-start">
          <CardHeader className="space-y-4">
            <CardTitle as="h1" className="masar-display-lg">
              {t("title")}
            </CardTitle>
            <Alert variant="info" surface="light">
              <AlertTitle>{t("noticeTitle")}</AlertTitle>
              <AlertDescription>{t("noticeBody")}</AlertDescription>
            </Alert>
          </CardHeader>

          <Separator />

          <CardContent className="space-y-6 pt-0">
            {sections.map((section) => (
              <section key={section.title} className="space-y-2">
                <h2 className="masar-heading-sm text-foreground-strong">
                  {section.title}
                </h2>
                <p className="masar-body text-foreground-muted">
                  {section.body}
                </p>
              </section>
            ))}
          </CardContent>
        </Card>
      </Container>
    </main>
  );
}
