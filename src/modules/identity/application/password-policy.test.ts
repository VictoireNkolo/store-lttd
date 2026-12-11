import { describe, expect, it } from "vitest";
import { checkPasswordPolicy } from "./password-policy";

describe("checkPasswordPolicy", () => {
  it("accepts at least 10 characters with letters and digits", () => {
    expect(checkPasswordPolicy("tamtam2026x")).toEqual([]);
  });

  it("reports every violation", () => {
    expect(checkPasswordPolicy("abc")).toEqual(["tooShort", "missingDigit"]);
    expect(checkPasswordPolicy("1234567890")).toEqual(["missingLetter"]);
  });
});
