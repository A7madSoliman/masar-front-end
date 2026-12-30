// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ar from "../../../messages/ar.json";
import en from "../../../messages/en.json";
import { getDemoAccountCredentials } from "./demo-account";
import { DemoAccountCard } from "./demo-account-card";

describe("getDemoAccountCredentials", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns null by default or when flag/credentials are missing", () => {
    expect(getDemoAccountCredentials({})).toBeNull();
    expect(
      getDemoAccountCredentials({
        show: "false",
        email: "demo@masar.test",
        password: "TestValue1!",
      }),
    ).toBeNull();
    expect(
      getDemoAccountCredentials({
        show: "true",
        email: "demo@masar.test",
        password: "   ",
      }),
    ).toBeNull();
    expect(
      getDemoAccountCredentials({
        show: "true",
        email: "",
        password: "TestValue1!",
      }),
    ).toBeNull();
  });

  it("returns trimmed credentials when NEXT_PUBLIC_SHOW_DEMO_ACCOUNT=true and both values are set", () => {
    vi.stubEnv("NEXT_PUBLIC_SHOW_DEMO_ACCOUNT", "true");
    vi.stubEnv("NEXT_PUBLIC_DEMO_EMAIL", " demo@masar.test ");
    vi.stubEnv("NEXT_PUBLIC_DEMO_PASSWORD", " TestDemoPass1! ");

    expect(getDemoAccountCredentials()).toEqual({
      email: "demo@masar.test",
      password: "TestDemoPass1!",
    });
  });
});

describe("DemoAccountCard", () => {
  it("renders collapsed by default, exposes org/role hint and email, and calls onFill without submitting", () => {
    const onFill = vi.fn();
    const creds = { email: "demo@masar.test", password: "TestDemoPass1!" };

    const { container } = render(
      <DemoAccountCard
        credentials={creds}
        labels={en.auth.login.demo}
        onFill={onFill}
      />,
    );

    const details = container.querySelector("details")!;
    expect(details).not.toHaveAttribute("open");
    expect(screen.getByText(en.auth.login.demo.trigger)).toBeVisible();
    expect(screen.getByText(en.auth.login.demo.badge)).toBeVisible();

    fireEvent.click(container.querySelector("summary")!);
    expect(screen.getByText(en.auth.login.demo.hint)).toBeInTheDocument();
    expect(screen.getByText("demo@masar.test")).toHaveAttribute("dir", "ltr");

    const fillButton = screen.getByRole("button", {
      name: en.auth.login.demo.fillAction,
    });
    expect(fillButton).toHaveAttribute("type", "button");
    fireEvent.click(fillButton);
    expect(onFill).toHaveBeenCalledTimes(1);
    expect(onFill).toHaveBeenCalledWith(creds);
  });

  it("renders cleanly in Arabic RTL with LTR email display and live filled status", () => {
    const creds = { email: "demo@masar.test", password: "TestDemoPass1!" };

    render(
      <div dir="rtl">
        <DemoAccountCard
          credentials={creds}
          labels={ar.auth.login.demo}
          filled
          onFill={() => {}}
        />
      </div>,
    );

    expect(screen.getByText(ar.auth.login.demo.trigger)).toBeInTheDocument();
    expect(screen.getByText("demo@masar.test")).toHaveAttribute("dir", "ltr");
    expect(screen.getByRole("status")).toHaveTextContent(
      ar.auth.login.demo.filledStatus,
    );
  });
});
