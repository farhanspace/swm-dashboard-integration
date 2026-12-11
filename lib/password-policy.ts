export function passwordIssue(password: string): "PASSWORD_SHORT" | "PASSWORD_WEAK" | null {
  if (password.length < 10 || password.length > 72) return "PASSWORD_SHORT";
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return "PASSWORD_WEAK";
  return null;
}
