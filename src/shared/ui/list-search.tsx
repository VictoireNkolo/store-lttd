"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SEARCH_DELAY_MS, createDebouncer } from "./debouncer";
import { cn } from "./cn";
import { inputClasses } from "./text-field";

type ListSearchProps = { label: string; placeholder?: string; param?: string; className?: string };

// Search box of a list: the address is updated 250 ms after the last keystroke (and the page goes back to 1), so
// that the list can be reloaded and shared (BO-03.2). Without JavaScript the surrounding form still submits.
export function ListSearch({ label, placeholder, param = "q", className }: ListSearchProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const applied = searchParams.get(param) ?? "";
  const [value, setValue] = useState(applied);
  const debouncer = useRef(createDebouncer(SEARCH_DELAY_MS));

  // The address changed elsewhere (chip removed, filters cleared): follow it.
  useEffect(() => setValue(applied), [applied]);
  useEffect(() => {
    const current = debouncer.current;
    return () => current.cancel();
  }, []);

  function onChange(next: string) {
    setValue(next);
    debouncer.current.schedule(() => {
      // Read when the delay ends, not when the key was pressed: a filter changed meanwhile must be kept.
      const params = new URLSearchParams(window.location.search);
      if (next.trim() === "") params.delete(param);
      else params.set(param, next.trim());
      params.delete("page");
      router.replace(params.size > 0 ? `${pathname}?${params}` : pathname);
    });
  }

  return (
    <label className={cn("flex flex-col gap-1 font-heading text-caption font-bold uppercase tracking-widest text-muted", className)}>
      {label}
      <span className="relative">
        <Search size={20} strokeWidth={2} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input type="search" name={param} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} autoComplete="off" className={cn(inputClasses, "pl-11")} />
      </span>
    </label>
  );
}
