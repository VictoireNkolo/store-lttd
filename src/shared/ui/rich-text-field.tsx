"use client";

import { useState } from "react";
import { RichTextEditor } from "./rich-text-editor";

// `onEdit` tells the parent form that the text changed: a form `onChange` does not see the editor.
// Rich text editor usable inside a plain form: the Tiptap document travels in a hidden field named `name`.
export function RichTextField({ name, label, initial, onEdit }: { name: string; label: string; initial: unknown; onEdit?: () => void }) {
  const [document, setDocument] = useState<unknown>(initial);
  return (
    <div className="md:col-span-2">
      <input type="hidden" name={name} value={JSON.stringify(document)} />
      <RichTextEditor label={label} value={initial} onChange={(next) => {
          setDocument(next);
          onEdit?.();
        }} />
    </div>
  );
}
