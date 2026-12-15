import { describe, expect, it } from "vitest";
import commonPasswords from "./common-passwords.json";
import { checkPasswordPolicy } from "./password-policy";

describe("checkPasswordPolicy", () => {
  it("accepts at least 10 characters with letters and digits", () => {
    expect(checkPasswordPolicy("tamtam2026x")).toEqual([]);
  });

  it("reports every composition violation", () => {
    expect(checkPasswordPolicy("abc")).toEqual(["tooShort", "missingDigit"]);
    expect(checkPasswordPolicy("7391846205")).toEqual(["missingLetter"]);
  });

  describe("[BO-01 §2] common passwords", () => {
    const [common] = commonPasswords;

    it("keeps 1 000 entries that all satisfy the composition rule", () => {
      expect(commonPasswords).toHaveLength(1000);
      expect(commonPasswords.every((entry) => entry.length >= 10 && /\p{L}/u.test(entry) && /\d/.test(entry))).toBe(true);
    });

    it("refuses an entry of the list", () => {
      expect(checkPasswordPolicy(common!)).toEqual(["tooCommon"]);
    });

    it("refuses the same entry with capitals and surrounding spaces", () => {
      expect(checkPasswordPolicy(`  ${common!.toUpperCase()} `)).toContain("tooCommon");
    });

    it("compares the compatibility form (full-width characters)", () => {
      expect(checkPasswordPolicy(common!.replace(/[a-z0-9]/g, (char) => String.fromCharCode(char.charCodeAt(0) + 0xfee0)))).toContain("tooCommon");
    });

    it("refuses the brand padded with digits or symbols", () => {
      for (const password of ["LeTempsDeDieu2026", "ltdd!2026!!!!", "LTDD-LTDD-2026", "  Ltdd20262026"]) {
        expect(checkPasswordPolicy(password), password).toContain("tooCommon");
      }
    });

    it("accepts the brand next to other letters, and a strong password", () => {
      expect(checkPasswordPolicy("Ltdd2026store")).toEqual([]);
      expect(checkPasswordPolicy("Kwa7-bonanjo-Tam9")).toEqual([]);
    });
  });
});
