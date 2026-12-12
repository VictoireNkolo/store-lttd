import { DomainError } from "@/shared/kernel/errors";

export const PASSWORD_MIN_LENGTH = 10;

export type PasswordPolicyViolation = "tooShort" | "missingLetter" | "missingDigit";

export class WeakPassword extends DomainError {
  constructor(readonly violations: PasswordPolicyViolation[]) {
    super("WEAK_PASSWORD", `Password does not meet the policy: ${violations.join(", ")}.`);
  }
}

// docs/back-office/01 §2. The "1 000 most common passwords" check is not implemented yet (backlog, lot 1).
export function checkPasswordPolicy(password: string): PasswordPolicyViolation[] {
  const violations: PasswordPolicyViolation[] = [];
  if (password.length < PASSWORD_MIN_LENGTH) violations.push("tooShort");
  if (!/\p{L}/u.test(password)) violations.push("missingLetter");
  if (!/\d/.test(password)) violations.push("missingDigit");
  return violations;
}

export function assertPasswordPolicy(password: string): void {
  const violations = checkPasswordPolicy(password);
  if (violations.length > 0) throw new WeakPassword(violations);
}
