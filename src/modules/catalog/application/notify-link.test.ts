import { describe, expect, it } from "vitest";
import { notifyLink } from "./notify-link";

const TEMPLATE = "Bonjour, pouvez-vous me prévenir quand « {name} » ({ref}) sera disponible ? Merci.";

describe("notifyLink", () => {
  it("[FO-04] builds the WhatsApp link with the product name and reference", () => {
    const link = notifyLink("237 679 175 746", TEMPLATE, { name: "Hoodie Bandeau", ref: "LTDD-HD-011" });

    expect(link?.startsWith("https://wa.me/237679175746?text=")).toBe(true);
    expect(decodeURIComponent(link?.split("text=")[1] ?? "")).toBe("Bonjour, pouvez-vous me prévenir quand « Hoodie Bandeau » (LTDD-HD-011) sera disponible ? Merci.");
  });

  it("offers nothing when the WhatsApp number is not configured", () => {
    expect(notifyLink("", TEMPLATE, { name: "x", ref: "y" })).toBeNull();
    expect(notifyLink("  ", TEMPLATE, { name: "x", ref: "y" })).toBeNull();
  });
});
