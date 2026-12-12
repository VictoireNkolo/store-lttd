import { describe, expect, it } from "vitest";
import { getMessages } from "@/shared/i18n/messages";
import { ordersToCsv } from "./order-csv";

const text = getMessages().commerce.admin.orders;

describe("ordersToCsv", () => {
  it("[BO-09.8] exports the exact values of the list and neutralizes formulas", () => {
    const csv = ordersToCsv(
      [
        { id: "o1", reference: "CMD-261212-0001", createdAt: new Date("2026-12-12T09:00:00Z"), customerName: "=HYPERLINK(\"x\")", customerPhone: "237677123456", itemCount: 3, total: 35_000, deliveryFee: null, fulfillment: "delivery", status: "submitted" },
      ],
      { columns: text.csvColumns, status: text.status, modes: text.modes },
    );

    const [header, row] = csv.replace("﻿", "").trim().split("\r\n");
    expect(header).toBe("Référence,Date,Client,Téléphone,Articles,Total (FCFA),Livraison (FCFA),Réception,État");
    expect(row).toBe(`CMD-261212-0001,2026-12-12T09:00:00.000Z,"'=HYPERLINK(""x"")",237677123456,3,35000,,Livraison,Transmise`);
  });
});
