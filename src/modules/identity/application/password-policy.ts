export const PASSWORD_MIN_LENGTH = 10;

export type PasswordPolicyViolation = "tooShort" | "missingLetter" | "missingDigit";

// docs/back-office/01 §2. The "1 000 most common passwords" check is not implemented yet.
export function checkPasswordPolicy(password: string): PasswordPolicyViolation[] {
  const violations: PasswordPolicyViolation[] = [];
  if (password.length < PASSWORD_MIN_LENGTH) violations.push("tooShort");
  if (!/\p{L}/u.test(password)) violations.push("missingLetter");
  if (!/\d/.test(password)) violations.push("missingDigit");
  return violations;
}
