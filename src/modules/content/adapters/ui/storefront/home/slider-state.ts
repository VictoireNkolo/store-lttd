export type SliderType = "blur" | "fade" | "none";

export type SliderState = { active: number; previous: number | null };

export const INITIAL_SLIDER: SliderState = { active: 0, previous: null };

export function nextIndex(active: number, count: number): number {
  return count === 0 ? 0 : (active + 1) % count;
}

export function goTo(state: SliderState, index: number, count: number): SliderState {
  if (count === 0 || index === state.active) return state;
  return { active: ((index % count) + count) % count, previous: state.active };
}

export function settled(state: SliderState): SliderState {
  return { active: state.active, previous: null };
}

// Classes of each slide for the stylesheet (A3): the entering slide plays the transition of the chosen type
// while the one leaving stays under it.
export function slideClasses(index: number, state: SliderState, type: SliderType): string[] {
  const transitioning = state.previous !== null && type !== "none";
  if (index === state.active) return transitioning ? ["is-active", type === "blur" ? "is-entering" : "is-fading-in"] : ["is-active"];
  if (index === state.previous && transitioning) return [type === "blur" ? "is-leaving" : "is-fading-out"];
  return [];
}
