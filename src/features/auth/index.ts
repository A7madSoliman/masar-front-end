export { AuthSessionLoading, AuthSessionUnavailable } from "./auth-card-shell";
export { GoogleAuthButton, PasswordInput, PhoneInput } from "./controls";
export { GoogleSignInControl } from "./google-sign-in-control";
export {
  MAX_PASSWORD_UTF8_BYTES,
  formatFullNameError,
  formatLoginPasswordError,
  formatStrongPasswordError,
  mapAuthError,
  mapAuthFieldErrors,
  validFullName,
  validStrongPassword,
  withinPasswordByteLimit,
} from "./error-map";
export { OtpVerificationPanel } from "./otp";
export {
  AuthSessionProvider,
  useAuthSession,
  useOptionalAuthSession,
} from "./session-context";
export type { AuthSessionStatus, AuthSessionValue } from "./session-context";
export {
  simulateAccess,
  validEmail,
  validPassword,
  validPhone,
} from "./simulation";
export type { AuthLabels, Customer } from "./simulation";
