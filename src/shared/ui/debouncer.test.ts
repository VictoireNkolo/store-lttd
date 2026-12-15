import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SEARCH_DELAY_MS, createDebouncer } from "./debouncer";

describe("search debouncer [BO-03.2]", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("waits 250 ms after the last keystroke before searching", () => {
    const search = vi.fn();
    const debouncer = createDebouncer(SEARCH_DELAY_MS);

    debouncer.schedule(search);
    vi.advanceTimersByTime(SEARCH_DELAY_MS - 1);
    expect(search).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(search).toHaveBeenCalledTimes(1);
  });

  it("runs only the last search of a burst of keystrokes", () => {
    const first = vi.fn();
    const last = vi.fn();
    const debouncer = createDebouncer(SEARCH_DELAY_MS);

    debouncer.schedule(first);
    vi.advanceTimersByTime(100);
    debouncer.schedule(last);
    vi.advanceTimersByTime(SEARCH_DELAY_MS);

    expect(first).not.toHaveBeenCalled();
    expect(last).toHaveBeenCalledTimes(1);
  });

  it("does nothing once cancelled", () => {
    const search = vi.fn();
    const debouncer = createDebouncer(SEARCH_DELAY_MS);

    debouncer.schedule(search);
    debouncer.cancel();
    vi.advanceTimersByTime(SEARCH_DELAY_MS * 2);

    expect(search).not.toHaveBeenCalled();
  });
});
