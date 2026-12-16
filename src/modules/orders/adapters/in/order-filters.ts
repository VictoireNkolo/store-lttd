import { ORDER_STATUSES, type OrderStatus } from "../../application/order";
import { parseSort } from "@/shared/http/list-params";
import { ORDER_SORT_FIELDS, type OrderListFilter } from "../../ports/order-queries";

type Params = Record<string, string | string[] | undefined>;

export const ALL_STATUSES = "tous";
const DAY_MS = 86_400_000;

function single(params: Params, key: string): string | undefined {
  const value = params[key];
  return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

// YYYY-MM-DD read as a day in Africa/Douala (UTC+1 all year).
function doualaDay(value: string | undefined): Date | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T00:00:00+01:00`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function amount(value: string | undefined): number | undefined {
  if (value === undefined) return undefined;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : undefined;
}

// Filters of /admin/commandes in the URL (BO-03.2). "À confirmer" is the default list (docs/back-office/09 §1).
export function parseOrderFilters(params: Params): OrderListFilter {
  const status = single(params, "etat");
  const mode = single(params, "mode");
  const to = doualaDay(single(params, "au"));
  const resolved = status === ALL_STATUSES ? null : (ORDER_STATUSES.find((candidate) => candidate === status) ?? ("submitted" satisfies OrderStatus));
  return {
    status: resolved,
    sort: parseSort(params, ORDER_SORT_FIELDS, { field: "date", direction: resolved === "submitted" ? "asc" : "desc" }),
    search: single(params, "q")?.slice(0, 100),
    from: doualaDay(single(params, "du")),
    to: to ? new Date(to.getTime() + DAY_MS) : undefined,
    mode: mode === "delivery" || mode === "pickup" ? mode : undefined,
    minTotal: amount(single(params, "min")),
    maxTotal: amount(single(params, "max")),
    page: Math.max(1, Number.parseInt(single(params, "page") ?? "1", 10) || 1),
  };
}
