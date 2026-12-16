import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { audit, disconnect } from "@/composition-root";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaAuditQueries } from "./prisma-audit-queries";

const queries = new PrismaAuditQueries(prisma);
const PAGE = { offset: 0, limit: 50 };

async function givenEntries() {
  const entry = (data: { action: string; module: string; createdAt: string; userId?: string | null; entityType?: string; entityId?: string; ip?: string }) =>
    prisma.auditLogEntry.create({ data: { userId: null, ...data, createdAt: new Date(data.createdAt) } });
  await entry({ userId: "u1", action: "catalog.product.updated", module: "products", entityType: "Product", entityId: "p1", createdAt: "2026-12-10T10:00:00Z" });
  await entry({ userId: "u2", action: "settings.updated", module: "settings", entityType: "Setting", entityId: "whatsapp", createdAt: "2026-12-11T10:00:00Z" });
  await entry({ action: "orders.expired", module: "orders", createdAt: "2026-12-11T12:00:00Z" });
  await entry({ userId: "u1", action: "auth.login_succeeded", module: "auth", ip: "41.202.10.1", createdAt: "2026-12-12T08:00:00Z" });
}

describe("audit queries against PostgreSQL", () => {
  beforeEach(async () => {
    await prisma.auditLogEntry.deleteMany();
  });

  afterAll(async () => {
    await prisma.auditLogEntry.deleteMany();
    await disconnect();
  });

  it("[BO-03.2] sorts by a white-listed column, in both directions", async () => {
    await givenEntries();

    expect((await queries.search({ ...PAGE, sort: { field: "module", direction: "asc" } })).records.map((record) => record.module)).toEqual(["auth", "orders", "products", "settings"]);
    expect((await queries.search({ ...PAGE, sort: { field: "action", direction: "desc" } })).records[0]?.action).toBe("settings.updated");
  });

  it("[BO-10.5] filters by user, module, action and period, newest first", async () => {
    await givenEntries();

    expect((await queries.search({ ...PAGE })).records.map((record) => record.action)).toEqual([
      "auth.login_succeeded",
      "orders.expired",
      "settings.updated",
      "catalog.product.updated",
    ]);
    expect((await queries.search({ ...PAGE, userIds: ["u1"] })).total).toBe(2);
    expect((await queries.search({ ...PAGE, systemOnly: true })).records.map((record) => record.action)).toEqual(["orders.expired"]);
    expect((await queries.search({ ...PAGE, module: "settings" })).total).toBe(1);
    expect((await queries.search({ ...PAGE, action: "auth.login_succeeded" })).total).toBe(1);
    expect((await queries.search({ ...PAGE, from: new Date("2026-12-11T00:00:00Z"), until: new Date("2026-12-12T00:00:00Z") })).total).toBe(2);
  });

  it("searches the action, the element, the address and the authors it is told about", async () => {
    await givenEntries();

    expect((await queries.search({ ...PAGE, search: "WHATSAPP" })).records.map((record) => record.action)).toEqual(["settings.updated"]);
    expect((await queries.search({ ...PAGE, search: "41.202" })).total).toBe(1);
    expect((await queries.search({ ...PAGE, search: "nothing-like-this", searchUserIds: ["u2"] })).records.map((record) => record.action)).toEqual([
      "settings.updated",
    ]);
  });

  it("treats % and _ in the search as plain characters", async () => {
    await givenEntries();

    expect((await queries.search({ ...PAGE, search: "%" })).total).toBe(0);
    expect((await queries.search({ ...PAGE, search: "settings_updated" })).total).toBe(0);
  });

  it("paginates and reports the total", async () => {
    await givenEntries();

    const second = await queries.search({ offset: 3, limit: 3 });

    expect(second.total).toBe(4);
    expect(second.records).toHaveLength(1);
  });

  it("lists the distinct modules and actions for the filters", async () => {
    await givenEntries();

    const options = await queries.filterOptions();

    expect(options.modules).toEqual(["auth", "orders", "products", "settings"]);
    expect(options.actions).toContain("settings.updated");
  });

  it("[BO-10.5] a journal entry cannot be modified, even directly in the database", async () => {
    await audit.log.record({ userId: "u1", action: "settings.updated", module: "settings", after: { number: "1" } });
    const entry = await prisma.auditLogEntry.findFirstOrThrow();

    await expect(prisma.auditLogEntry.update({ where: { id: entry.id }, data: { action: "tampered" } })).rejects.toThrow(/append-only/);
    await expect(prisma.auditLogEntry.updateMany({ data: { module: "tampered" } })).rejects.toThrow(/append-only/);
    expect((await prisma.auditLogEntry.findUniqueOrThrow({ where: { id: entry.id } })).action).toBe("settings.updated");
  });

  it("exports the filtered entries as CSV through the composition root", async () => {
    await givenEntries();

    const csv = await audit.exportCsv.execute({ module: "settings" });

    const lines = csv.replace(/^﻿/, "").trim().split("\r\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe("Date (UTC),Utilisateur,E-mail,Module,Action,Type d'élément,Élément,Adresse IP,Avant,Après");
    expect(lines[1]).toContain("settings.updated");
  });
});
