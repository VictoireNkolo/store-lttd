import { describe, expect, it } from "vitest";
import { onHistoryMove, shouldArm } from "./back-guard";

describe("Back button guard [BO-03.3]", () => {
  it("asks before going back when a form is modified and the spare history entry is in place", () => {
    expect(onHistoryMove({ dirty: true, armed: true })).toBe("ask");
  });

  it("goes on back by itself when the form was saved meanwhile: the spare entry must not cost an extra tap", () => {
    expect(onHistoryMove({ dirty: false, armed: true })).toBe("skip");
  });

  it("leaves every other move of the history alone, so that normal navigation is never disturbed", () => {
    expect(onHistoryMove({ dirty: false, armed: false })).toBe("ignore");
    expect(onHistoryMove({ dirty: true, armed: false })).toBe("ignore");
  });

  it("adds the spare entry once, when a form becomes modified", () => {
    expect(shouldArm({ dirty: true, armed: false })).toBe(true);
    expect(shouldArm({ dirty: true, armed: true })).toBe(false);
    expect(shouldArm({ dirty: false, armed: false })).toBe(false);
  });
});
