import { describe, expect, it } from "vitest";
import { goTo, INITIAL_SLIDER, nextIndex, settled, slideClasses } from "./slider-state";

describe("hero slider state", () => {
  it("[FO-02.2] starts on the first slide and loops back to it", () => {
    expect(INITIAL_SLIDER.active).toBe(0);
    expect(nextIndex(0, 2)).toBe(1);
    expect(nextIndex(1, 2)).toBe(0);
  });

  it("[FO-02.2] keeps the previous slide under the entering one during the transition", () => {
    const moving = goTo(INITIAL_SLIDER, 1, 2);

    expect(slideClasses(1, moving, "blur")).toEqual(["is-active", "is-entering"]);
    expect(slideClasses(0, moving, "blur")).toEqual(["is-leaving"]);
    expect(slideClasses(1, settled(moving), "blur")).toEqual(["is-active"]);
    expect(slideClasses(0, settled(moving), "blur")).toEqual([]);
  });

  it("[BO-06.2] a simple fade or no transition at all follows the setting", () => {
    const moving = goTo(INITIAL_SLIDER, 1, 2);

    expect(slideClasses(1, moving, "fade")).toEqual(["is-active", "is-fading-in"]);
    expect(slideClasses(1, moving, "none")).toEqual(["is-active"]);
    expect(slideClasses(0, moving, "none")).toEqual([]);
  });

  it("ignores a jump to the slide already shown", () => {
    expect(goTo(INITIAL_SLIDER, 0, 2)).toBe(INITIAL_SLIDER);
  });
});
