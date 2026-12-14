// Origin of the visit (docs/front-office/08 §3): the utm_* parameters of the landing address are kept for the
// session, then joined to the order so that the orders can be counted by network.

export const UTM_STORAGE_KEY = "ltdd-utm";

const UTM_KEY = /^utm_[a-z]+$/;
const VALUE_MAX = 100;

export type UtmParameters = Record<string, string>;

export function utmFromSearch(search: string): UtmParameters | null {
  const utm: UtmParameters = {};
  for (const [key, value] of new URLSearchParams(search)) {
    if (UTM_KEY.test(key) && value.trim() !== "") utm[key] = value.trim().slice(0, VALUE_MAX);
  }
  return Object.keys(utm).length > 0 ? utm : null;
}

export function readStoredUtm(storage: Pick<Storage, "getItem">): UtmParameters | null {
  try {
    const raw = storage.getItem(UTM_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const utm: UtmParameters = {};
    for (const [key, value] of Object.entries(parsed)) if (UTM_KEY.test(key) && typeof value === "string") utm[key] = value.slice(0, VALUE_MAX);
    return Object.keys(utm).length > 0 ? utm : null;
  } catch {
    return null;
  }
}

// A new landing with a utm_source replaces the previous one; a landing without utm leaves it alone.
export function rememberUtm(storage: Pick<Storage, "getItem" | "setItem">, search: string): UtmParameters | null {
  const landing = utmFromSearch(search);
  if (!landing) return null;
  try {
    storage.setItem(UTM_STORAGE_KEY, JSON.stringify(landing));
  } catch {
    return landing;
  }
  return landing;
}

// What an order carries: the address of the page first (a link opened from the cart), then the remembered origin.
export function utmForOrder(storage: Pick<Storage, "getItem">, search: string): UtmParameters | null {
  return utmFromSearch(search) ?? readStoredUtm(storage);
}
