import { DomainError } from "@/shared/kernel/errors";
import commonPasswordList from "./common-passwords.json";

export const PASSWORD_MIN_LENGTH = 10;

export type PasswordPolicyViolation = "tooShort" | "missingLetter" | "missingDigit" | "tooCommon";

export class WeakPassword extends DomainError {
  constructor(readonly violations: PasswordPolicyViolation[]) {
    super("WEAK_PASSWORD", `Password does not meet the policy: ${violations.join(", ")}.`);
  }
}

const BRAND_TERMS = ["ltdd", "letempsdedieu"];

// common-passwords.json: the first 1 000 entries that satisfy the composition rule (10 characters, a letter, a digit)
// of SecLists Passwords/Common-Credentials/xato-net-10-million-passwords-1000000.txt (ordered by frequency),
// normalised with `normalizePassword`.
const COMMON_PASSWORDS: ReadonlySet<string> = new Set(commonPasswordList);

// Used for the comparison only: the password that is hashed is never changed.
function normalizePassword(password: string): string {
  return password.normalize("NFKC").trim().toLowerCase();
}

// A brand term padded only with digits or symbols ("LeTempsDeDieu2026", "ltdd!2026!!!!"); a term next to other letters is allowed.
function isBrandWithFiller(normalized: string): boolean {
  if (!BRAND_TERMS.some((term) => normalized.includes(term))) return false;
  const rest = BRAND_TERMS.reduce((text, term) => text.replaceAll(term, ""), normalized);
  return !/\p{L}/u.test(rest);
}

function isTooCommon(password: string): boolean {
  const normalized = normalizePassword(password);
  return COMMON_PASSWORDS.has(normalized) || isBrandWithFiller(normalized);
}

// docs/back-office/01 §2: 10 characters minimum with letters and digits, and not one of the 1 000 most common passwords.
export function checkPasswordPolicy(password: string): PasswordPolicyViolation[] {
  const violations: PasswordPolicyViolation[] = [];
  if (password.length < PASSWORD_MIN_LENGTH) violations.push("tooShort");
  if (!/\p{L}/u.test(password)) violations.push("missingLetter");
  if (!/\d/.test(password)) violations.push("missingDigit");
  if (isTooCommon(password)) violations.push("tooCommon");
  return violations;
}

export function assertPasswordPolicy(password: string): void {
  const violations = checkPasswordPolicy(password);
  if (violations.length > 0) throw new WeakPassword(violations);
}
