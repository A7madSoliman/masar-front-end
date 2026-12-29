// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  INVITE_TOKEN_STORAGE_KEY,
  clearInviteToken,
  isValidInviteToken,
  readInviteToken,
  saveInviteToken,
} from "./invite-handoff";

const VALID_HEX = "a1b2c3d4".repeat(8);

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("invite-handoff sessionStorage slot", () => {
  it("validates strictly 64-character hexadecimal tokens", () => {
    expect(isValidInviteToken(VALID_HEX)).toBe(true);
    expect(isValidInviteToken(`  ${VALID_HEX.toUpperCase()}  `)).toBe(true);
    expect(isValidInviteToken("a".repeat(63))).toBe(false);
    expect(isValidInviteToken("a".repeat(65))).toBe(false);
    expect(isValidInviteToken("g".repeat(64))).toBe(false);
    expect(isValidInviteToken("")).toBe(false);
  });

  it("persists, reads, and clears strictly inside sessionStorage (never localStorage)", () => {
    expect(saveInviteToken(VALID_HEX)).toBe(true);
    expect(window.sessionStorage.getItem(INVITE_TOKEN_STORAGE_KEY)).toBe(
      VALID_HEX,
    );
    expect(window.localStorage.length).toBe(0);
    expect(readInviteToken()).toBe(VALID_HEX);

    clearInviteToken();
    expect(readInviteToken()).toBe("");
    expect(window.sessionStorage.getItem(INVITE_TOKEN_STORAGE_KEY)).toBeNull();
  });

  it("rejects invalid tokens and purges corrupted stored entries", () => {
    expect(saveInviteToken("not-a-hex-token")).toBe(false);
    expect(window.sessionStorage.getItem(INVITE_TOKEN_STORAGE_KEY)).toBeNull();

    window.sessionStorage.setItem(INVITE_TOKEN_STORAGE_KEY, "corrupted");
    expect(readInviteToken()).toBe("");
    expect(window.sessionStorage.getItem(INVITE_TOKEN_STORAGE_KEY)).toBeNull();
  });

  it("handles sessionStorage errors safely without throwing", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });

    expect(saveInviteToken(VALID_HEX)).toBe(false);
    expect(readInviteToken()).toBe("");
    expect(() => clearInviteToken()).not.toThrow();
  });
});
