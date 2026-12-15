// Delay between the last keystroke and the search of a list (docs/back-office/03 §2).
export const SEARCH_DELAY_MS = 250;

// Runs only the last scheduled work once `delayMs` passed without a new one.
export function createDebouncer(delayMs: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    schedule(work: () => void): void {
      if (timer !== undefined) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = undefined;
        work();
      }, delayMs);
    },
    cancel(): void {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
    },
  };
}
