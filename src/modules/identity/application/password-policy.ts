import { DomainError } from "@/shared/kernel/errors";
import commonPasswordList from "./common-passwords.json";

export const PASSWORD_MIN_LENGTH = 10;

export type PasswordPolicyViolation = "tooShort" | "missingLetter" | "missingDigit" | "tooCommon";

export class WeakPassword extends DomainError {
  constructor(readonly violations: PasswordPolicyViolation[]) {
    super("WEAK_PASSWORD", `Password does not meet the policy: ${violations.join(", ")}.`);
  }
}

// Brand terms that must never be a password, on top of the public list.
const BRAND_PASSWORDS = ["ltdd", "ltddstore", "letempsdedieu", "letempsdedieu1", "ltdd2026", "ltddstore2026"];

// Source of common-passwords.json: SecLists, Passwords/Common-Credentials/xato-net-10-million-passwords-1000.txt (lowercased).
const COMMON_PASSWORDS: ReadonlySet<string> = new Set([...commonPasswordList, ...BRAND_PASSWORDS]);

// docs/back-office/01 §2: 10 characters minimum with letters and digits, and not one of the 1 000 most common passwords.
export function checkPasswordPolicy(password: string): PasswordPolicyViolation[] {
  const violations: PasswordPolicyViolation[] = [];
  if (password.length < PASSWORD_MIN_LENGTH) violations.push("tooShort");
  if (!/\p{L}/u.test(password)) violations.push("missingLetter");
  if (!/\d/.test(password)) violations.push("missingDigit");
  if (COMMON_PASSWORDS.has(password.toLowerCase())) violations.push("tooCommon");
  return violations;
}

export function assertPasswordPolicy(password: string): void {
  const violations = checkPasswordPolicy(password);
  if (violations.length > 0) throw new WeakPassword(violations);
}
