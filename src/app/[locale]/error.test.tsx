// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ERROR_FALLBACK_COPY } from "@/lib/i18n/fallback-copy";
import LocaleError from "./error";

const mockParams = vi.hoisted(() => ({
  value: { locale: "fr" } as { locale?: string },
}));

vi.mock("next/navigation", () => ({
  useParams: () => mockParams.value,
}));

describe("LocaleError", () => {
  beforeEach(() => {
    mockParams.value = { locale: "fr" };
  });

  it("renders localized generic copy, focuses the heading and never leaks the thrown message", () => {
    const reset = vi.fn();
    const retry = vi.fn();
    const { container } = render(
      <LocaleError
        error={new Error("secret stack trace OTP-123456")}
        reset={reset}
        retry={retry}
      />,
    );

    const copy = ERROR_FALLBACK_COPY.fr;
    const heading = screen.getByRole("heading", { level: 1, name: copy.title });
    expect(heading).toBeVisible();
    expect(heading).toHaveFocus();
    expect(screen.getByText(copy.description)).toBeVisible();
    expect(screen.getByRole("link", { name: copy.home })).toHaveAttribute(
      "href",
      "/fr",
    );
    expect(container).not.toHaveTextContent(/secret|stack|OTP-123456/);
    expect(container.querySelectorAll("main#main-content")).toHaveLength(1);
    expect(container.querySelectorAll("h1")).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: copy.retry }));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(reset).not.toHaveBeenCalled();
  });

  it("falls back to reset when retry is unavailable and to Arabic for an unknown locale", () => {
    mockParams.value = { locale: "unknown" };
    const reset = vi.fn();
    render(<LocaleError error="opaque" reset={reset} />);

    const copy = ERROR_FALLBACK_COPY.ar;
    expect(
      screen.getByRole("heading", { level: 1, name: copy.title }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: copy.home })).toHaveAttribute(
      "href",
      "/ar",
    );
    fireEvent.click(screen.getByRole("button", { name: copy.retry }));
    expect(reset).toHaveBeenCalledTimes(1);
  });
});
