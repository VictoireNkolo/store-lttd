import type { OrderListItem } from "../ports/order-queries";

export type OrderCsvLabels = { columns: readonly string[]; status: Record<OrderListItem["status"], string>; modes: Record<OrderListItem["fulfillment"], string> };

// Values that start like a formula are prefixed, so a spreadsheet never runs them (CSV injection).
function cell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",;\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

// Export of the filtered list (BO-09.8): the exact stored values, dates in UTC ISO, amounts in FCFA.
export function ordersToCsv(rows: readonly OrderListItem[], labels: OrderCsvLabels): string {
  const lines = [
    [...labels.columns],
    ...rows.map((row) => [
      row.reference,
      row.createdAt.toISOString(),
      row.customerName,
      row.customerPhone,
      String(row.itemCount),
      String(row.total),
      row.deliveryFee === null ? "" : String(row.deliveryFee),
      labels.modes[row.fulfillment],
      labels.status[row.status],
    ]),
  ];
  return `﻿${lines.map((cells) => cells.map(cell).join(",")).join("\r\n")}\r\n`;
}
