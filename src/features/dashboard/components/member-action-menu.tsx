"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  Ban,
  MoreVertical,
  RotateCcw,
  Send,
  ShieldCheck,
  Trash2,
  UserMinus,
  type LucideIcon,
} from "lucide-react";
import type { AppMessages } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";
import { fillTemplate } from "../model/format";
import { isLastActiveAdmin } from "../model/members";
import type { CorporateMember } from "../model/types";

export type MemberAction =
  "resend" | "cancel" | "makeAdmin" | "makeEmployee" | "disable" | "reactivate";

type MembersLabels = AppMessages["dashboard"]["members"];

interface ActionItem {
  action: MemberAction;
  label: string;
  icon: LucideIcon;
  disabled?: boolean;
  danger?: boolean;
}

interface MenuPosition {
  top: number;
  left: number;
}

function getMenuItems(menu: HTMLDivElement | null): HTMLButtonElement[] {
  if (!menu) return [];
  return Array.from(
    menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'),
  );
}

function focusFirstAvailable(menu: HTMLDivElement | null) {
  const items = getMenuItems(menu);
  const firstEnabled =
    items.find((item) => item.getAttribute("aria-disabled") !== "true") ??
    items[0];
  firstEnabled?.focus({ preventScroll: true });
}

function focusLastAvailable(menu: HTMLDivElement | null) {
  const items = getMenuItems(menu);
  const lastEnabled = [...items]
    .reverse()
    .find((item) => item.getAttribute("aria-disabled") !== "true");
  (lastEnabled ?? items[items.length - 1])?.focus({ preventScroll: true });
}

export interface MemberActionMenuProps {
  member: CorporateMember;
  members: readonly CorporateMember[];
  labels: MembersLabels;
  onAction: (action: MemberAction, member: CorporateMember) => void;
}

/**
 * Overflow-safe row action menu for desktop members. The open menu mounts in
 * a fixed portal-driven container, flips upward near the bottom edge, clamps
 * inside the viewport, and restores focus to its trigger on dismissal.
 */
export function MemberActionMenu({
  member,
  members,
  labels,
  onAction,
}: MemberActionMenuProps) {
  const triggerId = useId();
  const menuId = useId();
  const hintId = useId();
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<MenuPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const focusOnOpenRef = useRef<"first" | "last" | null>(null);
  const lastActiveAdmin = isLastActiveAdmin(member, members);

  const items: ActionItem[] =
    member.status === "pending"
      ? [
          {
            action: "resend",
            label: labels.actions.resend,
            icon: Send,
          },
          {
            action: "cancel",
            label: labels.actions.cancel,
            icon: Trash2,
            danger: true,
          },
        ]
      : member.status === "active"
        ? [
            member.role === "admin"
              ? {
                  action: "makeEmployee",
                  label: labels.actions.makeEmployee,
                  icon: UserMinus,
                  disabled: lastActiveAdmin,
                }
              : {
                  action: "makeAdmin",
                  label: labels.actions.makeAdmin,
                  icon: ShieldCheck,
                },
            {
              action: "disable",
              label: labels.actions.disable,
              icon: Ban,
              disabled: lastActiveAdmin,
              danger: true,
            },
          ]
        : [
            {
              action: "reactivate",
              label: labels.actions.reactivate,
              icon: RotateCcw,
            },
          ];

  const closeMenu = useCallback((restoreFocus = false) => {
    setOpen(false);
    setPosition(null);
    if (restoreFocus) {
      triggerRef.current?.focus({ preventScroll: true });
    }
  }, []);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!trigger || !menu) return;

    const triggerRect = trigger.getBoundingClientRect();
    const menuRect = menu.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const margin = 8;
    const gap = 6;
    const width = menuRect.width || 232;
    const height = menuRect.height || 168;
    const direction =
      getComputedStyle(trigger).direction === "rtl" ? "rtl" : "ltr";

    let left =
      direction === "rtl" ? triggerRect.left : triggerRect.right - width;
    left = Math.min(
      Math.max(left, margin),
      Math.max(margin, viewportWidth - width - margin),
    );

    let top = triggerRect.bottom + gap;
    if (top + height > viewportHeight - margin) {
      const above = triggerRect.top - gap - height;
      const spaceBelow = viewportHeight - triggerRect.bottom - gap - margin;
      const spaceAbove = triggerRect.top - gap - margin;
      if (above >= margin || spaceAbove > spaceBelow) {
        top = above;
      } else {
        top = viewportHeight - margin - height;
      }
    }
    top = Math.min(
      Math.max(top, margin),
      Math.max(margin, viewportHeight - height - margin),
    );

    const next = { top: Math.round(top), left: Math.round(left) };
    setPosition((current) =>
      current &&
      Math.abs(current.top - next.top) < 1 &&
      Math.abs(current.left - next.left) < 1
        ? current
        : next,
    );
  }, []);

  useEffect(() => {
    if (!open) return;

    updatePosition();
    const pendingFocus = focusOnOpenRef.current;
    focusOnOpenRef.current = null;
    if (pendingFocus === "first") {
      focusFirstAvailable(menuRef.current);
    } else if (pendingFocus === "last") {
      focusLastAvailable(menuRef.current);
    }

    const handleViewportChange = () => closeMenu(false);
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      closeMenu(true);
    };
    const handleOutside = (event: Event) => {
      const target = event.target instanceof Node ? event.target : null;
      if (!target) return;
      if (
        menuRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return;
      }
      closeMenu(false);
    };

    window.addEventListener("resize", handleViewportChange);
    document.addEventListener("keydown", handleEscape, true);
    document.addEventListener("pointerdown", handleOutside, true);
    document.addEventListener("mousedown", handleOutside, true);

    // Arm scroll dismissal after the next frame so a pending scroll event
    // from focusing or revealing the trigger never closes a fresh menu.
    let scrollFrame: number | null = null;
    if (typeof window.requestAnimationFrame === "function") {
      scrollFrame = window.requestAnimationFrame(() => {
        window.addEventListener("scroll", handleViewportChange, true);
      });
    } else {
      window.addEventListener("scroll", handleViewportChange, true);
    }

    return () => {
      if (scrollFrame !== null) {
        window.cancelAnimationFrame?.(scrollFrame);
      }
      window.removeEventListener("scroll", handleViewportChange, true);
      window.removeEventListener("resize", handleViewportChange);
      document.removeEventListener("keydown", handleEscape, true);
      document.removeEventListener("pointerdown", handleOutside, true);
      document.removeEventListener("mousedown", handleOutside, true);
    };
  }, [open, closeMenu, updatePosition]);

  const handleMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeMenu(true);
      return;
    }

    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      return;
    }

    event.preventDefault();
    const menuItems = getMenuItems(menuRef.current);
    if (menuItems.length === 0) return;

    const currentIndex = menuItems.indexOf(
      document.activeElement as HTMLButtonElement,
    );
    let nextIndex: number;

    if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = menuItems.length - 1;
    } else {
      const step = event.key === "ArrowDown" ? 1 : -1;
      nextIndex =
        currentIndex < 0
          ? event.key === "ArrowDown"
            ? 0
            : menuItems.length - 1
          : (currentIndex + step + menuItems.length) % menuItems.length;
    }

    menuItems[nextIndex]?.focus({ preventScroll: true });
  };

  const handleTriggerKeyDown = (
    event: ReactKeyboardEvent<HTMLButtonElement>,
  ) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        focusOnOpenRef.current = event.key === "ArrowDown" ? "first" : "last";
        setOpen(true);
      } else if (event.key === "ArrowDown") {
        focusFirstAvailable(menuRef.current);
      } else {
        focusLastAvailable(menuRef.current);
      }
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      closeMenu(true);
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        data-member-actions-trigger={member.id}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={fillTemplate(labels.table.openActions, {
          name: member.name,
        })}
        onClick={(event) => {
          if (open) {
            closeMenu(false);
          } else {
            focusOnOpenRef.current = event.detail === 0 ? "first" : null;
            setOpen(true);
          }
        }}
        onKeyDown={handleTriggerKeyDown}
        className="inline-flex size-11 items-center justify-center rounded-full border border-border bg-surface-light text-foreground-muted transition-colors hover:border-border-gold hover:text-foreground aria-expanded:border-brand-secondary aria-expanded:bg-brand-soft aria-expanded:text-brand-link"
      >
        <MoreVertical aria-hidden="true" className="size-5" />
      </button>

      {open
        ? createPortal(
            <div
              ref={menuRef}
              id={menuId}
              role="menu"
              aria-labelledby={triggerId}
              data-member-menu={member.id}
              style={{
                position: "fixed",
                top: position?.top ?? 0,
                left: position?.left ?? 0,
                visibility: position ? "visible" : "hidden",
                zIndex: 60,
              }}
              onKeyDown={handleMenuKeyDown}
              className="surface-light w-max min-w-[13.5rem] max-w-[min(20rem,calc(100vw-1rem))] rounded-[14px] border border-border bg-surface-light p-1.5 text-start text-sm text-foreground shadow-[0_16px_40px_rgb(0_0_0/0.18)]"
            >
              {items.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.action}
                    type="button"
                    role="menuitem"
                    tabIndex={-1}
                    data-member-action={item.action}
                    aria-disabled={item.disabled ? "true" : undefined}
                    aria-describedby={item.disabled ? hintId : undefined}
                    onClick={() => {
                      if (item.disabled) return;
                      onAction(item.action, member);
                      closeMenu(true);
                    }}
                    className={cn(
                      "flex min-h-11 w-full items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-start text-sm font-medium transition-colors",
                      item.danger
                        ? "text-danger-fg hover:bg-danger-bg focus-visible:bg-danger-bg"
                        : "text-foreground hover:bg-brand-soft focus-visible:bg-brand-soft",
                      item.disabled &&
                        "cursor-not-allowed text-foreground-muted opacity-60 hover:bg-transparent focus-visible:bg-transparent",
                    )}
                  >
                    <Icon aria-hidden="true" className="size-4 shrink-0" />
                    <span className="min-w-0 flex-1">{item.label}</span>
                  </button>
                );
              })}

              {lastActiveAdmin ? (
                <p
                  id={hintId}
                  className="mt-1 border-t border-border/70 px-3 pt-2.5 pb-1 text-xs leading-relaxed text-foreground-muted"
                >
                  {labels.actions.lastAdminNote}
                </p>
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
