const COUNTRY_CODE = "237";
const NATIONAL_LENGTH = 9;

// Cameroonian numbers (docs/front-office/06 §3): 9 national digits starting with 6 (mobile) or 2 (landline),
// typed with or without +237 / 00237, spaces, dots or dashes. Normalized as 2376XXXXXXXX; null otherwise.
export function normalizeCameroonPhone(input: string): string | null {
  if (!/^[+\d\s().-]+$/.test(input.trim())) return null;
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith(`00${COUNTRY_CODE}`)) digits = digits.slice(2 + COUNTRY_CODE.length);
  else if (digits.length === COUNTRY_CODE.length + NATIONAL_LENGTH && digits.startsWith(COUNTRY_CODE)) digits = digits.slice(COUNTRY_CODE.length);
  if (digits.length !== NATIONAL_LENGTH || !/^[26]/.test(digits)) return null;
  return `${COUNTRY_CODE}${digits}`;
}

// 237677123456 → 677 12 34 56, as written in the WhatsApp message.
export function formatCameroonPhone(normalized: string): string {
  const national = normalized.startsWith(COUNTRY_CODE) ? normalized.slice(COUNTRY_CODE.length) : normalized;
  return national.replace(/^(\d{3})(\d{2})(\d{2})(\d{2})$/, "$1 $2 $3 $4");
}

// What to look for in the stored numbers when the team searches by phone (BO-09.5), whatever the typed format.
export function phoneSearchDigits(query: string): string | null {
  const normalized = normalizeCameroonPhone(query);
  if (normalized) return normalized;
  const digits = query.replace(/\D/g, "");
  return digits.length >= 4 && digits.length === query.replace(/[\s+().-]/g, "").length ? digits : null;
}
