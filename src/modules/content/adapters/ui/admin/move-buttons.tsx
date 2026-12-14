"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { startTransition, useActionState } from "react";
import type { ActionState } from "@/shared/ui/action-form";

type MoveButtonsProps = {
  action: (previous: ActionState, formData: FormData) => Promise<ActionState>;
  // Fields identifying the item (id, or key).
  fields: Record<string, string>;
  upLabel: string;
  downLabel: string;
  disableUp?: boolean;
  disableDown?: boolean;
};

// Keyboard-friendly alternative to drag and drop: moves an item one place up or down. The direction is written
// into the submitted data here: a submit button's own value did not reach the Server Action in the browser.
export function MoveButtons({ action, fields, upLabel, downLabel, disableUp, disableDown }: MoveButtonsProps) {
  const [state, dispatch, pending] = useActionState<ActionState, FormData>(action, {});
  const button = "grid size-11 place-items-center rounded-s border border-border disabled:opacity-50";

  function move(direction: "up" | "down") {
    const data = new FormData();
    for (const [name, value] of Object.entries(fields)) data.set(name, value);
    data.set("direction", direction);
    startTransition(() => dispatch(data));
  }

  return (
    <div className="flex items-center gap-1">
      <button type="button" onClick={() => move("up")} disabled={pending || disableUp} aria-label={upLabel} className={button}>
        <ArrowUp size={16} strokeWidth={2} aria-hidden="true" />
      </button>
      <button type="button" onClick={() => move("down")} disabled={pending || disableDown} aria-label={downLabel} className={button}>
        <ArrowDown size={16} strokeWidth={2} aria-hidden="true" />
      </button>
      {state.error ? <span role="alert" className="text-small text-danger-text">{state.error}</span> : null}
      {state.ok ? <span role="status" className="text-small text-muted">{state.ok}</span> : null}
    </div>
  );
}
