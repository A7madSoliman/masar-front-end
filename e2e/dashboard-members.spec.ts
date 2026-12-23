import { expect, test, type Locator, type Page } from "@playwright/test";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const MESSAGES = { ar, en, fr } as const;
const LOCALES = ["ar", "en", "fr"] as const;
const VIEWPORTS = [
  { width: 1366, height: 768 },
  { width: 375, height: 812 },
] as const;

async function expectCleanMembersUrl(page: Page, locale: string) {
  const url = new URL(page.url());
  expect(url.pathname).toBe(`/${locale}/dashboard/members`);
  expect(url.search).toBe("");
  expect(url.hash).toBe("");
  const storage = await page.evaluate(() => ({
    local: window.localStorage.length,
    session: window.sessionStorage.length,
  }));
  expect(storage).toEqual({ local: 0, session: 0 });
}

async function expectNoHorizontalOverflow(page: Page) {
  const widths = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(widths.scrollWidth).toBeLessThanOrEqual(widths.clientWidth);
}

async function expectSelectLabelsToFit(select: Locator, label: string) {
  const values = await select
    .locator("option")
    .evaluateAll((options) =>
      options.map((option) => (option as HTMLOptionElement).value),
    );
  expect(values.length).toBeGreaterThan(0);

  for (const value of values) {
    await select.selectOption(value);
    const fit = await select.evaluate((element) => {
      const control = element as HTMLSelectElement;
      const style = getComputedStyle(control);
      const context = document.createElement("canvas").getContext("2d");
      if (!context) {
        throw new Error("Canvas 2D context is unavailable");
      }
      context.font = style.font;
      const text = control.options[control.selectedIndex]?.text ?? "";
      const rect = control.getBoundingClientRect();
      return {
        text,
        textWidth: context.measureText(text).width,
        contentWidth:
          control.clientWidth -
          parseFloat(style.paddingLeft) -
          parseFloat(style.paddingRight),
        paddingInlineEnd: parseFloat(style.paddingInlineEnd),
        left: rect.left,
        right: rect.right,
        viewportWidth: window.innerWidth,
      };
    });

    expect(
      fit.textWidth,
      `${label} option "${fit.text}" overflows its label area`,
    ).toBeLessThanOrEqual(fit.contentWidth + 0.5);
    expect(
      fit.paddingInlineEnd,
      `${label} option "${fit.text}" lacks trailing chevron clearance`,
    ).toBeGreaterThanOrEqual(40);
    expect(fit.left).toBeGreaterThanOrEqual(0);
    expect(fit.right).toBeLessThanOrEqual(fit.viewportWidth);
  }

  await select.selectOption(values[0]!);
}

async function openMembersNavigation(page: Page, locale: string) {
  const viewport = page.viewportSize();
  if (viewport && viewport.width < 1024) {
    await page.locator("[data-workspace-menu-trigger]").click();
    const drawer = page.locator("dialog[open]");
    await expect(drawer).toBeVisible();
    await drawer.locator("[data-workspace-nav-item='members'] a").click();
    await expect(drawer).toBeHidden();
  } else {
    await page.locator("aside [data-workspace-nav-item='members'] a").click();
  }
  await expect(page).toHaveURL(new RegExp(`/${locale}/dashboard/members$`));
}

function memberSurface(page: Page, width: number, id: string): Locator {
  return width >= 768
    ? page.locator(`[data-member-row="${id}"]`)
    : page.locator(`[data-member-card="${id}"]`);
}

async function performMemberAction(
  page: Page,
  width: number,
  id: string,
  action: string,
) {
  if (width >= 768) {
    const trigger = page.locator(
      `[data-member-row="${id}"] [data-member-actions-trigger]`,
    );
    await trigger.click();
    const menu = page.locator(`[data-member-menu="${id}"]`);
    await expect(menu).toBeVisible();
    await menu.locator(`[data-member-action="${action}"]`).click();
    await expect(menu).toBeHidden();
  } else {
    await page
      .locator(`[data-member-card="${id}"] [data-member-action="${action}"]`)
      .click();
  }
}

function firstVisibleMemberSurface(page: Page, width: number): Locator {
  return page
    .locator(width >= 768 ? "[data-member-row]" : "[data-member-card]")
    .first();
}

for (const locale of LOCALES) {
  test(`navigates from Overview to Members via the sidebar with live KPIs and 1:1 trip counts in ${locale}`, async ({
    page,
  }) => {
    const labels = MESSAGES[locale].dashboard.members;
    await page.emulateMedia({ reducedMotion: "reduce" });

    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      await page.goto(`/${locale}/dashboard`);

      await openMembersNavigation(page, locale);

      await expect(page.locator("html")).toHaveAttribute(
        "dir",
        locale === "ar" ? "rtl" : "ltr",
      );
      await expect(
        page.getByRole("heading", { level: 1, name: labels.title }),
      ).toBeVisible();
      if (viewport.width >= 1024) {
        await expect(
          page.getByText(MESSAGES[locale].dashboard.shell.membersSubtitle),
        ).toBeVisible();
        await expect(
          page.locator("aside [data-workspace-nav-item='members'] a"),
        ).toHaveAttribute("aria-current", "page");
      }

      await expect(page.locator("[data-member-kpi-value='total']")).toHaveText(
        "6",
      );
      await expect(page.locator("[data-member-kpi-value='active']")).toHaveText(
        "4",
      );
      await expect(
        page.locator("[data-member-kpi-value='pending']"),
      ).toHaveText("1");
      await expect(
        page.locator("[data-member-kpi-value='disabled']"),
      ).toHaveText("1");

      await expect(page.locator("[data-member-count]")).toHaveText("6");
      await expect(page.locator("[data-member-row]")).toHaveCount(6);
      await expect(page.locator("[data-member-card]")).toHaveCount(6);
      if (viewport.width >= 768) {
        await expect(page.locator("[data-member-row]").first()).toBeVisible();
        await expect(page.locator("[data-member-card]").first()).toBeHidden();
      } else {
        await expect(page.locator("[data-member-card]").first()).toBeVisible();
        await expect(page.locator("[data-member-row]").first()).toBeHidden();
      }

      const tripCounts = await page
        .locator(
          viewport.width >= 768 ? "[data-member-row]" : "[data-member-card]",
        )
        .evaluateAll(
          (members, desktop) =>
            members.map((member) => {
              if (desktop) {
                return Number(
                  member.querySelectorAll("td")[2]?.textContent?.trim() ?? "",
                );
              }
              return Number(
                member.querySelectorAll("dd")[1]?.textContent?.trim() ?? "",
              );
            }),
          viewport.width >= 768,
        );
      expect(tripCounts).toEqual([3, 2, 4, 2, 0, 0]);
      expect(tripCounts.reduce((sum, count) => sum + count, 0)).toBe(11);

      await expectNoHorizontalOverflow(page);
      await expectCleanMembersUrl(page, locale);
    }
  });

  test(`filters members in memory without clipping status labels or touching URL/storage in ${locale}`, async ({
    page,
  }) => {
    const labels = MESSAGES[locale].dashboard.members;
    await page.emulateMedia({ reducedMotion: "reduce" });

    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      await page.goto(`/${locale}/dashboard/members`);

      const status = page.locator("[data-member-status-filter]");
      const search = page.locator("[data-member-search]");
      const count = page.locator("[data-member-count]");
      await expect(count).toHaveText("6");
      await expectSelectLabelsToFit(status, "status filter");

      await status.selectOption("pending");
      await expect(count).toHaveText("1");
      await expect(
        memberSurface(page, viewport.width, "usr_nukhba_pending_01"),
      ).toContainText("Salma El-Sayed");
      await expect(page.locator("[data-member-kpi-value='total']")).toHaveText(
        "6",
      );
      await expect(
        page.locator("[data-member-kpi-value='pending']"),
      ).toHaveText("1");
      await expectNoHorizontalOverflow(page);

      await status.selectOption("active");
      await expect(count).toHaveText("4");
      await page.locator("[data-member-reset]").click();
      await expect(count).toHaveText("6");
      await expect(status).toHaveValue("all");

      await search.fill("  LAYLA ");
      await expect(count).toHaveText("1");
      await expect(
        firstVisibleMemberSurface(page, viewport.width),
      ).toContainText("Layla Mansour");

      await search.fill("nukhba.example");
      await expect(count).toHaveText("6");

      await search.fill("no-such-member");
      await expect(count).toHaveText("0");
      await expect(page.getByText(labels.noMatchesTitle)).toBeVisible();
      await expect(page.getByText(labels.noMatchesDescription)).toBeVisible();
      await page.locator("[data-member-reset]").click();
      await expect(count).toHaveText("6");
      await expect(search).toHaveValue("");
      await expect(status).toHaveValue("all");

      await expectNoHorizontalOverflow(page);
      await expectCleanMembersUrl(page, locale);
    }
  });

  test(`invites members with duplicate rejection, optional name and live updates in ${locale}`, async ({
    page,
  }) => {
    const labels = MESSAGES[locale].dashboard.members;
    const copy = labels.inviteDialog;
    await page.emulateMedia({ reducedMotion: "reduce" });

    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      await page.goto(`/${locale}/dashboard/members`);

      const inviteTrigger = page.locator("[data-invite-member-trigger]");
      await inviteTrigger.click();
      const dialog = page.locator("[data-invite-dialog]");
      await expect(dialog).toBeVisible();
      await expect(dialog).toContainText(copy.description);
      await expect(dialog.locator("[name]")).toHaveCount(0);
      await expectSelectLabelsToFit(
        dialog.locator("[data-invite-role]"),
        "invite role select",
      );

      const fullName = dialog.locator("[data-invite-full-name]");
      const email = dialog.locator("[data-invite-email]");
      const role = dialog.locator("[data-invite-role]");
      const submit = dialog.locator("[data-invite-submit]");

      await submit.click();
      await expect(email).toHaveAttribute("aria-invalid", "true");
      await expect(email).toBeFocused();
      await expect(dialog).toContainText(copy.errors.invalidEmail);

      await email.fill("  LAYLA.MANSOUR@NUKHBA.EXAMPLE ");
      await submit.click();
      await expect(email).toHaveAttribute("aria-invalid", "true");
      await expect(dialog).toContainText(copy.errors.duplicateActive);

      await email.fill("  New.Member@Nukhba.Example ");
      await role.selectOption("admin");
      await submit.click();
      await expect(dialog).toBeHidden();
      await expect(page.locator("[data-member-kpi-value='total']")).toHaveText(
        "7",
      );
      await expect(page.locator("[data-member-kpi-value='active']")).toHaveText(
        "4",
      );
      await expect(
        page.locator("[data-member-kpi-value='pending']"),
      ).toHaveText("2");
      await expect(
        page.locator("[data-member-kpi-value='disabled']"),
      ).toHaveText("1");
      await expect(page.locator("[data-member-announcement]")).toHaveText(
        labels.announcements.invited.replace(
          "{name}",
          "new.member@nukhba.example",
        ),
      );
      const firstNew = firstVisibleMemberSurface(page, viewport.width);
      await expect(firstNew).toContainText("new.member@nukhba.example");
      await expect(firstNew).toContainText(labels.roles.admin);
      await expect(firstNew).toContainText(labels.status.pending);

      await expect(inviteTrigger).toBeVisible();
      await inviteTrigger.click();
      await expect(dialog).toBeVisible();
      await fullName.fill("  Nour Adel  ");
      await email.fill("Nour.Adel@Nukhba.Example");
      await submit.click();
      await expect(dialog).toBeHidden();
      await expect(page.locator("[data-member-kpi-value='total']")).toHaveText(
        "8",
      );
      await expect(
        page.locator("[data-member-kpi-value='pending']"),
      ).toHaveText("3");
      await expect(page.locator("[data-member-announcement]")).toHaveText(
        labels.announcements.invited.replace("{name}", "Nour Adel"),
      );
      const firstNamed = firstVisibleMemberSurface(page, viewport.width);
      await expect(firstNamed).toContainText("Nour Adel");
      await expect(firstNamed).toContainText("nour.adel@nukhba.example");

      await expectNoHorizontalOverflow(page);
      await expectCleanMembersUrl(page, locale);
    }
  });

  test(`runs pending, active and disabled member actions with the Last Active Admin guardrail in ${locale}`, async ({
    page,
  }) => {
    const labels = MESSAGES[locale].dashboard.members;
    await page.emulateMedia({ reducedMotion: "reduce" });

    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      await page.goto(`/${locale}/dashboard/members`);

      const pendingId = "usr_nukhba_pending_01";
      await performMemberAction(page, viewport.width, pendingId, "resend");
      await expect(page.locator("[data-member-announcement]")).toHaveText(
        labels.announcements.resent.replace("{name}", "Salma El-Sayed"),
      );
      await expect(
        memberSurface(page, viewport.width, pendingId),
      ).toContainText(labels.status.pending);

      await performMemberAction(page, viewport.width, pendingId, "cancel");
      await expect(page.locator("[data-member-announcement]")).toHaveText(
        labels.announcements.cancelled.replace("{name}", "Salma El-Sayed"),
      );
      if (viewport.width >= 768) {
        await expect(
          page.locator(
            '[data-member-actions-trigger="usr_nukhba_disabled_01"]',
          ),
        ).toBeFocused();
      } else {
        await expect(
          page
            .locator(
              '[data-member-card="usr_nukhba_disabled_01"] [data-member-action]',
            )
            .first(),
        ).toBeFocused();
      }
      await expect(page.locator("[data-member-row]")).toHaveCount(5);
      await expect(page.locator("[data-member-card]")).toHaveCount(5);
      await expect(page.locator("[data-member-kpi-value='total']")).toHaveText(
        "5",
      );
      await expect(
        page.locator("[data-member-kpi-value='pending']"),
      ).toHaveText("0");

      const hanaId = "usr_nukhba_ops";
      await performMemberAction(page, viewport.width, hanaId, "makeEmployee");
      await expect(page.locator("[data-member-announcement]")).toHaveText(
        labels.announcements.madeEmployee.replace("{name}", "Hana Youssef"),
      );
      await expect(memberSurface(page, viewport.width, hanaId)).toContainText(
        labels.roles.employee,
      );

      const laylaId = "usr_nukhba_admin";
      if (viewport.width >= 768) {
        const trigger = page.locator(
          `[data-member-row="${laylaId}"] [data-member-actions-trigger]`,
        );
        await trigger.focus();
        await trigger.click();
        const menu = page.locator(`[data-member-menu="${laylaId}"]`);
        await expect(menu).toBeVisible();
        const demote = menu.locator('[data-member-action="makeEmployee"]');
        const disable = menu.locator('[data-member-action="disable"]');
        await expect(demote).toHaveAttribute("aria-disabled", "true");
        await expect(disable).toHaveAttribute("aria-disabled", "true");
        await expect(menu).toContainText(labels.actions.lastAdminNote);
        await demote.dispatchEvent("click");
        await disable.dispatchEvent("click");
        await expect(
          page.locator(`[data-member-row="${laylaId}"]`),
        ).toContainText(labels.roles.admin);
        await expect(
          page.locator(`[data-member-row="${laylaId}"]`),
        ).toContainText(labels.status.active);
        await page.keyboard.press("Escape");
        await expect(menu).toBeHidden();
        await expect(trigger).toBeFocused();
      } else {
        const card = page.locator(`[data-member-card="${laylaId}"]`);
        await expect(
          card.locator('[data-member-action="makeEmployee"]'),
        ).toBeDisabled();
        await expect(
          card.locator('[data-member-action="makeEmployee"]'),
        ).toHaveAttribute("aria-disabled", "true");
        await expect(
          card.locator('[data-member-action="disable"]'),
        ).toBeDisabled();
        await expect(
          card.locator('[data-member-action="disable"]'),
        ).toHaveAttribute("aria-disabled", "true");
        await expect(card).toContainText(labels.actions.lastAdminNote);
      }

      const omarId = "usr_nukhba_employee";
      await performMemberAction(page, viewport.width, omarId, "makeAdmin");
      await expect(page.locator("[data-member-announcement]")).toHaveText(
        labels.announcements.madeAdmin.replace("{name}", "Omar Farouk"),
      );
      await expect(memberSurface(page, viewport.width, omarId)).toContainText(
        labels.roles.admin,
      );

      if (viewport.width >= 768) {
        await expect(
          page.locator(`[data-member-row="${laylaId}"]`),
        ).toContainText(labels.roles.admin);
      } else {
        await expect(
          page.locator(`[data-member-card="${laylaId}"]`).getByRole("button", {
            name: labels.actions.makeEmployee,
          }),
        ).not.toBeDisabled();
      }

      const karimId = "usr_nukhba_sales";
      await performMemberAction(page, viewport.width, karimId, "disable");
      await expect(page.locator("[data-member-announcement]")).toHaveText(
        labels.announcements.disabled.replace("{name}", "Karim Haddad"),
      );
      await expect(page.locator("[data-member-kpi-value='active']")).toHaveText(
        "3",
      );
      await expect(
        page.locator("[data-member-kpi-value='disabled']"),
      ).toHaveText("2");
      await expect(memberSurface(page, viewport.width, karimId)).toContainText(
        labels.status.disabled,
      );
      await expect(memberSurface(page, viewport.width, karimId)).toContainText(
        labels.roles.employee,
      );

      if (viewport.width >= 768) {
        const flipTrigger = page.locator(
          `[data-member-row="${karimId}"] [data-member-actions-trigger]`,
        );
        await flipTrigger.evaluate((element) =>
          element.scrollIntoView({ block: "end", inline: "nearest" }),
        );
        await page.waitForTimeout(80);
        await flipTrigger.click();
        const menu = page.locator(`[data-member-menu="${karimId}"]`);
        await expect(menu).toBeVisible();
        const menuBox = await menu.boundingBox();
        const triggerBox = await flipTrigger.boundingBox();
        expect(menuBox).not.toBeNull();
        expect(triggerBox).not.toBeNull();
        expect(menuBox!.x).toBeGreaterThanOrEqual(8);
        expect(menuBox!.x + menuBox!.width).toBeLessThanOrEqual(
          viewport.width - 8,
        );
        expect(menuBox!.y).toBeGreaterThanOrEqual(8);
        expect(menuBox!.y + menuBox!.height).toBeLessThanOrEqual(
          viewport.height - 8,
        );
        expect(menuBox!.y + menuBox!.height).toBeLessThanOrEqual(
          triggerBox!.y + 2,
        );
        await menu.locator('[data-member-action="reactivate"]').click();
        await expect(menu).toBeHidden();
      } else {
        await performMemberAction(page, viewport.width, karimId, "reactivate");
      }

      await expect(page.locator("[data-member-announcement]")).toHaveText(
        labels.announcements.reactivated.replace("{name}", "Karim Haddad"),
      );
      await expect(page.locator("[data-member-kpi-value='active']")).toHaveText(
        "4",
      );
      await expect(
        page.locator("[data-member-kpi-value='disabled']"),
      ).toHaveText("1");
      await expect(memberSurface(page, viewport.width, karimId)).toContainText(
        labels.status.active,
      );

      await expectNoHorizontalOverflow(page);
      await expectCleanMembersUrl(page, locale);
    }
  });

  test(`restricts members and closes open overlays immediately on role switch in ${locale}`, async ({
    page,
  }) => {
    const labels = MESSAGES[locale].dashboard.members;
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`/${locale}/dashboard/members`);
    const aside = page.locator("aside");
    await expect(page.locator("[data-member-row]")).toHaveCount(6);

    await page.locator("[data-invite-member-trigger]").click();
    await expect(page.locator("[data-invite-dialog]")).toBeVisible();
    await aside.locator("[data-role-option='employee']").evaluate((element) => {
      element.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true }),
      );
    });

    await expect(
      page.locator("[data-admin-restricted='members']"),
    ).toBeVisible();
    await expect(page.locator("[data-members-restricted]")).toBeVisible();
    await expect(page.locator("[data-expenses-restricted]")).toHaveCount(0);
    await expect(page.locator("[data-invite-dialog]")).toHaveCount(0);
    await expect(page.locator("[data-member-row]")).toHaveCount(0);
    await expect(page.locator("[data-member-card]")).toHaveCount(0);
    await expect(page.locator("[data-member-kpi]")).toHaveCount(0);
    await expect(page.locator("[data-member-count]")).toHaveCount(0);
    await expect(page.locator("[data-invite-member-trigger]")).toHaveCount(0);
    await expect(page.locator("main")).not.toContainText(
      "layla.mansour@nukhba.example",
    );
    await expect(page.locator("main")).not.toContainText(
      "salma.elsayed@nukhba.example",
    );
    await expect(page.locator("main")).not.toContainText("usr_nukhba");
    await expect(
      page.getByRole("heading", { level: 1, name: labels.restricted.title }),
    ).toBeVisible();
    await expect(page.getByText(labels.restricted.note)).toBeVisible();
    await expect(
      page.getByRole("link", { name: labels.restricted.backToOverview }),
    ).toHaveAttribute("href", new RegExp(`/${locale}/dashboard$`));
    await expect(
      page.getByRole("link", { name: labels.restricted.viewTrips }),
    ).toHaveAttribute("href", new RegExp(`/${locale}/dashboard/trips$`));
    await expectCleanMembersUrl(page, locale);

    await aside.locator("[data-role-option='admin']").click();
    await expect(page.locator("[data-member-row]")).toHaveCount(6);
    await expect(page.locator("[data-member-kpi-value='total']")).toHaveText(
      "6",
    );

    const pendingTrigger = page.locator(
      '[data-member-row="usr_nukhba_pending_01"] [data-member-actions-trigger]',
    );
    await pendingTrigger.click();
    await expect(page.locator("[data-member-menu]")).toBeVisible();
    await aside.locator("[data-role-option='employee']").click();
    await expect(page.locator("[data-member-menu]")).toHaveCount(0);
    await expect(
      page.locator("[data-admin-restricted='members']"),
    ).toBeVisible();
    await expect(page.locator("[data-member-row]")).toHaveCount(0);
    await expectCleanMembersUrl(page, locale);
  });

  test(`keeps the members list, cards and invite dialog within 375px in ${locale}`, async ({
    page,
  }) => {
    const labels = MESSAGES[locale].dashboard.members;
    await page.setViewportSize({ width: 375, height: 812 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`/${locale}/dashboard/members`);

    await expect(page.locator("html")).toHaveAttribute(
      "dir",
      locale === "ar" ? "rtl" : "ltr",
    );
    await expect(
      page.getByRole("heading", { level: 1, name: labels.title }),
    ).toBeVisible();
    await expect(page.locator("[data-member-row]").first()).toBeHidden();
    await expect(page.locator("[data-member-card]").first()).toBeVisible();
    await expectNoHorizontalOverflow(page);

    const trigger = page.locator("[data-invite-member-trigger]");
    await trigger.click();
    const dialog = page.locator("[data-invite-dialog]");
    await expect(dialog).toBeVisible();

    const dialogBox = await dialog.boundingBox();
    expect(dialogBox).not.toBeNull();
    expect(dialogBox!.x).toBeGreaterThanOrEqual(0);
    expect(dialogBox!.x + dialogBox!.width).toBeLessThanOrEqual(375);
    expect(dialogBox!.y).toBeGreaterThanOrEqual(0);
    expect(dialogBox!.y + dialogBox!.height).toBeLessThanOrEqual(812);

    const widths = await dialog.evaluate((element) => {
      const panel = element.querySelector<HTMLElement>(":scope > div");
      const cancel = element.querySelector<HTMLElement>("[data-invite-cancel]");
      const submit = element.querySelector<HTMLElement>("[data-invite-submit]");
      const bounds = element.getBoundingClientRect();
      return {
        dialogScroll: element.scrollWidth,
        dialogClient: element.clientWidth,
        panelScroll: panel?.scrollWidth ?? 0,
        panelClient: panel?.clientWidth ?? 0,
        cancelBottom: cancel?.getBoundingClientRect().bottom ?? 0,
        submitBottom: submit?.getBoundingClientRect().bottom ?? 0,
        dialogBottom: bounds.bottom,
      };
    });
    expect(widths.dialogScroll).toBeLessThanOrEqual(widths.dialogClient);
    expect(widths.panelScroll).toBeLessThanOrEqual(widths.panelClient);
    expect(widths.cancelBottom).toBeLessThanOrEqual(widths.dialogBottom);
    expect(widths.submitBottom).toBeLessThanOrEqual(widths.dialogBottom);

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await expectNoHorizontalOverflow(page);
    await expectCleanMembersUrl(page, locale);
  });
}
