"use client";

import { Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import { getMessages } from "@/shared/i18n/messages";
import { PriceTag } from "@/shared/ui/price-tag";
import { productPath, useModal } from "@/shared/contexts/modal-context";
import type { SuggestionView } from "../../application/storefront-types";
import { fetchSuggestions, type SuggestionFetcher } from "./product-client";

const MIN_CHARACTERS = 2;
const DEBOUNCE_MS = 200;

type SearchPanelProps = { onClose: () => void; fetcher?: SuggestionFetcher; popularSearches?: string[] };

// Drop-down search (FO-01 §2): popular terms from the admin before typing, suggestions after 2 characters and 200 ms,
// Enter goes to /store?q=…
export function SearchPanel({ onClose, fetcher = fetchSuggestions, popularSearches = [] }: SearchPanelProps) {
  const text = getMessages().shell.search;
  const router = useRouter();
  const { openProduct } = useModal();
  const inputId = useId();
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [term, setTerm] = useState("");
  const [suggestions, setSuggestions] = useState<SuggestionView[] | null>(null);
  const [active, setActive] = useState(-1);
  const trimmed = term.trim();

  useEffect(() => {
    input.current?.focus();
  }, []);

  useEffect(() => {
    if (trimmed.length < MIN_CHARACTERS) {
      setSuggestions(null);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetcher(trimmed, controller.signal)
        .then((found) => {
          setSuggestions(found);
          setActive(-1);
        })
        .catch(() => {
          if (!controller.signal.aborted) setSuggestions([]);
        });
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed, fetcher]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (trimmed.length === 0) return;
    onClose();
    router.push(`/store?q=${encodeURIComponent(trimmed)}`);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    if (!suggestions || suggestions.length === 0) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setActive((value) => (event.key === "ArrowDown" ? Math.min(value + 1, suggestions.length - 1) : Math.max(value - 1, -1)));
    }
  }

  const chosen = active >= 0 ? suggestions?.[active] : undefined;

  return (
    <div role="search" className="border-t border-border bg-surface" onKeyDown={onKeyDown}>
      <div className="mx-auto flex w-full max-w-container flex-col gap-3 p-4 md:px-5">
        <form onSubmit={submit} className="flex items-center gap-2">
          <label htmlFor={inputId} className="sr-only">
            {text.label}
          </label>
          <input
            ref={input}
            id={inputId}
            type="search"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder={text.placeholder}
            autoComplete="off"
            role="combobox"
            aria-expanded={Boolean(suggestions && suggestions.length > 0)}
            aria-controls={listId}
            aria-activedescendant={chosen ? `${listId}-${active}` : undefined}
            className="min-h-11 w-full rounded-s border border-border bg-surface-2 px-3 text-body text-text placeholder:text-disabled focus:border-primary"
          />
          <button type="submit" aria-label={text.submit} className="grid size-11 shrink-0 place-items-center rounded-s bg-primary text-on-primary">
            <Search size={20} strokeWidth={2} aria-hidden="true" />
          </button>
          <button type="button" onClick={onClose} aria-label={text.close} className="grid size-11 shrink-0 place-items-center rounded-s border border-border">
            <X size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </form>
        <p className="sr-only" role="status">
          {suggestions === null ? "" : suggestions.length === 0 ? text.none.replace("{term}", trimmed) : `${suggestions.length} ${text.suggestions}`}
        </p>
        {trimmed.length === 0 && popularSearches.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-heading text-caption font-bold uppercase tracking-widest text-muted">{text.popular}</p>
            <ul className="flex flex-wrap gap-2" aria-label={text.popular}>
              {popularSearches.map((popular) => (
                <li key={popular}>
                  <Link href={`/store?q=${encodeURIComponent(popular)}`} prefetch={false} onClick={onClose} className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-small hover:bg-surface-2">
                    {popular}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {trimmed.length > 0 && trimmed.length < MIN_CHARACTERS ? <p className="text-small text-muted">{text.hint}</p> : null}
        {suggestions && suggestions.length > 0 ? (
          <div className="flex flex-col gap-2">
            <p className="font-heading text-caption font-bold uppercase tracking-widest text-muted">{text.suggestions}</p>
            <ul id={listId} role="listbox" aria-label={text.suggestions} className="flex flex-col">
              {suggestions.map((suggestion, index) => (
                <li key={suggestion.slug} id={`${listId}-${index}`} role="option" aria-selected={index === active}>
                  <Link
                    href={productPath(suggestion.slug)}
                    prefetch={false}
                    onClick={(event) => {
                      event.preventDefault();
                      onClose();
                      openProduct(suggestion.slug, "full");
                    }}
                    className="flex min-h-11 items-center gap-3 rounded-s p-2 hover:bg-surface-2"
                  >
                    <span className="relative block aspect-4-5 w-11 shrink-0 overflow-hidden rounded-s bg-surface-2">
                      {suggestion.image ? <MediaImage media={suggestion.image} sizes="44px" /> : null}
                    </span>
                    <span className="flex flex-1 flex-col">
                      <span className="font-semibold">{suggestion.name}</span>
                      <PriceTag price={suggestion.price} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href={`/store?q=${encodeURIComponent(trimmed)}`} onClick={onClose} className="min-h-11 py-2 text-small font-semibold underline">
              {text.seeAll}
            </Link>
          </div>
        ) : null}
      </div>
    </div>
  );
}
