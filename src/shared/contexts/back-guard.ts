// The Back button of the browser cannot be cancelled: the page can only be left already. So that a modified form is not
// lost by a stray tap on Back (BO-03.3), the guard puts one extra entry of the same address on top of the history while
// a form is modified ("armed"): Back then only removes that entry, the page stays, and the person is asked.

export type BackGuardState = { dirty: boolean; armed: boolean };

export type BackGuardMove =
  // The person went Back with a modified form: stay on the page and ask.
  | "ask"
  // The form was saved or abandoned since the entry was added: it was only a spare entry, go on back as asked.
  | "skip"
  // Not ours: a normal navigation.
  | "ignore";

// What to do when the browser reports a move in the history (`popstate`).
export function onHistoryMove({ dirty, armed }: BackGuardState): BackGuardMove {
  if (!armed) return "ignore";
  return dirty ? "ask" : "skip";
}

// Whether a spare entry must be added now: a form has just become modified and none is waiting.
export function shouldArm({ dirty, armed }: BackGuardState): boolean {
  return dirty && !armed;
}
