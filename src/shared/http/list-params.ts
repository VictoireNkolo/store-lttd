// Address of an administration list (docs/back-office/03 §2): search, filters, sort and page all live in the URL, so
// that a list can be reloaded, shared and reached with the Back button. Pure helpers, shared by the screens.

export type RawParams = Record<string, string | string[] | undefined>;

export type SortDirection = "asc" | "desc";
export type ListSort<F extends string> = { field: F; direction: SortDirection };

export function single(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

// `?tri=name&sens=desc`: an unknown column falls back to the default sort, so a forged address changes nothing.
export function parseSort<F extends string>(params: RawParams, allowed: readonly F[], fallback: ListSort<F>): ListSort<F> {
  const field = allowed.find((candidate) => candidate === single(params.tri));
  if (!field) return fallback;
  return { field, direction: single(params.sens) === "desc" ? "desc" : "asc" };
}

// Address of the same list with some parameters changed: `undefined` removes one. Changing anything but the page
// goes back to page 1.
export function listHref(path: string, params: RawParams, changes: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    const current = single(value);
    if (current !== undefined) search.set(key, current);
  }
  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined || value === "") search.delete(key);
    else search.set(key, value);
  }
  if (!("page" in changes)) search.delete("page");
  if (search.get("page") === "1") search.delete("page");
  return search.size > 0 ? `${path}?${search}` : path;
}

// What a click on a column header asks for: the first click sorts ascending, the next one descending.
export function nextSort<F extends string>(current: ListSort<F>, field: F): ListSort<F> {
  return current.field === field && current.direction === "asc" ? { field, direction: "desc" } : { field, direction: "asc" };
}
