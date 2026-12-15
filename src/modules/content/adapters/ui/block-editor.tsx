"use client";

import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, Copy, Plus, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { SortableBlocks, SortableItem } from "@/shared/ui/sortable-local";
import { MediaPicker } from "@/modules/media/adapters/ui/media-picker";
import type { MediaSummary } from "@/modules/media/ports/media-summary";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";
import { RichTextEditor } from "@/shared/ui/rich-text-editor";
import { SelectField } from "@/shared/ui/select-field";
import { TextAreaField } from "@/shared/ui/text-area-field";
import { TextField } from "@/shared/ui/text-field";
import { BLOCK_TYPES, VALUE_ICONS, type Block, type BlockOf, type BlockType } from "../../application/page-blocks";

type BlockEditorProps = {
  initial: Block[];
  // Summaries of the images used by the blocks, by media identifier.
  images: Record<string, MediaSummary>;
  readOnly?: boolean;
};

const EMPTY_DOC = { type: "doc", content: [] };

function newId(): string {
  return `b${Math.random().toString(36).slice(2, 10)}`;
}

function emptyBlock(type: BlockType): Block {
  const id = newId();
  switch (type) {
    case "section":
      return { id, type, eyebrow: "", name: "", title: "", body: EMPTY_DOC as never, imageId: null, caption: "", imagePosition: "auto" };
    case "timeline":
      return { id, type, title: "", items: [{ year: "", title: "", text: "", imageId: null }] };
    case "values":
      return { id, type, title: "", items: [{ icon: "sparkles", title: "", text: "" }] };
    case "quote":
      return { id, type, text: "", author: "" };
    case "button":
      return { id, type, buttons: [{ label: "", href: "", style: "primary" }] };
    case "text":
      return { id, type, title: "", body: EMPTY_DOC as never };
    case "faq":
      return { id, type, title: "", items: [{ question: "", answer: EMPTY_DOC as never }] };
    case "gallery":
      return { id, type, title: "", imageIds: [] };
    case "video":
      return { id, type, url: "", caption: "" };
  }
}

function withNewIds(block: Block): Block {
  return { ...block, id: newId() };
}

function Row({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 md:grid-cols-2">{children}</div>;
}

function Items<T>({ items, onChange, empty, addLabel, removeLabel, render }: { items: T[]; onChange: (items: T[]) => void; empty: T; addLabel: string; removeLabel: string; render: (item: T, update: (patch: Partial<T>) => void, index: number) => ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      {items.map((item, index) => (
        <div key={index} className="flex flex-col gap-3 rounded-m border border-border p-3">
          {render(item, (patch) => onChange(items.map((current, at) => (at === index ? { ...current, ...patch } : current))), index)}
          <Button variant="ghost" size="sm" className="self-start" onClick={() => onChange(items.filter((_, at) => at !== index))}>
            <Trash2 size={20} strokeWidth={2} aria-hidden="true" />
            {removeLabel}
          </Button>
        </div>
      ))}
      <Button variant="outline" size="sm" className="self-start" onClick={() => onChange([...items, empty])}>
        <Plus size={20} strokeWidth={2} aria-hidden="true" />
        {addLabel}
      </Button>
    </div>
  );
}

function BlockFields({ block, images, update }: { block: Block; images: Record<string, MediaSummary>; update: (next: Block) => void }) {
  const text = getMessages().contentPages.admin.blocks;
  const fields = text.fields;
  const one = (id: string | null) => (id && images[id] ? [images[id]] : []);
  const set = <T extends Block>(current: T, patch: Partial<T>) => update({ ...current, ...patch });

  switch (block.type) {
    case "section":
      return (
        <div className="flex flex-col gap-4">
          <Row>
            <TextField label={fields.eyebrow} value={block.eyebrow} onChange={(event) => set(block, { eyebrow: event.currentTarget.value })} />
            <TextField label={fields.sectionName} value={block.name} onChange={(event) => set(block, { name: event.currentTarget.value })} />
            <TextField label={fields.title} value={block.title} onChange={(event) => set(block, { title: event.currentTarget.value })} />
            <SelectField
              label={fields.imagePosition}
              value={block.imagePosition}
              onChange={(event) => set(block, { imagePosition: event.currentTarget.value as BlockOf<"section">["imagePosition"] })}
              options={(["auto", "left", "right"] as const).map((value) => ({ value, label: text.imagePositions[value] }))}
            />
          </Row>
          <RichTextEditor label={fields.body} value={block.body} onChange={(body) => set(block, { body: body as never })} />
          <MediaPicker name="_image" label={fields.image} initial={one(block.imageId)} multiple={false} kind="image" folder="pages" onChange={(selected) => set(block, { imageId: selected[0]?.id ?? null })} />
          <TextField label={fields.caption} value={block.caption} onChange={(event) => set(block, { caption: event.currentTarget.value })} />
        </div>
      );
    case "timeline":
      return (
        <div className="flex flex-col gap-4">
          <TextField label={fields.title} value={block.title} onChange={(event) => set(block, { title: event.currentTarget.value })} />
          <Items
            items={block.items}
            onChange={(items) => set(block, { items })}
            empty={{ year: "", title: "", text: "", imageId: null }}
            addLabel={text.addItem}
            removeLabel={text.removeItem}
            render={(item, patch) => (
              <>
                <Row>
                  <TextField label={fields.year} value={item.year} onChange={(event) => patch({ year: event.currentTarget.value })} />
                  <TextField label={fields.title} value={item.title} onChange={(event) => patch({ title: event.currentTarget.value })} />
                </Row>
                <TextAreaField label={fields.shortText} value={item.text} onChange={(event) => patch({ text: event.currentTarget.value })} />
                <MediaPicker name="_image" label={fields.image} initial={one(item.imageId)} multiple={false} kind="image" folder="pages" onChange={(selected) => patch({ imageId: selected[0]?.id ?? null })} />
              </>
            )}
          />
        </div>
      );
    case "values":
      return (
        <div className="flex flex-col gap-4">
          <TextField label={fields.title} value={block.title} onChange={(event) => set(block, { title: event.currentTarget.value })} />
          <Items
            items={block.items}
            onChange={(items) => set(block, { items })}
            empty={{ icon: "sparkles" as const, title: "", text: "" }}
            addLabel={text.addItem}
            removeLabel={text.removeItem}
            render={(item, patch) => (
              <>
                <Row>
                  <SelectField label={fields.icon} value={item.icon} onChange={(event) => patch({ icon: event.currentTarget.value as (typeof VALUE_ICONS)[number] })} options={VALUE_ICONS.map((value) => ({ value, label: text.icons[value] }))} />
                  <TextField label={fields.title} value={item.title} onChange={(event) => patch({ title: event.currentTarget.value })} />
                </Row>
                <TextAreaField label={fields.shortText} value={item.text} onChange={(event) => patch({ text: event.currentTarget.value })} />
              </>
            )}
          />
        </div>
      );
    case "quote":
      return (
        <Row>
          <TextAreaField label={fields.quote} value={block.text} onChange={(event) => set(block, { text: event.currentTarget.value })} />
          <TextField label={fields.author} value={block.author} onChange={(event) => set(block, { author: event.currentTarget.value })} />
        </Row>
      );
    case "button":
      return (
        <Items
          items={block.buttons}
          onChange={(buttons) => set(block, { buttons })}
          empty={{ label: "", href: "", style: "primary" as const }}
          addLabel={text.addButton}
          removeLabel={text.removeItem}
          render={(item, patch) => (
            <Row>
              <TextField label={fields.buttonLabel} value={item.label} onChange={(event) => patch({ label: event.currentTarget.value })} />
              <TextField label={fields.buttonLink} value={item.href} placeholder="/store" onChange={(event) => patch({ href: event.currentTarget.value })} />
              <SelectField
                label={fields.buttonStyle}
                value={item.style}
                onChange={(event) => patch({ style: event.currentTarget.value as "primary" | "secondary" })}
                options={(["primary", "secondary"] as const).map((value) => ({ value, label: text.buttonStyles[value] }))}
              />
            </Row>
          )}
        />
      );
    case "text":
      return (
        <div className="flex flex-col gap-4">
          <TextField label={fields.title} value={block.title} onChange={(event) => set(block, { title: event.currentTarget.value })} />
          <RichTextEditor label={fields.body} value={block.body} onChange={(body) => set(block, { body: body as never })} />
        </div>
      );
    case "faq":
      return (
        <div className="flex flex-col gap-4">
          <TextField label={fields.groupTitle} value={block.title} onChange={(event) => set(block, { title: event.currentTarget.value })} />
          <Items
            items={block.items}
            onChange={(items) => set(block, { items })}
            empty={{ question: "", answer: EMPTY_DOC as never }}
            addLabel={text.addQuestion}
            removeLabel={text.removeItem}
            render={(item, patch) => (
              <>
                <TextField label={fields.question} value={item.question} onChange={(event) => patch({ question: event.currentTarget.value })} />
                <RichTextEditor label={fields.answer} value={item.answer} onChange={(answer) => patch({ answer: answer as never })} />
              </>
            )}
          />
        </div>
      );
    case "gallery":
      return (
        <div className="flex flex-col gap-4">
          <TextField label={fields.title} value={block.title} onChange={(event) => set(block, { title: event.currentTarget.value })} />
          <MediaPicker name="_gallery" label={fields.images} initial={block.imageIds.flatMap((id) => (images[id] ? [images[id]] : []))} kind="image" folder="pages" onChange={(selected) => set(block, { imageIds: selected.map((item) => item.id) })} />
        </div>
      );
    case "video":
      return (
        <Row>
          <TextField label={fields.videoUrl} type="url" value={block.url} placeholder="https://www.youtube.com/watch?v=…" onChange={(event) => set(block, { url: event.currentTarget.value })} />
          <TextField label={fields.caption} value={block.caption} onChange={(event) => set(block, { caption: event.currentTarget.value })} />
        </Row>
      );
  }
}

function summaryOf(block: Block): string {
  switch (block.type) {
    case "section":
      return block.name || block.title || block.eyebrow;
    case "quote":
      return block.text;
    case "button":
      return block.buttons.map((button) => button.label).join(" · ");
    case "video":
      return block.caption || block.url;
    default:
      return block.title;
  }
}

// Ordered list of blocks (BO-07 §1): add, reorder, duplicate, fold, delete. The state travels as one JSON field.
export function BlockEditor({ initial, images, readOnly = false }: BlockEditorProps) {
  const text = getMessages().contentPages.admin.blocks;
  const [blocks, setBlocks] = useState<Block[]>(initial);
  const [folded, setFolded] = useState<Set<string>>(() => new Set(initial.map((block) => block.id)));
  const [adding, setAdding] = useState<BlockType>("section");

  function move(index: number, offset: number) {
    const next = [...blocks];
    const [block] = next.splice(index, 1);
    if (!block) return;
    next.splice(index + offset, 0, block);
    setBlocks(next);
  }

  function toggleFold(id: string) {
    setFolded((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  return (
    <section aria-labelledby="blocks-title" className="flex flex-col gap-4">
      <h2 id="blocks-title" className="font-heading text-h4 font-extrabold">
        {text.title}
      </h2>
      <input type="hidden" name="blocks" value={JSON.stringify(blocks)} />
      {blocks.length === 0 ? <p className="text-small text-muted">{text.empty}</p> : null}

      <SortableBlocks
        ids={blocks.map((block) => block.id)}
        nameOf={(id) => {
          const position = blocks.findIndex((block) => block.id === id);
          const block = blocks[position];
          return block ? `${position + 1}. ${text.types[block.type]}` : "";
        }}
        onReorder={(ordered) => setBlocks(ordered.flatMap((id) => blocks.filter((block) => block.id === id)))}
      >
      <ol className="flex flex-col gap-3">
        {blocks.map((block, index) => {
          const isFolded = folded.has(block.id);
          const label = text.types[block.type];
          const heading = summaryOf(block);
          return (
            <SortableItem key={block.id} id={block.id} name={`${index + 1}. ${label}`} disabled={readOnly} className="rounded-m border border-border bg-surface" data-block-type={block.type}>
              {(handle) => (
              <>
              <div className="flex flex-wrap items-center gap-2 p-2">
                {handle}
                <span className="font-heading text-caption font-bold uppercase tracking-widest text-muted">{index + 1}</span>
                <span className="font-semibold">{label}</span>
                {heading ? <span className="min-w-0 flex-1 truncate text-small text-muted">{heading}</span> : <span className="flex-1" />}
                <Button variant="ghost" size="sm" className="size-11 px-0" aria-expanded={!isFolded} aria-label={(isFolded ? text.expand : text.collapse).replace("{index}", String(index + 1))} onClick={() => toggleFold(block.id)}>
                  {isFolded ? <ChevronDown size={20} strokeWidth={2} aria-hidden="true" /> : <ChevronUp size={20} strokeWidth={2} aria-hidden="true" />}
                </Button>
                {readOnly ? null : (
                  <>
                    <Button variant="ghost" size="sm" className="size-11 px-0" disabled={index === 0} aria-label={text.moveUp.replace("{index}", String(index + 1))} onClick={() => move(index, -1)}>
                      <ArrowUp size={20} strokeWidth={2} aria-hidden="true" />
                    </Button>
                    <Button variant="ghost" size="sm" className="size-11 px-0" disabled={index === blocks.length - 1} aria-label={text.moveDown.replace("{index}", String(index + 1))} onClick={() => move(index, 1)}>
                      <ArrowDown size={20} strokeWidth={2} aria-hidden="true" />
                    </Button>
                    <Button variant="ghost" size="sm" className="size-11 px-0" aria-label={text.duplicate.replace("{index}", String(index + 1))} onClick={() => setBlocks([...blocks.slice(0, index + 1), withNewIds(block), ...blocks.slice(index + 1)])}>
                      <Copy size={20} strokeWidth={2} aria-hidden="true" />
                    </Button>
                    <Button variant="ghost" size="sm" className="size-11 px-0" aria-label={text.remove.replace("{index}", String(index + 1))} onClick={() => setBlocks(blocks.filter((candidate) => candidate.id !== block.id))}>
                      <Trash2 size={20} strokeWidth={2} aria-hidden="true" />
                    </Button>
                  </>
                )}
              </div>
              {isFolded ? null : (
                <fieldset disabled={readOnly} className="border-t border-border p-4">
                  <legend className="sr-only">{label}</legend>
                  <BlockFields block={block} images={images} update={(next) => setBlocks(blocks.map((candidate) => (candidate.id === block.id ? next : candidate)))} />
                </fieldset>
              )}
              </>
              )}
            </SortableItem>
          );
        })}
      </ol>
      </SortableBlocks>

      {readOnly ? null : (
        <div className="flex flex-wrap items-end gap-3">
          <SelectField label={text.blockType} value={adding} onChange={(event) => setAdding(event.currentTarget.value as BlockType)} options={BLOCK_TYPES.map((value) => ({ value, label: text.types[value] }))} className="min-w-48" />
          <Button
            variant="outline"
            onClick={() => {
              const block = emptyBlock(adding);
              setBlocks([...blocks, block]);
              setFolded((current) => {
                const next = new Set(current);
                next.delete(block.id);
                return next;
              });
            }}
          >
            <Plus size={20} strokeWidth={2} aria-hidden="true" />
            {text.add}
          </Button>
        </div>
      )}
    </section>
  );
}
