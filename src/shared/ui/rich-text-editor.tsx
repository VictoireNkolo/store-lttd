"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Heading2, Heading3, Italic, Link2, List, ListOrdered, Unlink } from "lucide-react";
import { useState, type ReactNode } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "./button";
import { cn } from "./cn";

type RichTextEditorProps = {
  label: string;
  // Tiptap JSON document; the server sanitizes it again before storing it.
  value: unknown;
  onChange: (document: unknown) => void;
};

function ToolButton({ label, active, onClick, children }: { label: string; active?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Button variant={active ? "primary" : "ghost"} size="sm" aria-pressed={active ?? false} aria-label={label} title={label} onClick={onClick} className="size-11 px-0">
      {children}
    </Button>
  );
}

// Tiptap editor for the rich texts of the administration (stack/frontend.md). The output is JSON; nothing is stored as HTML.
export function RichTextEditor({ label, value, onChange }: RichTextEditorProps) {
  const text = getMessages().contentPages.admin.editor;
  const [linkOpen, setLinkOpen] = useState(false);
  const [href, setHref] = useState("");

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false,
        codeBlock: false,
        strike: false,
        underline: false,
        horizontalRule: false,
        link: { openOnClick: false, autolink: false },
      }),
    ],
    content: (value as object | null) ?? { type: "doc", content: [] },
    immediatelyRender: false,
    onUpdate: ({ editor: current }) => onChange(current.getJSON()),
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": label,
        class: "rich-text min-h-24 rounded-b-m border border-border bg-surface-2 px-3 py-2 focus:border-primary",
      },
    },
  });

  if (!editor) return <div className="min-h-24 rounded-m border border-border bg-surface-2" aria-hidden="true" />;

  function applyLink() {
    const target = href.trim();
    if (target) editor?.chain().focus().extendMarkRange("link").setLink({ href: target }).run();
    setLinkOpen(false);
    setHref("");
  }

  return (
    <div className="flex flex-col">
      <p className="mb-1 font-heading text-caption font-bold uppercase tracking-widest text-muted">{label}</p>
      <div role="toolbar" aria-label={text.toolbar} className="flex flex-wrap items-center gap-1 rounded-t-m border border-b-0 border-border bg-surface p-1">
        <ToolButton label={text.bold} active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}>
          <Bold size={20} strokeWidth={2} aria-hidden="true" />
        </ToolButton>
        <ToolButton label={text.italic} active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}>
          <Italic size={20} strokeWidth={2} aria-hidden="true" />
        </ToolButton>
        <ToolButton label={text.heading2} active={editor.isActive("heading", { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
          <Heading2 size={20} strokeWidth={2} aria-hidden="true" />
        </ToolButton>
        <ToolButton label={text.heading3} active={editor.isActive("heading", { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>
          <Heading3 size={20} strokeWidth={2} aria-hidden="true" />
        </ToolButton>
        <ToolButton label={text.bulletList} active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()}>
          <List size={20} strokeWidth={2} aria-hidden="true" />
        </ToolButton>
        <ToolButton label={text.orderedList} active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
          <ListOrdered size={20} strokeWidth={2} aria-hidden="true" />
        </ToolButton>
        <ToolButton label={text.link} active={editor.isActive("link")} onClick={() => setLinkOpen((open) => !open)}>
          <Link2 size={20} strokeWidth={2} aria-hidden="true" />
        </ToolButton>
        <ToolButton label={text.unlink} onClick={() => editor.chain().focus().unsetLink().run()}>
          <Unlink size={20} strokeWidth={2} aria-hidden="true" />
        </ToolButton>
      </div>
      {linkOpen ? (
        <div className={cn("flex flex-wrap items-center gap-2 border border-b-0 border-border bg-surface p-2")}>
          <input
            type="url"
            value={href}
            aria-label={text.linkAddress}
            placeholder="https://"
            onChange={(event) => setHref(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                applyLink();
              }
            }}
            className="min-h-11 min-w-0 flex-1 rounded-m border border-border bg-surface-2 px-3 text-body"
          />
          <Button variant="outline" onClick={applyLink}>
            {text.applyLink}
          </Button>
        </div>
      ) : null}
      <EditorContent editor={editor} />
    </div>
  );
}
