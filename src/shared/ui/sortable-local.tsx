"use client";

import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type Announcements, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import type { ReactNode } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { cn } from "./cn";
import { useReducedMotion } from "./use-reduced-motion";
import { moveTo } from "./sortable-order";

type SortableBlocksProps = {
  ids: string[];
  // Name read to screen readers when an item is picked up or dropped.
  nameOf: (id: string) => string;
  // The new order, from first to last: the caller keeps it in its own state (nothing is saved here).
  onReorder: (orderedIds: string[]) => void;
  children: ReactNode;
};

// Drag and drop for a list that lives in a form (the blocks of a page): same behaviour and announcements as
// `SortableList`, but the order only changes the local state; the form saves it with the rest.
export function SortableBlocks({ ids, nameOf, onReorder, children }: SortableBlocksProps) {
  const text = getMessages().adminShell.reorder;
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const position = (id: string | number) => String(ids.indexOf(String(id)) + 1);

  function onDragEnd(event: DragEndEvent) {
    if (!event.over || event.active.id === event.over.id) return;
    onReorder(moveTo(ids, String(event.active.id), ids.indexOf(String(event.over.id))));
  }

  const announcements: Announcements = {
    onDragStart: ({ active }) => text.announce.start.replace("{name}", nameOf(String(active.id))),
    onDragOver: ({ active, over }) => (over ? text.announce.over.replace("{name}", nameOf(String(active.id))).replace("{position}", position(over.id)).replace("{count}", String(ids.length)) : undefined),
    onDragEnd: ({ active, over }) => text.announce.end.replace("{name}", nameOf(String(active.id))).replace("{position}", position(over?.id ?? active.id)),
    onDragCancel: ({ active }) => text.announce.cancel.replace("{name}", nameOf(String(active.id))),
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd} accessibility={{ announcements, screenReaderInstructions: { draggable: text.instructions } }}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}

type SortableItemProps = {
  id: string;
  name: string;
  disabled?: boolean;
  className?: string;
  // Receives the drag handle, to place it where the row wants it.
  children: (handle: ReactNode) => ReactNode;
};

export function SortableItem({ id, name, disabled = false, className, children, ...rest }: SortableItemProps & { "data-block-type"?: string }) {
  const text = getMessages().adminShell.reorder;
  const reducedMotion = useReducedMotion();
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id, disabled, animateLayoutChanges: reducedMotion ? () => false : undefined });
  const handle = disabled ? null : (
    <button
      type="button"
      ref={setActivatorNodeRef}
      aria-label={text.handle.replace("{name}", name)}
      className="grid size-11 cursor-grab touch-none place-items-center rounded-m text-muted hover:bg-surface-2 hover:text-text"
      {...attributes}
      {...listeners}
    >
      <GripVertical size={20} strokeWidth={2} aria-hidden="true" />
    </button>
  );
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition: reducedMotion ? undefined : transition }} className={cn(className, isDragging && "relative z-10 opacity-80")} {...rest}>
      {children(handle)}
    </li>
  );
}
