import { describe, expect, it } from "vitest";
import { DomainError } from "@/shared/kernel/errors";
import { MediaNotUsable } from "@/shared/kernel/media-references";
import { errorMessageCode } from "./error-message-code";

describe("errorMessageCode", () => {
  it("[BO-07 §5] gives a media of the wrong kind its own message, and keeps the code of any other error", () => {
    class SlugTaken extends DomainError {
      constructor() {
        super("SLUG_ALREADY_TAKEN", "taken");
      }
    }

    expect(errorMessageCode(new MediaNotUsable("wrongKind"))).toBe("MEDIA_WRONG_KIND");
    expect(errorMessageCode(new MediaNotUsable("missingAlt"))).toBe("MEDIA_NOT_USABLE");
    expect(errorMessageCode(new SlugTaken())).toBe("SLUG_ALREADY_TAKEN");
  });
});
