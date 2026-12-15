"use client";

import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent, type Announcements } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { useState, useTransition, type ReactNode } from "react";
import { useToast } from "@/shared/contexts/toast-context";
import { getMessages } from "@/shared/i18n/messages";
import type { ActionState } from "./action-form";
import { cn } from "./cn";
import { useReducedMotion } from "./use-reduced-motion";
import { moveBy, moveTo, sameOrder } from "./sortable-order";

export type SortableEntry = { id: string; name: string; content: ReactNode };

type SortableListProps = {
  items: SortableEntry[];
  // Server Action that stores the new order (identifiers from first to last) and answers with a message.
  reorder: (orderedIds: string[]) => Promise<ActionState>;
  // The list is read-only for roles without the manage permission: no handle, no buttons.
  disabled?: boolean;
  label: string;
};

// Drag and drop with a keyboard alternative (docs/back-office/03 §2): a handle that works with Space and the arrows
// (announced to screen readers), plus up and down buttons. The order is saved right away.
export function SortableList({ items, reorder, disabled = false, label }: SortableListProps) {
  const text = getMessages().adminShell.reorder;
  const { notify } = useToast();
  const [order, setOrder] = useState(() => items.map((item) => item.id));
  const [pending, startTransition] = useTransition();
  const byId = new Map(items.map((item) => [item.id, item]));
  // The server list changed (an item was added or removed): follow it.
  const known = items.map((item) => item.id);
  const current = [...order.filter((id) => byId.has(id)), ...known.filter((id) => !order.includes(id))];

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const nameOf = (id: string | number) => byId.get(String(id))?.name ?? "";

  function commit(next: string[]) {
    if (sameOrder(next, current)) return;
    const previous = current;
    setOrder(next);
    startTransition(async () => {
      const result = await reorder(next);
      if (result.error) {
        setOrder(previous);
        notify(result.error, "error");
      } else if (result.ok) notify(result.ok, "success");
    });
  }

  function onDragEnd(event: DragEndEvent) {
    if (!event.over || event.active.id === event.over.id) return;
    commit(moveTo(current, String(event.active.id), current.indexOf(String(event.over.id))));
  }

  const announcements: Announcements = {
    onDragStart: ({ active }) => text.announce.start.replace("{name}", nameOf(active.id)),
    onDragOver: ({ active, over }) => (over ? text.announce.over.replace("{name}", nameOf(active.id)).replace("{position}", String(current.indexOf(String(over.id)) + 1)).replace("{count}", String(current.length)) : undefined),
    onDragEnd: ({ active, over }) => text.announce.end.replace("{name}", nameOf(active.id)).replace("{position}", String((over ? current.indexOf(String(over.id)) : current.indexOf(String(active.id))) + 1)),
    onDragCancel: ({ active }) => text.announce.cancel.replace("{name}", nameOf(active.id)),
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
      accessibility={{ announcements, screenReaderInstructions: { draggable: text.instructions } }}
    >
      <SortableContext items={current} strategy={verticalListSortingStrategy} disabled={disabled}>
        <ul aria-label={label} className="flex flex-col gap-3" aria-busy={pending}>
          {current.map((id, index) => {
            const item = byId.get(id);
            if (!item) return null;
            return (
              <SortableRow key={id} id={id} name={item.name} disabled={disabled || pending} first={index === 0} last={index === current.length - 1} onMove={(delta) => commit(moveBy(current, id, delta))}>
                {item.content}
              </SortableRow>
            );
          })}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

type SortableRowProps = { id: string; name: string; disabled: boolean; first: boolean; last: boolean; onMove: (delta: -1 | 1) => void; children: ReactNode };

function SortableRow({ id, name, disabled, first, last, onMove, children }: SortableRowProps) {
  const text = getMessages().adminShell.reorder;
  const reducedMotion = useReducedMotion();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id, disabled, animateLayoutChanges: reducedMotion ? () => false : undefined });
  const control = "grid size-11 place-items-center rounded-m text-muted hover:bg-surface-2 hover:text-text disabled:opacity-50";

  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition: reducedMotion ? undefined : transition }} className={cn("flex items-start gap-1", isDragging && "relative z-10 opacity-80")}>
      {disabled ? null : (
        <div className="flex shrink-0 flex-col">
          <button type="button" ref={setActivatorNodeRef} aria-label={text.handle.replace("{name}", name)} className={cn(control, "cursor-grab touch-none")} {...attributes} {...listeners}>
            <GripVertical size={20} strokeWidth={2} aria-hidden="true" />
          </button>
          <button type="button" aria-label={text.up.replace("{name}", name)} disabled={first} onClick={() => onMove(-1)} className={control}>
            <ArrowUp size={20} strokeWidth={2} aria-hidden="true" />
          </button>
          <button type="button" aria-label={text.down.replace("{name}", name)} disabled={last} onClick={() => onMove(1)} className={control}>
            <ArrowDown size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      )}
      <div className="min-w-0 flex-1">{children}</div>
    </li>
  );
}
