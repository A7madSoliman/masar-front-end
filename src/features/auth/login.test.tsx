// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuthUser } from "@/lib/api/auth";
import en from "../../../messages/en.json";
import { Login } from "./login";
import { AuthSessionProvider } from "./session-context";

const mockReplace = vi.fn();
vi.mock("@/lib/i18n/navigation", () => ({
  useRouter: () => ({ replace: mockReplace }),
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string | { pathname: string; query?: Record<string, string> };
    children: React.ReactNode;
  }) => {
    const resolved =
      typeof href === "string"
        ? href
        : `${href.pathname}${href.query ? `?${new URLSearchParams(href.query).toString()}` : ""}`;
    return (
      <a href={resolved} {...rest}>
        {children}
      </a>
    );
  },
}));

const labels = en.auth;
const password = "LoginDemo123";
const button = (name: string) => screen.getByRole("button", { name });

const personalUser: AuthUser = {
  id: "usr_1",
  email: "user@example.com",
  fullName: "Tarek El-Masry",
  phone: "+201005551234",
  emailVerified: true,
  emailVerifiedAt: "2026-11-01T09:00:00.000Z",
  createdAt: "2026-11-01T09:00:00.000Z",
  memberships: [],
};

const corporateUser: AuthUser = {
  ...personalUser,
  email: "layla@nukhba.example",
  fullName: "Layla Mansour",
  memberships: [
    {
      memberId: "mem_1",
      organizationId: "org_1",
      organizationName: "Nukhba Executive Group",
      role: "admin",
      status: "active",
      joinedAt: "2026-11-01T09:00:00.000Z",
    },
  ],
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function fill(id: string, value: string) {
  fireEvent.change(document.getElementById(id)!, { target: { value } });
}

function signIn(address = "user@example.com", secret = password) {
  fill("email", address);
  fill("password", secret);
  fireEvent.click(button(labels.login.submit));
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  delete window.google;
  mockReplace.mockReset();
  window.history.replaceState(null, "", "/");
});

it("renders the Figma-aligned header, fields, options row and signup link", () => {
  render(<Login labels={labels} />);
  const heading = screen.getByRole("heading", { level: 1 });
  expect(heading).toHaveTextContent(labels.login.title);
  expect(screen.getByText(labels.login.subtitle)).toBeVisible();

  const email = document.getElementById("email")!;
  expect(email).toHaveAttribute("type", "email");
  expect(email).toHaveAttribute("autocomplete", "email");
  expect(email).toHaveAttribute("aria-required", "true");

  const secret = document.getElementById("password")!;
  expect(secret).toHaveAttribute("type", "password");
  expect(secret).toHaveAttribute("autocomplete", "current-password");
  expect(secret).toHaveAttribute("aria-required", "true");

  expect(
    screen.getByRole("checkbox", { name: labels.login.remember }),
  ).toBeChecked();
  expect(
    screen.getByRole("link", { name: labels.login.forgot }),
  ).toHaveAttribute("href", "/forgot-password");
  expect(
    screen.getByRole("link", { name: labels.login.createAccount }),
  ).toHaveAttribute("href", "/signup");
});

it("validates email and password inline and lets the user inspect the password", () => {
  render(<Login labels={labels} />);
  fireEvent.click(button(labels.login.submit));
  expect(screen.getByText(labels.badEmail)).toBeVisible();
  expect(screen.getByText(labels.passwordRequired)).toBeVisible();
  expect(document.getElementById("email")).toHaveFocus();

  fill("email", "user@example.com");
  fill("password", "short");
  fireEvent.click(button(labels.login.submit));
  expect(screen.queryByText(labels.badEmail)).toBeNull();
  expect(screen.getByText(labels.badPassword)).toBeVisible();
  expect(document.getElementById("password")).toHaveFocus();

  fill("password", `${"ب".repeat(36)}a1`);
  fireEvent.click(button(labels.login.submit));
  expect(screen.getByText(labels.passwordTooLong)).toBeVisible();

  fireEvent.click(button(labels.show));
  expect(document.getElementById("password")).toHaveAttribute("type", "text");
  fireEvent.click(button(labels.hide));
  expect(document.getElementById("password")).toHaveAttribute(
    "type",
    "password",
  );
});

it("maps 401 INVALID_CREDENTIALS into a localized alert and retries cleanly", async () => {
  const fetchSpy = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(
      jsonResponse(
        {
          status: "fail",
          data: {
            code: "INVALID_CREDENTIALS",
            message: "Invalid email or password",
          },
        },
        401,
      ),
    )
    .mockResolvedValueOnce(
      jsonResponse({ status: "success", data: { user: personalUser } }, 200),
    );

  render(<Login labels={labels} />);
  signIn("wrong@example.com");

  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent(labels.errors.invalidCredentials);
  expect(fetchSpy).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/v1\/auth\/login$/),
    expect.objectContaining({ method: "POST", credentials: "include" }),
  );

  fill("email", "user@example.com");
  fireEvent.click(button(labels.login.submit));

  await waitFor(() => {
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      labels.login.success,
    );
  });
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.queryByRole("link", { name: labels.dashboard })).toBeNull();
  expect(window.localStorage.length).toBe(0);
  expect(window.sessionStorage.length).toBe(0);
});

it("shows corporate dashboard navigation on success for Single Identity corporate members", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
    jsonResponse({ status: "success", data: { user: corporateUser } }, 200),
  );

  render(<Login labels={labels} />);
  signIn("layla@nukhba.example");

  await waitFor(() => {
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      labels.login.success,
    );
  });
  expect(screen.getByRole("link", { name: labels.booking })).toHaveAttribute(
    "href",
    "/booking",
  );
  expect(screen.getByRole("link", { name: labels.account })).toHaveAttribute(
    "href",
    "/account",
  );
  expect(screen.getByRole("link", { name: labels.dashboard })).toHaveAttribute(
    "href",
    "/dashboard",
  );
  expect(screen.getByRole("link", { name: labels.home })).toHaveAttribute(
    "href",
    "/",
  );
});

it("shows unavailable notice for unconfigured Google sign-in without sending a fake token", async () => {
  vi.stubEnv("NEXT_PUBLIC_GOOGLE_CLIENT_ID", "");
  const fetchSpy = vi.spyOn(globalThis, "fetch");

  render(<Login labels={labels} />);
  fireEvent.click(button(labels.google));

  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent(labels.errors.googleNotConfigured);
  expect(fetchSpy).not.toHaveBeenCalled();
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    labels.login.title,
  );
});

it("completes configured GIS Google sign-in and maps 409 conflicts cleanly", async () => {
  vi.stubEnv(
    "NEXT_PUBLIC_GOOGLE_CLIENT_ID",
    "test-client.apps.googleusercontent.com",
  );
  let capturedCallback!: (response: { credential?: string }) => void;
  window.google = {
    accounts: {
      id: {
        initialize: (config) => {
          capturedCallback = config.callback;
        },
        renderButton: () => {},
      },
    },
  };

  const fetchSpy = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(
      jsonResponse(
        {
          status: "fail",
          data: {
            code: "GOOGLE_ACCOUNT_CONFLICT",
            message: "Conflict",
          },
        },
        409,
      ),
    )
    .mockResolvedValueOnce(
      jsonResponse({ status: "success", data: { user: corporateUser } }, 200),
    );

  render(<Login labels={labels} />);
  await waitFor(() => {
    expect(capturedCallback).toBeTypeOf("function");
  });

  capturedCallback({ credential: "gis-token-conflict" });
  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent(labels.errors.googleAccountConflict);

  capturedCallback({ credential: "gis-token-ok" });
  await waitFor(() => {
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      labels.login.success,
    );
  });
  expect(fetchSpy).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/v1\/auth\/google$/),
    expect.objectContaining({
      method: "POST",
      credentials: "include",
      body: JSON.stringify({ idToken: "gis-token-ok" }),
    }),
  );
  expect(screen.getByRole("link", { name: labels.dashboard })).toHaveAttribute(
    "href",
    "/dashboard",
  );
});

it("maps 429 rate limiting into a localized alert", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
    jsonResponse(
      {
        status: "fail",
        data: {
          code: "RATE_LIMIT_EXCEEDED",
          message: "Too many authentication attempts.",
        },
      },
      429,
    ),
  );

  render(<Login labels={labels} />);
  signIn();

  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent(labels.errors.rateLimited);
});

it("preserves safe ?next= invite return path across signup link and redirects after login", async () => {
  window.history.replaceState(
    null,
    "",
    `/en/login?next=${encodeURIComponent("/en/dashboard/accept-invite")}`,
  );
  vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
    jsonResponse({ status: "success", data: { user: personalUser } }, 200),
  );

  render(<Login labels={labels} locale="en" />);
  expect(
    screen.getByRole("link", { name: labels.login.createAccount }),
  ).toHaveAttribute(
    "href",
    `/signup?next=${encodeURIComponent("/en/dashboard/accept-invite")}`,
  );

  signIn();
  await waitFor(() => {
    expect(mockReplace).toHaveBeenCalledWith("/dashboard/accept-invite");
  });
});

it("hides the portfolio demo quick-fill card by default when env flags are unset", () => {
  const { container } = render(<Login labels={labels} />);
  expect(container.querySelector("[data-demo-account-card]")).toBeNull();
});

it("renders the demo quick-fill card when enabled, fills fields, clears errors, focuses submit, and never auto-submits", () => {
  vi.stubEnv("NEXT_PUBLIC_SHOW_DEMO_ACCOUNT", "true");
  vi.stubEnv("NEXT_PUBLIC_DEMO_EMAIL", "demo@masar.test");
  vi.stubEnv("NEXT_PUBLIC_DEMO_PASSWORD", "DemoTestPass1!");
  const fetchSpy = vi.spyOn(globalThis, "fetch");

  const { container } = render(<Login labels={labels} />);
  const demoCard = container.querySelector("[data-demo-account-card]");
  expect(demoCard).not.toBeNull();

  // Trigger inline validation errors first to confirm quick-fill clears them.
  fireEvent.click(button(labels.login.submit));
  expect(screen.getByText(labels.badEmail)).toBeVisible();
  expect(screen.getByText(labels.passwordRequired)).toBeVisible();

  fireEvent.click(demoCard!.querySelector("summary")!);
  fireEvent.click(button(labels.login.demo.fillAction));

  expect((document.getElementById("email") as HTMLInputElement).value).toBe(
    "demo@masar.test",
  );
  expect((document.getElementById("password") as HTMLInputElement).value).toBe(
    "DemoTestPass1!",
  );
  expect(screen.queryByText(labels.badEmail)).toBeNull();
  expect(screen.queryByText(labels.passwordRequired)).toBeNull();
  expect(button(labels.login.submit)).toHaveFocus();
  expect(fetchSpy).not.toHaveBeenCalled();
});

describe("authenticated session guard", () => {
  function renderWithSession() {
    return render(
      <AuthSessionProvider>
        <Login labels={labels} />
      </AuthSessionProvider>,
    );
  }

  it("renders a neutral checking-session skeleton without any sign-in action while /auth/me is pending", () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(
      () => new Promise<Response>(() => {}),
    );
    const { container } = renderWithSession();

    const loading = container.querySelector("[data-auth-session-loading]");
    expect(loading).not.toBeNull();
    expect(loading).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText(labels.checkingSession)).toBeVisible();
    expect(document.getElementById("email")).toBeNull();
    expect(
      screen.queryByRole("button", { name: labels.login.submit }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: labels.login.createAccount }),
    ).not.toBeInTheDocument();
  });

  it("shows a neutral session error with retry and no sign-in form when /auth/me fails persistently", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new TypeError("Failed to fetch"));
    const { container } = renderWithSession();

    await waitFor(
      () => {
        expect(
          container.querySelector("[data-auth-session-error]"),
        ).not.toBeNull();
      },
      { timeout: 2500 },
    );
    expect(
      container.querySelector("[data-auth-session-error]"),
    ).toHaveTextContent(labels.sessionUnavailable);
    expect(document.getElementById("email")).toBeNull();
    expect(
      screen.queryByRole("button", { name: labels.login.submit }),
    ).not.toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(3);

    fireEvent.click(screen.getByRole("button", { name: labels.sessionRetry }));
    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(4);
      expect(
        container.querySelector("[data-auth-session-loading]"),
      ).not.toBeNull();
    });
  });

  it("redirects an already-authenticated visitor from /login to /account without showing the form", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse({ status: "success", data: { user: personalUser } }, 200),
    );
    const { container } = renderWithSession();

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/account");
    });
    expect(document.getElementById("email")).toBeNull();
    expect(
      screen.queryByRole("button", { name: labels.login.submit }),
    ).not.toBeInTheDocument();
    expect(
      container.querySelector("[data-auth-session-loading]"),
    ).not.toBeNull();
  });

  it("preserves a safe ?next= return path when redirecting an authenticated visitor", async () => {
    window.history.replaceState(
      null,
      "",
      `/en/login?next=${encodeURIComponent("/en/dashboard/accept-invite")}`,
    );
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse({ status: "success", data: { user: personalUser } }, 200),
    );
    renderWithSession();

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/dashboard/accept-invite");
    });
  });

  it("keeps the in-page success card after login without triggering the authenticated redirect guard", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        jsonResponse(
          {
            status: "fail",
            data: { code: "UNAUTHORIZED", message: "Authentication required" },
          },
          401,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse({ status: "success", data: { user: personalUser } }, 200),
      );

    renderWithSession();
    await waitFor(() => {
      expect(document.getElementById("email")).not.toBeNull();
    });

    signIn();
    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        labels.login.success,
      );
    });
    expect(mockReplace).not.toHaveBeenCalled();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});
