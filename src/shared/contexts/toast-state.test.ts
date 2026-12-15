import { describe, expect, it } from "vitest";
import { MAX_VISIBLE_TOASTS, toastReducer, type Toast } from "./toast-state";

const toast = (id: number, message = `message ${id}`, tone: Toast["tone"] = "success"): Toast => ({ id, tone, message });

describe("toastReducer [BO-03 §5]", () => {
  it("adds a toast at the end", () => {
    expect(toastReducer([toast(1)], { type: "push", toast: toast(2) })).toEqual([toast(1), toast(2)]);
  });

  it("removes a dismissed toast", () => {
    expect(toastReducer([toast(1), toast(2)], { type: "dismiss", id: 1 })).toEqual([toast(2)]);
  });

  it("replaces an identical message pushed twice in a row", () => {
    const result = toastReducer([toast(1, "Enregistré.")], { type: "push", toast: toast(2, "Enregistré.") });
    expect(result).toEqual([toast(2, "Enregistré.")]);
  });

  it("replaces an identical message that is not the last one instead of stacking a copy", () => {
    const result = toastReducer([toast(1, "Enregistré."), toast(2, "Page publiée.")], { type: "push", toast: toast(3, "Enregistré.") });
    expect(result).toEqual([toast(2, "Page publiée."), toast(3, "Enregistré.")]);
  });

  it("keeps an error apart from a success with the same text", () => {
    expect(toastReducer([toast(1, "x", "success")], { type: "push", toast: toast(2, "x", "error") })).toHaveLength(2);
  });

  it("keeps only the most recent toasts", () => {
    let toasts: Toast[] = [];
    for (let id = 1; id <= MAX_VISIBLE_TOASTS + 2; id += 1) toasts = toastReducer(toasts, { type: "push", toast: toast(id) });
    expect(toasts).toHaveLength(MAX_VISIBLE_TOASTS);
    expect(toasts[0]?.id).toBe(3);
  });
});
