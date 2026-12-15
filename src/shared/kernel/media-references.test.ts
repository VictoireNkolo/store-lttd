import { describe, expect, it } from "vitest";
import { DomainError } from "./errors";
import { assertUsableMedia, errorMessageCode, MediaNotUsable, type MediaUsability } from "./media-references";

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

  it("refuses a media of unknown kind when kinds are required", async () => {
    const legacy: MediaUsability = { usabilityOf: async () => [{ id: "photo", hasAlt: true }] };

    await expect(assertUsableMedia(legacy, ["photo"], { kinds: ["image"] })).rejects.toMatchObject({ reason: "wrongKind" });
    await expect(assertUsableMedia(legacy, ["photo"])).resolves.toBeUndefined();
  });
});

describe("errorMessageCode", () => {
  it("[BO-07 §5] gives a media of the wrong kind its own message, and keeps the code of any other error", () => {
    expect(errorMessageCode(new MediaNotUsable("wrongKind"))).toBe("MEDIA_WRONG_KIND");
    expect(errorMessageCode(new MediaNotUsable("missingAlt"))).toBe("MEDIA_NOT_USABLE");
    class SlugTaken extends DomainError {
      constructor() {
        super("SLUG_ALREADY_TAKEN", "taken");
      }
    }
    expect(errorMessageCode(new SlugTaken())).toBe("SLUG_ALREADY_TAKEN");
  });
});
