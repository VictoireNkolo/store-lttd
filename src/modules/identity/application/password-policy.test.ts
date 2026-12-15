import { describe, expect, it } from "vitest";
import { checkPasswordPolicy } from "./password-policy";

describe("checkPasswordPolicy", () => {
  it("accepts at least 10 characters with letters and digits", () => {
    expect(checkPasswordPolicy("tamtam2026x")).toEqual([]);
  });

  it("reports every violation", () => {
    expect(checkPasswordPolicy("abc")).toEqual(["tooShort", "missingDigit"]);
    expect(checkPasswordPolicy("7391846205")).toEqual(["missingLetter"]);
  });

  it("[BO-01 §2] refuses a password from the common list, whatever its case", () => {
    expect(checkPasswordPolicy("q1w2e3r4t5")).toEqual(["tooCommon"]);
    expect(checkPasswordPolicy("Q1W2E3R4T5")).toEqual(["tooCommon"]);
    expect(checkPasswordPolicy("123456789a")).toEqual(["tooCommon"]);
  });

  it("[BO-01 §2] refuses the brand terms", () => {
    expect(checkPasswordPolicy("LeTempsDeDieu")).toContain("tooCommon");
    expect(checkPasswordPolicy("LTDD2026")).toContain("tooCommon");
  });
});
