/**
 * Pure authentication validation and redirect helpers for Molmitra.
 */

export function sanitizeRedirectPath(
  nextPath: string | null | undefined,
  fallback = "/dashboard"
): string {
  if (!nextPath) return fallback;
  const trimmed = nextPath.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  // Avoid redirect loops back to auth pages
  if (
    trimmed === "/login" ||
    trimmed === "/signup" ||
    trimmed.startsWith("/login?") ||
    trimmed.startsWith("/signup?")
  ) {
    return fallback;
  }
  return trimmed;
}

export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) return "Please enter your email address.";
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailPattern.test(trimmed)) {
    return "Enter a valid email address (for example, name@example.com).";
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) return "Please enter your password.";
  if (password.length < 8) {
    return "Password must be at least 8 characters long.";
  }
  return null;
}

export function friendlyAuthError(rawMessage: string): string {
  const msg = rawMessage.toLowerCase();
  if (msg.includes("invalid login credentials")) {
    return "Incorrect email or password. Please check and try again.";
  }
  if (msg.includes("email not confirmed")) {
    return "Please confirm your email address using the link we sent you before logging in.";
  }
  if (msg.includes("user already registered")) {
    return "An account with this email already exists. Try logging in instead.";
  }
  if (msg.includes("rate limit")) {
    return "Too many attempts right now. Please wait a moment and try again.";
  }
  if (msg.includes("same password")) {
    return "Please choose a new password that is different from your current one.";
  }
  return rawMessage || "Something went wrong. Please try again.";
}
