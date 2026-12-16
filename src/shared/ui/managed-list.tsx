import type { ReactNode } from "react";
import type { ActionState } from "./action-form";
import { SelectRowCheckbox, SelectionProvider } from "./selection";
import { SortableList } from "./sortable-list";

export type ManagedRow = { id: string; name: string; content: ReactNode };

type ManagedListProps = {
  rows: readonly ManagedRow[];
  label: string;
  canManage: boolean;
  // Present only when the list is shown in its own order, unfiltered: the order can then be changed by drag and drop
  // (and with the keyboard); a sorted or filtered list never reorders.
  reorder?: (orderedIds: string[]) => Promise<ActionState>;
  // The bulk bar of the module, shown once a row is ticked.
  bulkBar: ReactNode;
};

// A list of editable cards with a checkbox per row, the bulk bar and, when it applies, the drag and drop order
// (docs/back-office/03 §2). The cards stay rendered by the server: only the checkboxes and the handles are interactive.
export function ManagedList({ rows, label, canManage, reorder, bulkBar }: ManagedListProps) {
  const withCheckbox = (row: ManagedRow): ReactNode => (
    <div className="flex items-start gap-1">
      {canManage ? <SelectRowCheckbox id={row.id} name={row.name} /> : null}
      <div className="min-w-0 flex-1">{row.content}</div>
    </div>
  );

  return (
    <SelectionProvider pageIds={rows.map((row) => row.id)}>
      {reorder && canManage ? (
        <SortableList label={label} reorder={reorder} items={rows.map((row) => ({ id: row.id, name: row.name, content: withCheckbox(row) }))} />
      ) : (
        <ul aria-label={label} className="flex flex-col gap-3">
          {rows.map((row) => (
            <li key={row.id}>{withCheckbox(row)}</li>
          ))}
        </ul>
      )}
      {canManage ? bulkBar : null}
    </SelectionProvider>
  );
}
