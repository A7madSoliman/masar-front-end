import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("cn", () => {
  it("merges conditional classes and resolves conflicting Tailwind utilities", () => {
    expect(cn("px-4 py-2", false && "hidden", "px-6 text-sm")).toBe(
      "py-2 px-6 text-sm",
    );
  });
});
