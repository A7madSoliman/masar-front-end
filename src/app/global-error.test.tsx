import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ERROR_FALLBACK_COPY } from "@/lib/i18n/fallback-copy";
import GlobalError from "./global-error";

describe("GlobalError", () => {
  it("renders a self-contained root document without leaking error details", () => {
    const markup = renderToStaticMarkup(
      <GlobalError
        error={new Error("secret stack trace")}
        reset={vi.fn()}
        retry={vi.fn()}
      />,
    );

    expect(markup).toContain('<html lang="ar" dir="rtl">');
    expect(markup).toContain("<body");
    expect(markup).toContain(ERROR_FALLBACK_COPY.ar.title);
    expect(markup).toContain(ERROR_FALLBACK_COPY.ar.retry);
    expect(markup).not.toContain("secret");
  });
});
