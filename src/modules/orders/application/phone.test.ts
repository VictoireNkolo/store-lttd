import { describe, expect, it } from "vitest";
import { formatOrderReference, referenceDay } from "./order-reference";
import { formatCameroonPhone, normalizeCameroonPhone, phoneSearchDigits } from "./phone";

describe("Cameroonian phone numbers", () => {
  it.each(["677 12 34 56", "677123456", "+237 677 12 34 56", "237677123456", "00237677123456", "677-12-34-56", "+237 (6) 77.12.34.56"])(
    "normalizes %s to 237677123456",
    (input) => {
      expect(normalizeCameroonPhone(input)).toBe("237677123456");
    },
  );

  it.each(["", "12345", "577123456", "6771234567", "abc677123456", "+33 6 12 34 56 78"])("refuses %s", (input) => {
    expect(normalizeCameroonPhone(input)).toBeNull();
  });

  it("formats a normalized number for the message", () => {
    expect(formatCameroonPhone("237677123456")).toBe("677 12 34 56");
  });

  it("[BO-09.5] finds the digits to search whatever the typed format", () => {
    expect(phoneSearchDigits("+237 677 12 34 56")).toBe("237677123456");
    expect(phoneSearchDigits("677 12 34 56")).toBe("237677123456");
    expect(phoneSearchDigits("677 12")).toBe("67712");
    expect(phoneSearchDigits("CMD-261201")).toBeNull();
  });
});

describe("order reference (decision D3)", () => {
  it("formats {prefix}-{YYMMDD}-{NNNN}", () => {
    expect(formatOrderReference("CMD", "261201", 7)).toBe("CMD-261201-0007");
    expect(formatOrderReference("LTDD", "261201", 12_345)).toBe("LTDD-261201-12345");
  });

  it("takes the day in Africa/Douala, not in UTC", () => {
    expect(referenceDay(new Date("2026-12-01T23:30:00Z"))).toBe("261202");
    expect(referenceDay(new Date("2026-12-01T22:59:59Z"))).toBe("261201");
  });
});
