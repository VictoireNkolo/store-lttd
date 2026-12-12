"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useActionState } from "react";
import type { ActionState } from "@/shared/ui/action-form";

type MoveButtonsProps = {
  action: (previous: ActionState, formData: FormData) => Promise<ActionState>;
  // Hidden fields identifying the item (id, or key).
  fields: Record<string, string>;
  upLabel: string;
  downLabel: string;
  disableUp?: boolean;
  disableDown?: boolean;
};

// Keyboard-friendly alternative to drag and drop: moves an item one place up or down.
export function MoveButtons({ action, fields, upLabel, downLabel, disableUp, disableDown }: MoveButtonsProps) {
  const [state, dispatch, pending] = useActionState<ActionState, FormData>(action, {});
  const button = "grid size-11 place-items-center rounded-s border border-border disabled:opacity-50";
  return (
    <form action={dispatch} className="flex items-center gap-1">
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <button type="submit" name="direction" value="up" disabled={pending || disableUp} aria-label={upLabel} className={button}>
        <ArrowUp size={16} strokeWidth={2} aria-hidden="true" />
      </button>
      <button type="submit" name="direction" value="down" disabled={pending || disableDown} aria-label={downLabel} className={button}>
        <ArrowDown size={16} strokeWidth={2} aria-hidden="true" />
      </button>
      {state.error ? <span role="alert" className="text-small text-danger-text">{state.error}</span> : null}
    </form>
  );
}
