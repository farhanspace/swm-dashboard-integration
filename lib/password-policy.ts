export function passwordIssue(password: string): "PASSWORD_REQUIRED" | "PASSWORD_LONG" | null {
  if (!password) return "PASSWORD_REQUIRED";
  if (password.length > 72) return "PASSWORD_LONG";
  return null;
}
