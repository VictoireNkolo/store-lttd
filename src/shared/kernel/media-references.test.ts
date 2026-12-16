import { describe, expect, it } from "vitest";
import { areMediaUsable, assertUsableMedia, type MediaUsability } from "./media-references";

const reader: MediaUsability = {
  usabilityOf: async () => [
    { id: "photo", hasAlt: true, kind: "image" },
    { id: "logo", hasAlt: true, kind: "svg" },
    { id: "document", hasAlt: true, kind: "pdf" },
    { id: "bare", hasAlt: false, kind: "image" },
  ],
};

describe("assertUsableMedia", () => {
  it("accepts existing media with their alternative text, and nothing to check", async () => {
    await expect(assertUsableMedia(reader, ["photo", null, undefined, "photo"])).resolves.toBeUndefined();
    await expect(assertUsableMedia(reader, [])).resolves.toBeUndefined();
  });

  it("refuses a missing media and one without alternative text, unless it is optional", async () => {
    await expect(assertUsableMedia(reader, ["ghost"])).rejects.toMatchObject({ reason: "missing" });
    await expect(assertUsableMedia(reader, ["bare"])).rejects.toMatchObject({ reason: "missingAlt" });
    await expect(assertUsableMedia(reader, ["bare"], { altOptional: true })).resolves.toBeUndefined();
  });

  it("[BO-07 §5] refuses a media whose kind is not allowed", async () => {
    await expect(assertUsableMedia(reader, ["photo", "logo"], { kinds: ["image", "svg"] })).resolves.toBeUndefined();
    await expect(assertUsableMedia(reader, ["document"], { kinds: ["image", "svg"] })).rejects.toMatchObject({ code: "MEDIA_NOT_USABLE", reason: "wrongKind" });
    await expect(assertUsableMedia(reader, ["logo"], { kinds: ["image"] })).rejects.toMatchObject({ reason: "wrongKind" });
  });

  it("[M1] [M2] reserves the media for the attachment (sorted, without duplicates) before reading them, and only when there is something to check", async () => {
    const calls: string[] = [];
    const reserving: MediaUsability = {
      reserveForAttachment: async (ids) => {
        calls.push(`reserve ${ids.join(",")}`);
      },
      usabilityOf: async (ids) => {
        calls.push(`read ${ids.join(",")}`);
        return ids.map((id) => ({ id, hasAlt: true, kind: "image" as const }));
      },
    };

    await assertUsableMedia(reserving, ["photo-b", null, "photo-a", "photo-b"]);
    await assertUsableMedia(reserving, [null]);
    expect(await areMediaUsable(reserving, ["photo-c"])).toBe(true);

    expect(calls).toEqual(["reserve photo-a,photo-b", "read photo-b,photo-a", "reserve photo-c", "read photo-c"]);
  });

  it("refuses a media of unknown kind when kinds are required", async () => {
    const legacy: MediaUsability = { usabilityOf: async () => [{ id: "photo", hasAlt: true }] };

    await expect(assertUsableMedia(legacy, ["photo"], { kinds: ["image"] })).rejects.toMatchObject({ reason: "wrongKind" });
    await expect(assertUsableMedia(legacy, ["photo"])).resolves.toBeUndefined();
  });
});
