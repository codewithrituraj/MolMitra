import { describe, expect, it } from "vitest";
import {
  friendlyAuthError,
  sanitizeRedirectPath,
  validateEmail,
  validatePassword,
} from "./auth-utils";

describe("sanitizeRedirectPath", () => {
  it("keeps safe relative paths", () => {
    expect(sanitizeRedirectPath("/watchlist")).toBe("/watchlist");
    expect(sanitizeRedirectPath("/alerts?product=123")).toBe("/alerts?product=123");
  });

  it("blocks open redirects and auth loops", () => {
    expect(sanitizeRedirectPath("https://evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("//evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/login")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/signup?next=/x")).toBe("/dashboard");
    expect(sanitizeRedirectPath(null)).toBe("/dashboard");
  });
});

describe("validateEmail & validatePassword", () => {
  it("validates email format cleanly", () => {
    expect(validateEmail("")).toBeTruthy();
    expect(validateEmail("not-an-email")).toBeTruthy();
    expect(validateEmail("friend@molmitra.in")).toBeNull();
  });

  it("enforces minimum password length", () => {
    expect(validatePassword("")).toBeTruthy();
    expect(validatePassword("short")).toBeTruthy();
    expect(validatePassword("strongpass123")).toBeNull();
  });
});

describe("friendlyAuthError", () => {
  it("translates Supabase errors into plain language", () => {
    expect(friendlyAuthError("Invalid login credentials")).toContain("Incorrect email or password");
    expect(friendlyAuthError("User already registered")).toContain("already exists");
  });
});
