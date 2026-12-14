"use client";

import { ArrowDown, ArrowUp, X } from "lucide-react";
import { useActionState, useState } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";
import { FormMessage } from "@/shared/ui/form-message";
import { SelectField } from "@/shared/ui/select-field";
import { DISPLAYED_SUGGESTIONS, MAX_SUGGESTIONS } from "../../application/product-suggestions";
import { setSuggestionsAction, type ActionResult } from "../in/next/product-actions";

export type SuggestionChoice = { id: string; ref: string; name: string; published: boolean };

type ProductSuggestionsEditorProps = {
  productId: string;
  // Every other product; only published ones can be added (unpublished ones already chosen stay listed).
  choices: SuggestionChoice[];
  initial: string[];
  readOnly: boolean;
};

const iconButton = "grid size-11 place-items-center rounded-s border border-border disabled:opacity-50";

// Hand-picked suggestions of the product modal (decision of 12 Dec 2026). Up / Down buttons order the list.
export function ProductSuggestionsEditor({ productId, choices, initial, readOnly }: ProductSuggestionsEditorProps) {
  const text = getMessages().admin.products.suggestions;
  const [state, formAction, pending] = useActionState<ActionResult, FormData>(setSuggestionsAction, {});
  const [selected, setSelected] = useState<string[]>(() => initial.filter((id) => choices.some((choice) => choice.id === id)));
  const [candidate, setCandidate] = useState("");

  const byId = new Map(choices.map((choice) => [choice.id, choice]));
  const label = (choice: SuggestionChoice) => `${choice.name} (${choice.ref})`;
  const addable = choices.filter((choice) => choice.published && !selected.includes(choice.id));
  const isFull = selected.length >= MAX_SUGGESTIONS;

  const move = (index: number, offset: -1 | 1) =>
    setSelected((current) => {
      const next = [...current];
      const [item] = next.splice(index, 1);
      if (item) next.splice(index + offset, 0, item);
      return next;
    });
  const add = () => {
    if (!candidate || isFull) return;
    setSelected((current) => (current.includes(candidate) ? current : [...current, candidate]));
    setCandidate("");
  };

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="productId" value={productId} />
      {selected.map((id) => (
        <input key={id} type="hidden" name="suggestedProductIds" value={id} />
      ))}
      <p className="text-small text-muted">{text.intro.replace("{max}", String(MAX_SUGGESTIONS)).replace("{count}", String(DISPLAYED_SUGGESTIONS))}</p>

      {selected.length === 0 ? (
        <p className="text-small text-muted">{text.empty}</p>
      ) : (
        <ol aria-label={text.listLabel} className="flex flex-col gap-2">
          {selected.map((id, index) => {
            const choice = byId.get(id);
            if (!choice) return null;
            return (
              <li key={id} className="flex flex-wrap items-center gap-2 rounded-m border border-border bg-surface-2 p-2">
                <span className="font-heading text-small font-extrabold text-muted">{index + 1}</span>
                <span className="min-w-0 flex-1 text-small">
                  {label(choice)}
                  {choice.published ? null : <span className="ml-2 text-caption text-danger-text">{text.unpublished}</span>}
                </span>
                {readOnly ? null : (
                  <span className="flex items-center gap-1">
                    <button type="button" className={iconButton} disabled={index === 0} aria-label={text.moveUp.replace("{name}", choice.name)} onClick={() => move(index, -1)}>
                      <ArrowUp size={16} strokeWidth={2} aria-hidden="true" />
                    </button>
                    <button type="button" className={iconButton} disabled={index === selected.length - 1} aria-label={text.moveDown.replace("{name}", choice.name)} onClick={() => move(index, 1)}>
                      <ArrowDown size={16} strokeWidth={2} aria-hidden="true" />
                    </button>
                    <button type="button" className={iconButton} aria-label={text.remove.replace("{name}", choice.name)} onClick={() => setSelected((current) => current.filter((other) => other !== id))}>
                      <X size={16} strokeWidth={2} aria-hidden="true" />
                    </button>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {readOnly ? null : isFull ? (
        <p className="text-small text-muted">{text.full.replace("{max}", String(MAX_SUGGESTIONS))}</p>
      ) : (
        <div className="flex flex-col gap-2 md:flex-row md:items-end">
          <SelectField
            label={text.add}
            placeholder={text.choose}
            options={addable.map((choice) => ({ value: choice.id, label: label(choice) }))}
            value={candidate}
            onChange={(event) => setCandidate(event.target.value)}
            className="md:flex-1"
          />
          <Button variant="outline" onClick={add} disabled={!candidate}>
            {text.addButton}
          </Button>
        </div>
      )}

      <div aria-live="polite">
        {state.error ? <FormMessage tone="error">{state.error}</FormMessage> : null}
        {state.ok ? <FormMessage tone="success">{state.ok}</FormMessage> : null}
      </div>
      {readOnly ? null : (
        <Button type="submit" variant="outline" disabled={pending} className="self-start">
          {text.save}
        </Button>
      )}
    </form>
  );
}
