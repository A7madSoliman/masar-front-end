// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui/button";

describe("Button", () => {
  it("defaults to type='button' and triggers onClick when enabled", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Book now</Button>);

    const button = screen.getByRole("button", { name: "Book now" });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toBeEnabled();

    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("supports disabled state without firing click handlers", () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Unavailable
      </Button>,
    );

    const button = screen.getByRole("button", { name: "Unavailable" });
    expect(button).toBeDisabled();

    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("exposes aria-busy and disables interaction while loading", () => {
    const onClick = vi.fn();
    render(
      <Button loading loadingLabel="Submitting request" onClick={onClick}>
        Submit
      </Button>,
    );

    const button = screen.getByRole("button", { name: "Submitting request" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");

    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("provides accessible screen-reader loading label for icon buttons", () => {
    render(
      <Button size="icon" loading loadingLabel="Loading action">
        Go
      </Button>,
    );

    const button = screen.getByRole("button", { name: "Loading action" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
  });
});
