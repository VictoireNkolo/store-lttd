import { describe, expect, it } from "vitest";
import { bulkOutcome } from "./bulk-outcome";

const messages = {
  done: { hide: "{count} élément(s) masqué(s)." },
  failed: "{count} élément(s) non modifié(s) : {names}.",
  failedReason: { INCOMPLETE: "{name} (incomplet)" },
};

describe("bulk outcome [BO-03.2]", () => {
  it("tells what was done and why the others were refused", () => {
    const outcome = bulkOutcome("hide", { done: ["a", "b"], failed: [{ id: "c", name: "Cap", code: "INCOMPLETE" }, { id: "d", name: "d", code: "NOT_FOUND" }] }, messages);
    expect(outcome.ok).toBe("2 élément(s) masqué(s).");
    expect(outcome.error).toBe("2 élément(s) non modifié(s) : Cap (incomplet), d.");
  });

  it("has no error when everything went well", () => {
    expect(bulkOutcome("hide", { done: ["a"], failed: [] }, messages)).toEqual({ ok: "1 élément(s) masqué(s).", error: undefined });
  });

  it("keeps the special replacement patterns of a name as plain text", () => {
    const outcome = bulkOutcome("hide", { done: [], failed: [{ id: "c", name: "Prix $& $1 $$", code: "INCOMPLETE" }] }, messages);
    expect(outcome.error).toBe("1 élément(s) non modifié(s) : Prix $& $1 $$ (incomplet).");
  });
});
