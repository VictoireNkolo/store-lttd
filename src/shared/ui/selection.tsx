"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { getMessages } from "@/shared/i18n/messages";

type SelectionValue = {
  selected: ReadonlySet<string>;
  pageIds: readonly string[];
  toggle: (id: string) => void;
  toggleAll: () => void;
  clear: () => void;
};

const SelectionContext = createContext<SelectionValue | null>(null);

// Rows ticked in a list, for the bulk actions (BO-03.2). The list itself stays a Server Component: its rows only
// embed the checkboxes. Local to one list, so it is a context of the component and not one of the application.
export function SelectionProvider({ pageIds, children }: { pageIds: readonly string[]; children: ReactNode }) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());

  const toggle = useCallback((id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);
  const toggleAll = useCallback(() => {
    setSelected((current) => (pageIds.every((id) => current.has(id)) ? new Set() : new Set(pageIds)));
  }, [pageIds]);
  const clear = useCallback(() => setSelected(new Set()), []);

  // A page change shows other rows: the ticks of rows that are not on the page are dropped.
  const onPage = useMemo(() => new Set([...selected].filter((id) => pageIds.includes(id))), [selected, pageIds]);
  const value = useMemo(() => ({ selected: onPage, pageIds, toggle, toggleAll, clear }), [onPage, pageIds, toggle, toggleAll, clear]);

  return <SelectionContext.Provider value={value}>{children}</SelectionContext.Provider>;
}

export function useSelection(): SelectionValue {
  const context = useContext(SelectionContext);
  if (!context) throw new Error("useSelection must be used inside SelectionProvider.");
  return context;
}

const BOX = "size-5 accent-ltdd-jaune";

export function SelectRowCheckbox({ id, name }: { id: string; name: string }) {
  const { selected, toggle } = useSelection();
  return (
    <label className="grid size-11 cursor-pointer place-items-center">
      <input type="checkbox" checked={selected.has(id)} onChange={() => toggle(id)} aria-label={getMessages().adminShell.list.selectRow.replace("{name}", name)} className={BOX} />
    </label>
  );
}

export function SelectAllCheckbox() {
  const { selected, pageIds, toggleAll } = useSelection();
  const all = pageIds.length > 0 && selected.size === pageIds.length;
  return (
    <label className="grid size-11 cursor-pointer place-items-center">
      <input
        type="checkbox"
        checked={all}
        ref={(input) => {
          if (input) input.indeterminate = selected.size > 0 && !all;
        }}
        onChange={toggleAll}
        aria-label={getMessages().adminShell.list.selectAll}
        className={BOX}
      />
    </label>
  );
}
