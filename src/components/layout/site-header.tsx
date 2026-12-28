import { getTranslations } from "next-intl/server";
import styles from "./site-header.module.css";
import { BrandMark } from "@/components/layout/brand-mark";
import { HeaderAuthControls } from "@/components/layout/header-auth-controls";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { MobileNavDrawer } from "@/components/layout/mobile-nav-drawer";
import { PRIMARY_NAV_ITEMS } from "@/components/layout/nav-config";
import { SiteNavLinks } from "@/components/layout/site-nav-links";
import { Container } from "@/components/ui/container";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Shared sticky obsidian header with brand mark, primary links, language switcher and mobile drawer.
 */
export async function SiteHeader() {
  const [tMeta, tSwitcher, tNav, tAuthErrors] = await Promise.all([
    getTranslations("metadata"),
    getTranslations("languageSwitcher"),
    getTranslations("nav"),
    getTranslations("auth.errors"),
  ]);

  const navItems = PRIMARY_NAV_ITEMS.map((item) => ({
    ...item,
    label: tNav(`items.${item.key}`),
  }));

  return (
    <header
      className={cn(
        styles.header,
        "sticky top-0 z-40 border-b border-border bg-canvas/95 backdrop-blur-md",
      )}
    >
      <Container
        as="div"
        className={cn(
          styles.row,
          "flex flex-wrap items-center justify-between gap-3 py-3",
        )}
      >
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-[var(--radius-xs)] py-1 transition-opacity duration-[var(--duration-fast)] hover:opacity-90"
        >
          <BrandMark variant="header" brand={tMeta("brand")} />
        </Link>

        <div className={cn(styles.primary, "hidden xl:block")}>
          <SiteNavLinks items={navItems} navLabel={tNav("primaryLabel")} />
        </div>

        <div
          className={cn(
            styles.actions,
            "flex flex-wrap items-center gap-2 sm:gap-3",
          )}
        >
          <LanguageSwitcher compact label={tSwitcher("label")} />
          <HeaderAuthControls
            loginLabel={tNav("login")}
            accountLabel={tNav("account")}
            dashboardLabel={tNav("dashboard")}
            signOutLabel={tNav("signOut")}
            signOutFailedLabel={tAuthErrors("signOutFailed")}
          />
          <MobileNavDrawer
            languageLabel={tSwitcher("label")}
            items={navItems}
            navLabel={tNav("mobileLabel")}
            openMenuLabel={tNav("openMenu")}
            closeMenuLabel={tNav("closeMenu")}
            loginLabel={tNav("login")}
            accountLabel={tNav("account")}
            dashboardLabel={tNav("dashboard")}
            signOutLabel={tNav("signOut")}
            signOutFailedLabel={tAuthErrors("signOutFailed")}
            bookNowLabel={tNav("bookNow")}
          />
        </div>
      </Container>
    </header>
  );
}
