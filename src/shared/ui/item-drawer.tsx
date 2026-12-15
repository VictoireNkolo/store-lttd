"use client";

import { Pencil, Plus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { buttonClasses } from "./button";
import { EditDrawer } from "./edit-drawer";

type ItemDrawerProps = {
  // What the row shows (name, status, counts).
  summary: ReactNode;
  // Title of the drawer, also the accessible name of the opening button.
  title: string;
  children: ReactNode;
  // Buttons shown in the row next to the edit button (quick actions).
  actions?: ReactNode;
  // Roles that only read the module see the row without the edit button.
  readOnly?: boolean;
};

// One item of a list: its summary and an edit button that opens the form in a side drawer.
export function ItemDrawer({ summary, title, children, actions, readOnly = false }: ItemDrawerProps) {
  const [open, setOpen] = useState(false);
  const common = getMessages().admin.common;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-m border border-border bg-surface px-4 py-2">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">{summary}</div>
      {actions}
      {readOnly ? null : (
        <>
          <button type="button" onClick={() => setOpen(true)} aria-label={`${common.edit} : ${title}`} className="inline-flex min-h-11 items-center gap-2 rounded-m px-3 text-small font-semibold hover:bg-surface-2">
            <Pencil size={20} strokeWidth={2} aria-hidden="true" />
            {common.edit}
          </button>
          <EditDrawer open={open} title={title} onClose={() => setOpen(false)}>
            {children}
          </EditDrawer>
        </>
      )}
    </div>
  );
}

// The creation button of a list: opens the empty form in the drawer. Secondary style when another action is the
// primary one of the screen.
export function AddDrawer({ label, title, children, primary = false }: { label: string; title: string; children: ReactNode; primary?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={buttonClasses(primary ? "primary" : "outline", "md", "self-start")}>
        <Plus size={20} strokeWidth={2} aria-hidden="true" />
        {label}
      </button>
      <EditDrawer open={open} title={title} onClose={() => setOpen(false)}>
        {children}
      </EditDrawer>
    </>
  );
}
