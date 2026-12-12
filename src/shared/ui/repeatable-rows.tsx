"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "./button";
import { TextField } from "./text-field";

type Field = { key: string; label: string; type?: "text" | "url" };
type RepeatableRowsProps = {
  // Name of the hidden field that carries the rows as JSON.
  name: string;
  label: string;
  fields: Field[];
  initial: Record<string, string>[];
  addLabel: string;
  removeLabel: string;
  max?: number;
  disabled?: boolean;
};

// Small list of structured rows (videos, campaigns…) edited in place and submitted as one JSON field.
export function RepeatableRows({ name, label, fields, initial, addLabel, removeLabel, max = 12, disabled = false }: RepeatableRowsProps) {
  const [rows, setRows] = useState(initial);
  const empty = Object.fromEntries(fields.map((field) => [field.key, ""]));

  return (
    <fieldset disabled={disabled} className="flex flex-col gap-3 md:col-span-2">
      <legend className="font-heading text-caption font-bold uppercase tracking-widest text-muted">{label}</legend>
      <input type="hidden" name={name} value={JSON.stringify(rows)} />
      {rows.map((row, index) => (
        <div key={index} className="grid gap-3 rounded-m border border-border p-3 md:grid-cols-3">
          {fields.map((field) => (
            <TextField
              key={field.key}
              label={field.label}
              type={field.type ?? "text"}
              value={row[field.key] ?? ""}
              onChange={(event) => {
                const value = event.currentTarget.value;
                setRows(rows.map((current, at) => (at === index ? { ...current, [field.key]: value } : current)));
              }}
              onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
            />
          ))}
          <Button variant="ghost" size="sm" className="self-end md:col-span-3 md:justify-self-start" onClick={() => setRows(rows.filter((_, at) => at !== index))}>
            <Trash2 size={20} strokeWidth={2} aria-hidden="true" />
            {removeLabel}
          </Button>
        </div>
      ))}
      {rows.length < max ? (
        <Button variant="outline" size="sm" className="self-start" onClick={() => setRows([...rows, empty])}>
          <Plus size={20} strokeWidth={2} aria-hidden="true" />
          {addLabel}
        </Button>
      ) : null}
    </fieldset>
  );
}
