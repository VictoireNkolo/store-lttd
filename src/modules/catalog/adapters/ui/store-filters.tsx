"use client";

import { SlidersHorizontal, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";
import { cn } from "@/shared/ui/cn";
import { inputClasses } from "@/shared/ui/text-field";
import { useDialog } from "@/shared/ui/use-dialog";
import { countActiveFilters, toSearchParams, withoutLock, type LockedFilter } from "../../application/store-query";
import type { FacetCounts, FilterDefinitions, SelectionKey, SortKey, StoreQuery } from "../../application/storefront-types";

type StoreFiltersProps = {
  // The query with the filter imposed by the page already applied.
  query: StoreQuery;
  basePath: string;
  lock: LockedFilter | null;
  definitions: FilterDefinitions;
  facets: FacetCounts;
  colors: { code: string; name: string; hex: string }[];
  sizes: string[];
  total: number;
  sort: SortKey;
};

const SELECTIONS: SelectionKey[] = ["new", "best-sellers", "staff-picks"];
const SORTS: SortKey[] = ["new", "price-asc", "price-desc", "relevance"];
const EMPTY: Pick<StoreQuery, "categories" | "brands" | "series" | "sizes" | "colors" | "priceMin" | "priceMax" | "inStock" | "onSale" | "selection"> = {
  categories: {},
  brands: [],
  series: [],
  sizes: [],
  colors: [],
  priceMin: null,
  priceMax: null,
  inStock: false,
  onSale: false,
  selection: null,
};

function toggled<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

function Option({ checked, disabled, label, count, onChange }: { checked: boolean; disabled: boolean; label: string; count?: number; onChange: () => void }) {
  const unavailable = disabled && !checked;
  return (
    <label className={cn("flex min-h-11 items-center gap-2 text-small", unavailable ? "text-disabled" : "cursor-pointer")}>
      <input type="checkbox" checked={checked} disabled={unavailable} onChange={onChange} className="size-5 accent-primary" />
      <span className="flex-1">{label}</span>
      {count !== undefined ? <span className="tabular-nums text-muted">({count})</span> : null}
    </label>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details open className="border-b border-border py-3">
      <summary className="flex min-h-11 cursor-pointer items-center font-heading text-caption font-bold uppercase tracking-widest">{title}</summary>
      <div className="flex flex-col">{children}</div>
    </details>
  );
}

// Filters generated from the data (FO-03 §1) and sort, driven by the URL: every change navigates, so the
// result can be shared, reloaded and undone with the Back button.
export function StoreFilters({ query, basePath, lock, definitions, facets, colors, sizes, total, sort }: StoreFiltersProps) {
  const router = useRouter();
  const text = getMessages().store;
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const [priceMin, setPriceMin] = useState(query.priceMin?.toString() ?? "");
  const [priceMax, setPriceMax] = useState(query.priceMax?.toString() ?? "");
  useDialog(panel, () => setOpen(false), { active: open });

  const activeCount = countActiveFilters(query) - (lock ? 1 : 0);

  function go(next: StoreQuery) {
    const params = toSearchParams({ ...withoutLock(next, lock), page: 1 });
    startTransition(() => router.push(params.size > 0 ? `${basePath}?${params}` : basePath, { scroll: false }));
  }

  function submitPrice(event: FormEvent) {
    event.preventDefault();
    const parse = (value: string) => (/^\d{1,9}$/.test(value.trim()) ? Number(value) : null);
    go({ ...query, priceMin: parse(priceMin), priceMax: parse(priceMax) });
  }

  const chips: { key: string; label: string; remove: () => void }[] = [];
  for (const type of definitions.types) {
    if (lock?.kind === "category" && lock.typeSlug === type.slug) continue;
    for (const slug of query.categories[type.slug] ?? []) {
      const label = type.categories.find((category) => category.slug === slug)?.name ?? slug;
      chips.push({ key: `${type.slug}:${slug}`, label, remove: () => go({ ...query, categories: { ...query.categories, [type.slug]: toggled(query.categories[type.slug] ?? [], slug) } }) });
    }
  }
  if (lock?.kind !== "brand") for (const slug of query.brands) chips.push({ key: `brand:${slug}`, label: definitions.brands.find((brand) => brand.slug === slug)?.name ?? slug, remove: () => go({ ...query, brands: toggled(query.brands, slug) }) });
  if (lock?.kind !== "series") for (const slug of query.series) chips.push({ key: `series:${slug}`, label: definitions.series.find((series) => series.slug === slug)?.name ?? slug, remove: () => go({ ...query, series: toggled(query.series, slug) }) });
  for (const size of query.sizes) chips.push({ key: `size:${size}`, label: size, remove: () => go({ ...query, sizes: toggled(query.sizes, size) }) });
  for (const code of query.colors) chips.push({ key: `color:${code}`, label: colors.find((color) => color.code === code)?.name ?? code, remove: () => go({ ...query, colors: toggled(query.colors, code) }) });
  if (query.priceMin !== null || query.priceMax !== null) chips.push({ key: "price", label: `${query.priceMin ?? 0} – ${query.priceMax ?? "…"} FCFA`, remove: () => go({ ...query, priceMin: null, priceMax: null }) });
  if (query.inStock) chips.push({ key: "stock", label: text.filters.inStock, remove: () => go({ ...query, inStock: false }) });
  if (query.onSale) chips.push({ key: "promo", label: text.filters.onSale, remove: () => go({ ...query, onSale: false }) });
  if (query.selection) chips.push({ key: "selection", label: text.filters.selections[query.selection], remove: () => go({ ...query, selection: null }) });

  return (
    <div className="flex flex-col gap-4" aria-busy={pending}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-11 items-center gap-2 rounded-s border border-border px-4 font-heading text-small font-bold uppercase lg:hidden">
          <SlidersHorizontal size={20} strokeWidth={2} aria-hidden="true" />
          {activeCount > 0 ? text.filters.open.replace("{count}", String(activeCount)) : text.filters.openNone}
        </button>
        <label className="ml-auto flex items-center gap-2 text-small">
          <span className="text-muted">{text.sort.label}</span>
          <select value={sort} onChange={(event) => go({ ...query, sort: event.target.value as SortKey })} className={cn(inputClasses, "w-auto")}>
            {SORTS.filter((key) => key !== "relevance" || query.search).map((key) => (
              <option key={key} value={key}>
                {text.sort[key]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {chips.length > 0 ? (
        <ul aria-label={text.filters.active} className="flex flex-wrap items-center gap-2">
          {chips.map((chip) => (
            <li key={chip.key}>
              <button type="button" onClick={chip.remove} aria-label={text.filters.remove.replace("{label}", chip.label)} className="inline-flex min-h-11 items-center gap-2 rounded-pill border border-border px-3 text-small">
                {chip.label}
                <X size={14} strokeWidth={2} aria-hidden="true" />
              </button>
            </li>
          ))}
          <li>
            <button type="button" onClick={() => go({ ...query, ...EMPTY })} className="min-h-11 px-2 text-small underline">
              {text.filters.clearAll}
            </button>
          </li>
        </ul>
      ) : null}

      <div
        ref={panel}
        role={open ? "dialog" : undefined}
        aria-modal={open ? true : undefined}
        aria-label={text.filters.title}
        className={cn(open ? "fixed inset-0 z-50 flex flex-col overflow-y-auto bg-surface p-4" : "hidden lg:block")}
      >
        <div className="mb-2 flex items-center justify-between lg:hidden">
          <h2 className="font-display text-h2 uppercase">{text.filters.title}</h2>
          <button type="button" onClick={() => setOpen(false)} aria-label={text.filters.close} className="grid size-11 place-items-center">
            <X size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        {definitions.types
          .filter((type) => !(lock?.kind === "category" && lock.typeSlug === type.slug))
          .map((type) => (
            <Group key={type.slug} title={type.name}>
              {type.categories.map((category) => (
                <div key={category.id} className={category.parentId ? "pl-5" : undefined}>
                  <Option
                    checked={(query.categories[type.slug] ?? []).includes(category.slug)}
                    disabled={(facets.categories[type.slug]?.[category.slug] ?? 0) === 0}
                    label={category.name}
                    count={facets.categories[type.slug]?.[category.slug] ?? 0}
                    onChange={() => go({ ...query, categories: { ...query.categories, [type.slug]: toggled(query.categories[type.slug] ?? [], category.slug) } })}
                  />
                </div>
              ))}
            </Group>
          ))}

        {definitions.brands.length > 1 && lock?.kind !== "brand" ? (
          <Group title={text.filters.brand}>
            {definitions.brands.map((brand) => (
              <Option key={brand.id} checked={query.brands.includes(brand.slug)} disabled={(facets.brands[brand.slug] ?? 0) === 0} label={brand.name} count={facets.brands[brand.slug] ?? 0} onChange={() => go({ ...query, brands: toggled(query.brands, brand.slug) })} />
            ))}
          </Group>
        ) : null}

        {definitions.series.length > 0 && lock?.kind !== "series" ? (
          <Group title={text.filters.series}>
            {definitions.series.map((series) => (
              <Option key={series.id} checked={query.series.includes(series.slug)} disabled={(facets.series[series.slug] ?? 0) === 0} label={series.name} count={facets.series[series.slug] ?? 0} onChange={() => go({ ...query, series: toggled(query.series, series.slug) })} />
            ))}
          </Group>
        ) : null}

        {sizes.length > 0 ? (
          <Group title={text.filters.size}>
            <ul className="flex flex-wrap gap-2 py-1">
              {sizes.map((size) => {
                const count = facets.sizes[size] ?? 0;
                const checked = query.sizes.includes(size);
                return (
                  <li key={size}>
                    <button
                      type="button"
                      aria-pressed={checked}
                      disabled={count === 0 && !checked}
                      onClick={() => go({ ...query, sizes: toggled(query.sizes, size) })}
                      aria-label={`${size} (${count})`}
                      className={cn("min-h-11 min-w-11 rounded-s border px-3 font-heading text-small font-bold", checked ? "border-primary bg-primary text-on-primary" : "border-border", count === 0 && !checked ? "text-disabled" : undefined)}
                    >
                      {size}
                    </button>
                  </li>
                );
              })}
            </ul>
          </Group>
        ) : null}

        {colors.length > 0 ? (
          <Group title={text.filters.color}>
            <ul className="flex flex-wrap gap-2 py-1">
              {colors.map((color) => {
                const count = facets.colors[color.code] ?? 0;
                const checked = query.colors.includes(color.code);
                return (
                  <li key={color.code}>
                    <button
                      type="button"
                      aria-pressed={checked}
                      disabled={count === 0 && !checked}
                      onClick={() => go({ ...query, colors: toggled(query.colors, color.code) })}
                      aria-label={`${color.name} (${count})`}
                      title={color.name}
                      className={cn("grid size-11 place-items-center rounded-pill border-2", checked ? "border-primary" : "border-border", count === 0 && !checked ? "opacity-50" : undefined)}
                    >
                      <span className="size-6 rounded-pill border border-border" style={{ backgroundColor: color.hex }} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </Group>
        ) : null}

        <Group title={text.filters.price}>
          <form onSubmit={submitPrice} className="flex flex-col gap-2 py-1">
            <div className="flex gap-2">
              <input type="number" inputMode="numeric" min={0} value={priceMin} onChange={(event) => setPriceMin(event.target.value)} aria-label={text.filters.priceMin} placeholder={facets.priceBounds ? String(facets.priceBounds.min) : ""} className={cn(inputClasses, "w-full")} />
              <input type="number" inputMode="numeric" min={0} value={priceMax} onChange={(event) => setPriceMax(event.target.value)} aria-label={text.filters.priceMax} placeholder={facets.priceBounds ? String(facets.priceBounds.max) : ""} className={cn(inputClasses, "w-full")} />
            </div>
            <Button type="submit" variant="outline" size="sm">
              {text.filters.applyPrice}
            </Button>
          </form>
        </Group>

        <Group title={text.filters.selection}>
          {SELECTIONS.map((key) => (
            <Option key={key} checked={query.selection === key} disabled={false} label={text.filters.selections[key]} onChange={() => go({ ...query, selection: query.selection === key ? null : key })} />
          ))}
          <Option checked={query.inStock} disabled={facets.inStock === 0} label={text.filters.inStock} count={facets.inStock} onChange={() => go({ ...query, inStock: !query.inStock })} />
          <Option checked={query.onSale} disabled={facets.onSale === 0} label={text.filters.onSale} count={facets.onSale} onChange={() => go({ ...query, onSale: !query.onSale })} />
        </Group>

        <div className="sticky bottom-0 mt-4 bg-surface py-3 lg:hidden">
          <Button variant="primary" className="w-full" onClick={() => setOpen(false)}>
            {text.filters.show.replace("{count}", String(total))}
          </Button>
        </div>
      </div>
    </div>
  );
}
