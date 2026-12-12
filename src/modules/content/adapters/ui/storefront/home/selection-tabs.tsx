"use client";

import Link from "next/link";
import { useRef, useState, type KeyboardEvent } from "react";
import { ProductCard } from "@/modules/catalog/adapters/ui/product-card";
import type { ProductCardView, SelectionKey } from "@/modules/catalog/ports/storefront-views";
import { getMessages } from "@/shared/i18n/messages";
import { buttonClasses } from "@/shared/ui/button";
import { cn } from "@/shared/ui/cn";
import { SectionHeading } from "@/shared/ui/section-heading";

type SelectionTabsProps = {
  numeral?: string;
  eyebrow: string;
  title: string;
  // Only the tabs that have products.
  tabs: { key: SelectionKey; products: ProductCardView[] }[];
};

const SEE_ALL: Record<SelectionKey, string> = { new: "/store?selection=nouveautes", "best-sellers": "/store?selection=best-sellers", "staff-picks": "/store?selection=coups-de-coeur" };

// Home selection (FO-02 §IV): new arrivals, best-sellers and staff picks as tabs, driven with the arrow keys.
export function SelectionTabs({ numeral, eyebrow, title, tabs }: SelectionTabsProps) {
  const text = getMessages().homePage.selection;
  const [selected, setSelected] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const current = tabs[selected] ?? tabs[0];
  if (!current) return null;

  function onKeyDown(event: KeyboardEvent) {
    const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (delta === 0 && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (selected + delta + tabs.length) % tabs.length;
    setSelected(next);
    buttons.current[next]?.focus();
  }

  return (
    <section className="flex flex-col gap-5 py-7" aria-label={title}>
      <SectionHeading numeral={numeral} eyebrow={eyebrow} title={title} />
      <div role="tablist" aria-label={text.tabs} className="flex gap-1 overflow-x-auto border-b border-border" onKeyDown={onKeyDown}>
        {tabs.map((tab, index) => (
          <button
            key={tab.key}
            ref={(element) => {
              buttons.current[index] = element;
            }}
            id={`selection-tab-${tab.key}`}
            role="tab"
            type="button"
            aria-selected={index === selected}
            aria-controls="selection-panel"
            tabIndex={index === selected ? 0 : -1}
            onClick={() => setSelected(index)}
            className={cn("min-h-11 whitespace-nowrap border-b-2 px-4 font-heading text-small font-bold uppercase", index === selected ? "border-primary text-text" : "border-transparent text-muted hover:text-text")}
          >
            {text[tab.key]}
          </button>
        ))}
      </div>
      <div id="selection-panel" role="tabpanel" aria-labelledby={`selection-tab-${current.key}`} className="grid-refresh flex flex-col gap-5" key={current.key}>
        <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {current.products.map((product, index) => (
            <li key={product.id}>
              <ProductCard product={product} index={index} />
            </li>
          ))}
        </ul>
        <Link href={SEE_ALL[current.key]} prefetch={false} className={buttonClasses("outline", "md", "self-start")}>
          {text.seeAll}
        </Link>
      </div>
    </section>
  );
}
