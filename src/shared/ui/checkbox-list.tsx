"use client";

import { useId, useState } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { TextField } from "./text-field";

type CheckboxListProps = {
  name: string;
  label: string;
  items: { id: string; label: string }[];
  selected: string[];
  disabled?: boolean;
};

// Many-to-many choice (products worn, products linked to a reward): filter box + checkboxes sent as repeated fields.
export function CheckboxList({ name, label, items, selected, disabled = false }: CheckboxListProps) {
  const common = getMessages().admin.common;
  const [filter, setFilter] = useState("");
  const [checked, setChecked] = useState(() => new Set(selected));
  const groupId = useId();
  const term = filter.trim().toLowerCase();
  // Checked items stay in the form even when the filter hides them.
  const hidden = items.filter((item) => checked.has(item.id) && term && !item.label.toLowerCase().includes(term));

  return (
    <fieldset className="flex flex-col gap-2 md:col-span-2" disabled={disabled}>
      <legend className="font-heading text-caption font-bold uppercase tracking-widest text-muted">
        {label} · {checked.size}
      </legend>
      <TextField label={common.search} type="search" value={filter} onChange={(event) => setFilter(event.currentTarget.value)} onKeyDown={(event) => event.key === "Enter" && event.preventDefault()} />
      {hidden.map((item) => (
        <input key={item.id} type="hidden" name={name} value={item.id} />
      ))}
      <ul className="grid max-h-64 gap-1 overflow-y-auto rounded-m border border-border p-2 md:grid-cols-2">
        {items
          .filter((item) => !term || item.label.toLowerCase().includes(term))
          .map((item) => (
            <li key={item.id}>
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-small" htmlFor={`${groupId}-${item.id}`}>
                <input
                  id={`${groupId}-${item.id}`}
                  type="checkbox"
                  name={name}
                  value={item.id}
                  checked={checked.has(item.id)}
                  onChange={(event) => {
                    const next = new Set(checked);
                    if (event.currentTarget.checked) next.add(item.id);
                    else next.delete(item.id);
                    setChecked(next);
                  }}
                  className="size-5 accent-ltdd-jaune"
                />
                {item.label}
              </label>
            </li>
          ))}
      </ul>
    </fieldset>
  );
}
