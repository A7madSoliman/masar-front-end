import { getTranslations } from "next-intl/server";
import { Container } from "@/components/ui/container";

export async function LegalPageView({
  document,
}: {
  document: "terms" | "privacy";
}) {
  const t = await getTranslations(`legal.${document}`);

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="bg-canvas bg-[url('/images/marketing/legal/glow.svg')] bg-size-[167%_165%] bg-center bg-no-repeat py-10 sm:py-16 xl:pt-32 xl:pb-30"
    >
      <Container className="max-w-[81.875rem]">
        <article className="surface-light rounded-md bg-surface-light px-4 py-7 text-start text-foreground shadow-[0_2px_15px_#0000000d] [overflow-wrap:anywhere] sm:px-6 sm:py-12">
          <header className="space-y-3 bg-[url('/images/marketing/legal/divider.svg')] bg-size-[100%_1px] bg-bottom bg-no-repeat pb-6 sm:space-y-5 sm:pb-10">
            <h1 className="text-2xl leading-tight font-bold text-foreground-strong sm:text-[2rem]">
              {t("title")}
            </h1>
            <p className="flex items-center gap-2 text-base font-medium text-foreground-subtle before:size-1 before:shrink-0 before:bg-[url('/images/marketing/legal/dot.svg')] sm:text-xl">
              {t("noticeTitle")} · {t("noticeBody")}
            </p>
          </header>
          {(["one", "two", "three"] as const).map((key) => (
            <section key={key} className="mt-7 sm:mt-10">
              <h2 className="mb-2 text-xl font-bold text-[#3b3b3b] sm:text-2xl">
                {t(`sections.${key}Title`)}
              </h2>
              <p className="text-base leading-8 text-[#4c4c4c] sm:text-xl sm:leading-10">
                {t(`sections.${key}Body`)}
              </p>
            </section>
          ))}
        </article>
      </Container>
    </main>
  );
}
