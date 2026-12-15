"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";
import { cn } from "@/shared/ui/cn";
import { inputClasses } from "@/shared/ui/text-field";
import type { SizeGuide } from "../../application/size-guide";

const MAX_COLUMNS = 30;
const MAX_ROWS = 30;

const fill = (count: number) => Array.from({ length: count }, () => "");
const format = (template: string, values: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""));

// Measurements table of a size chart (BO-05 §4), sent as JSON in the hidden field `guide`; blank rows are dropped by the server.
export function SizeGuideEditor({ initial, sizes }: { initial: SizeGuide | null; sizes: string[] }) {
  const text = getMessages().admin.taxonomy.guide;
  const [columns, setColumns] = useState<string[]>(initial?.columns ?? sizes);
  const [rows, setRows] = useState(initial?.rows ?? []);
  const guide: SizeGuide = { columns, rows };

  const setCell = (rowIndex: number, columnIndex: number, value: string) =>
    setRows(rows.map((row, at) => (at === rowIndex ? { ...row, values: row.values.map((cell, position) => (position === columnIndex ? value : cell)) } : row)));
  const addColumn = () => {
    setColumns([...columns, ""]);
    setRows(rows.map((row) => ({ ...row, values: [...row.values, ""] })));
  };
  const removeColumn = (columnIndex: number) => {
    setColumns(columns.filter((_, at) => at !== columnIndex));
    setRows(rows.map((row) => ({ ...row, values: row.values.filter((_, at) => at !== columnIndex) })));
  };

  return (
    <fieldset className="flex min-w-0 flex-col gap-3 md:col-span-2">
      <legend className="font-heading text-caption font-bold uppercase tracking-widest text-muted">{text.legend}</legend>
      <p className="text-small text-muted">{text.hint}</p>
      <input type="hidden" name="guide" value={rows.length > 0 ? JSON.stringify(guide) : ""} />
      <div className="overflow-x-auto">
        <table className="border-collapse text-small">
          <thead>
            <tr>
              <th scope="col" className="p-1 text-left font-heading text-caption uppercase tracking-widest text-muted">
                {text.measure}
              </th>
              {columns.map((column, columnIndex) => (
                <th key={columnIndex} scope="col" className="p-1">
                  <div className="flex items-center gap-1">
                    <input
                      className={cn(inputClasses, "w-20")}
                      value={column}
                      aria-label={format(text.column, { n: columnIndex + 1 })}
                      onChange={(event) => setColumns(columns.map((current, at) => (at === columnIndex ? event.currentTarget.value : current)))}
                    />
                    <button type="button" onClick={() => removeColumn(columnIndex)} aria-label={format(text.removeColumn, { n: columnIndex + 1 })} className="grid size-11 shrink-0 place-items-center rounded-pill text-muted hover:bg-surface-2">
                      <X size={20} strokeWidth={2} aria-hidden="true" />
                    </button>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={rowIndex} className="border-t border-border">
                <th scope="row" className="p-1">
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => setRows(rows.filter((_, at) => at !== rowIndex))} aria-label={format(text.removeRow, { n: rowIndex + 1 })} className="grid size-11 shrink-0 place-items-center rounded-pill text-muted hover:bg-surface-2">
                      <X size={20} strokeWidth={2} aria-hidden="true" />
                    </button>
                    <input
                      className={cn(inputClasses, "w-56")}
                      value={row.label}
                      aria-label={format(text.rowLabel, { n: rowIndex + 1 })}
                      onChange={(event) => {
                        const value = event.currentTarget.value;
                        setRows(rows.map((current, at) => (at === rowIndex ? { ...current, label: value } : current)));
                      }}
                    />
                  </div>
                </th>
                {row.values.map((value, columnIndex) => (
                  <td key={columnIndex} className="p-1">
                    <input
                      className={cn(inputClasses, "w-20")}
                      value={value}
                      aria-label={format(text.cell, { row: row.label || rowIndex + 1, column: columns[columnIndex] || columnIndex + 1 })}
                      onChange={(event) => setCell(rowIndex, columnIndex, event.currentTarget.value)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-2">
        {rows.length < MAX_ROWS ? (
          <Button variant="outline" size="sm" onClick={() => setRows([...rows, { label: "", values: fill(columns.length) }])}>
            <Plus size={20} strokeWidth={2} aria-hidden="true" />
            {text.addRow}
          </Button>
        ) : null}
        {columns.length < MAX_COLUMNS ? (
          <Button variant="ghost" size="sm" onClick={addColumn}>
            <Plus size={20} strokeWidth={2} aria-hidden="true" />
            {text.addColumn}
          </Button>
        ) : null}
      </div>
    </fieldset>
  );
}
