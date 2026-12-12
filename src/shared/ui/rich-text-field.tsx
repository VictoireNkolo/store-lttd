"use client";

import { useState } from "react";
import { RichTextEditor } from "./rich-text-editor";

// Rich text editor usable inside a plain form: the Tiptap document travels in a hidden field named `name`.
export function RichTextField({ name, label, initial }: { name: string; label: string; initial: unknown }) {
  const [document, setDocument] = useState<unknown>(initial);
  return (
    <div className="md:col-span-2">
      <input type="hidden" name={name} value={JSON.stringify(document)} />
      <RichTextEditor label={label} value={initial} onChange={setDocument} />
    </div>
  );
}
