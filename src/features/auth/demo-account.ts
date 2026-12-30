export interface DemoAccountCredentials {
  readonly email: string;
  readonly password: string;
}

export interface DemoAccountEnv {
  readonly show?: string;
  readonly email?: string;
  readonly password?: string;
}

/**
 * Resolves opt-in portfolio demo login credentials strictly from public env vars.
 * Returns `null` unless `NEXT_PUBLIC_SHOW_DEMO_ACCOUNT === "true"` AND both
 * `NEXT_PUBLIC_DEMO_EMAIL` and `NEXT_PUBLIC_DEMO_PASSWORD` are non-empty.
 * Zero credentials are hardcoded in source.
 */
export function getDemoAccountCredentials(
  envOverride?: DemoAccountEnv,
): DemoAccountCredentials | null {
  const show = (
    envOverride ? envOverride.show : process.env.NEXT_PUBLIC_SHOW_DEMO_ACCOUNT
  )?.trim();
  if (show !== "true") {
    return null;
  }

  const email = (
    envOverride ? envOverride.email : process.env.NEXT_PUBLIC_DEMO_EMAIL
  )?.trim();
  const password = (
    envOverride ? envOverride.password : process.env.NEXT_PUBLIC_DEMO_PASSWORD
  )?.trim();

  if (!email || !password) {
    return null;
  }

  return { email, password };
}
