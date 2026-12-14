import { describe, expect, it } from "vitest";
import { readStoredUtm, rememberUtm, utmForOrder, utmFromSearch } from "./utm-storage";

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
}

describe("utm storage", () => {
  it("[FO-08 §3] keeps only the utm_* parameters of the landing address", () => {
    expect(utmFromSearch("?utm_source=facebook&utm_medium=partage&page=2&utm_campaign=")).toEqual({ utm_source: "facebook", utm_medium: "partage" });
    expect(utmFromSearch("?page=2")).toBeNull();
  });

  it("remembers the landing for the session and joins it to the order from another page", () => {
    const storage = fakeStorage();
    rememberUtm(storage, "?utm_source=tiktok&utm_medium=partage");
    expect(utmForOrder(storage, "")).toEqual({ utm_source: "tiktok", utm_medium: "partage" });
  });

  it("a landing without utm leaves the remembered origin, a new utm replaces it", () => {
    const storage = fakeStorage();
    rememberUtm(storage, "?utm_source=tiktok");
    rememberUtm(storage, "?page=1");
    expect(readStoredUtm(storage)).toEqual({ utm_source: "tiktok" });
    rememberUtm(storage, "?utm_source=whatsapp");
    expect(readStoredUtm(storage)).toEqual({ utm_source: "whatsapp" });
  });

  it("ignores a corrupted storage", () => {
    expect(readStoredUtm(fakeStorage({ "ltdd-utm": "{nope" }))).toBeNull();
    expect(readStoredUtm(fakeStorage({ "ltdd-utm": '{"evil":"x","utm_source":"a"}' }))).toEqual({ utm_source: "a" });
  });
});
