import { describe, expect, it } from "vitest";
import { InMemoryAuditActorDirectory, InMemoryAuditQueries } from "../testing/in-memory-audit-queries";
import { AUDIT_PAGE_SIZE, ExportAuditLog, SearchAuditLog } from "./search-audit-log";

const AWA = { id: "user-awa", name: "Awa Mbarga", email: "awa@ltdd.cm" };
const PAUL = { id: "user-paul", name: "Paul Essomba", email: "paul@ltdd.cm" };

function fixture() {
  const queries = new InMemoryAuditQueries();
  const directory = new InMemoryAuditActorDirectory([AWA, PAUL]);
  return {
    queries,
    search: new SearchAuditLog({ queries, directory }),
    exportLog: new ExportAuditLog({ queries, directory }),
  };
}

function seed(queries: InMemoryAuditQueries) {
  queries.add({ userId: AWA.id, action: "catalog.product.updated", module: "products", entityType: "Product", entityId: "p1", createdAt: new Date("2026-12-10T10:00:00Z") });
  queries.add({ userId: PAUL.id, action: "settings.updated", module: "settings", entityType: "Setting", entityId: "whatsapp", createdAt: new Date("2026-12-11T10:00:00Z") });
  queries.add({ userId: null, action: "orders.expired", module: "orders", createdAt: new Date("2026-12-11T12:00:00Z") });
  queries.add({ userId: AWA.id, action: "auth.login_success", module: "auth", ip: "41.202.10.1", createdAt: new Date("2026-12-12T08:00:00Z") });
}

const FIRST_PAGE = { page: 1 };

describe("[BO-10.5] filtering the journal", () => {
  it("lists the newest entries first, with the name of the author", async () => {
    const { queries, search } = fixture();
    seed(queries);

    const result = await search.execute(FIRST_PAGE);

    expect(result.total).toBe(4);
    expect(result.rows.map((row) => row.action)).toEqual(["auth.login_success", "orders.expired", "settings.updated", "catalog.product.updated"]);
    expect(result.rows[0]?.actor).toEqual({ name: "Awa Mbarga", email: "awa@ltdd.cm" });
    expect(result.rows[1]?.actor).toBeNull();
  });

  it("[BO-03.2] sorts by a column, in both directions", async () => {
    const { queries, search } = fixture();
    seed(queries);

    const byModule = await search.execute({ ...FIRST_PAGE, sort: { field: "module", direction: "asc" } });
    const byModuleDesc = await search.execute({ ...FIRST_PAGE, sort: { field: "module", direction: "desc" } });

    expect(byModule.rows.map((row) => row.module)).toEqual(["auth", "orders", "products", "settings"]);
    expect(byModuleDesc.rows.map((row) => row.module)).toEqual(["settings", "products", "orders", "auth"]);
  });

  it("filters by user", async () => {
    const { queries, search } = fixture();
    seed(queries);

    const result = await search.execute({ ...FIRST_PAGE, userId: PAUL.id });

    expect(result.rows.map((row) => row.action)).toEqual(["settings.updated"]);
  });

  it("filters the entries of the system and the customers", async () => {
    const { queries, search } = fixture();
    seed(queries);

    const result = await search.execute({ ...FIRST_PAGE, userId: "system" });

    expect(result.rows.map((row) => row.action)).toEqual(["orders.expired"]);
  });

  it("filters by module and by action", async () => {
    const { queries, search } = fixture();
    seed(queries);

    expect((await search.execute({ ...FIRST_PAGE, module: "auth" })).rows).toHaveLength(1);
    expect((await search.execute({ ...FIRST_PAGE, action: "settings.updated" })).rows).toHaveLength(1);
    expect((await search.execute({ ...FIRST_PAGE, module: "auth", action: "settings.updated" })).rows).toHaveLength(0);
  });

  it("filters by period, in whole days of the business time zone (Douala, UTC+1)", async () => {
    const { queries, search } = fixture();
    queries.add({ action: "a.before", module: "m", createdAt: new Date("2026-12-09T22:59:59Z") });
    queries.add({ action: "a.start", module: "m", createdAt: new Date("2026-12-09T23:00:00Z") });
    queries.add({ action: "a.end", module: "m", createdAt: new Date("2026-12-10T22:59:59Z") });
    queries.add({ action: "a.after", module: "m", createdAt: new Date("2026-12-10T23:00:00Z") });

    const result = await search.execute({ ...FIRST_PAGE, from: "2026-12-10", to: "2026-12-10" });

    expect(result.rows.map((row) => row.action).sort()).toEqual(["a.end", "a.start"]);
  });

  it("ignores a malformed date", async () => {
    const { queries, search } = fixture();
    seed(queries);

    const result = await search.execute({ ...FIRST_PAGE, from: "yesterday", to: "2026-13-45" });

    expect(result.total).toBe(4);
  });

  it("searches the action, the element, the address and the name or e-mail of the author", async () => {
    const { queries, search } = fixture();
    seed(queries);

    expect((await search.execute({ ...FIRST_PAGE, search: "whatsapp" })).rows.map((row) => row.action)).toEqual(["settings.updated"]);
    expect((await search.execute({ ...FIRST_PAGE, search: "41.202" })).rows.map((row) => row.action)).toEqual(["auth.login_success"]);
    expect((await search.execute({ ...FIRST_PAGE, search: "essomba" })).rows.map((row) => row.action)).toEqual(["settings.updated"]);
  });

  it("paginates by 50 entries", async () => {
    const { queries, search } = fixture();
    for (let index = 0; index < 120; index += 1) {
      queries.add({ action: "a.b", module: "m", createdAt: new Date(Date.UTC(2026, 11, 1, 0, index)) });
    }

    const second = await search.execute({ page: 2 });

    expect(AUDIT_PAGE_SIZE).toBe(50);
    expect(second.total).toBe(120);
    expect(second.pageCount).toBe(3);
    expect(second.rows).toHaveLength(50);
    expect((await search.execute({ page: 3 })).rows).toHaveLength(20);
  });

  it("offers the modules and actions found in the journal, and the team members, as filters", async () => {
    const { queries, search } = fixture();
    seed(queries);

    const { options } = await search.execute(FIRST_PAGE);

    expect(options.modules).toEqual(["auth", "orders", "products", "settings"]);
    expect(options.actions).toContain("settings.updated");
    expect(options.actors.map((actor) => actor.id)).toEqual([AWA.id, PAUL.id]);
  });
});

describe("[BO-10.4] showing what changed", () => {
  it("returns the values before and after for the comparison", async () => {
    const { queries, search } = fixture();
    queries.add({
      userId: AWA.id,
      action: "catalog.product.updated",
      module: "products",
      entityType: "Product",
      entityId: "p1",
      before: { basePrice: 12000 },
      after: { basePrice: 10000 },
      createdAt: new Date("2026-12-10T10:00:00Z"),
    });

    const [row] = (await search.execute(FIRST_PAGE)).rows;

    expect(row?.changes).toEqual([{ field: "basePrice", before: "12000", after: "10000" }]);
  });

  it("only lists the fields that differ and shows nested values as JSON", async () => {
    const { queries, search } = fixture();
    queries.add({
      userId: AWA.id,
      action: "settings.updated",
      module: "settings",
      before: { shopName: "LTDD", emails: ["a@x.cm"] },
      after: { shopName: "LTDD", emails: ["a@x.cm", "b@x.cm"] },
      createdAt: new Date("2026-12-10T10:00:00Z"),
    });

    const [row] = (await search.execute(FIRST_PAGE)).rows;

    expect(row?.changes).toEqual([{ field: "emails", before: '["a@x.cm"]', after: '["a@x.cm","b@x.cm"]' }]);
  });
});

describe("[BO-10.5] CSV export", () => {
  it("exports the filtered entries with a header, the author and both values", async () => {
    const { queries, exportLog } = fixture();
    seed(queries);

    const csv = await exportLog.execute({ module: "settings" });

    const lines = csv.replace(/^﻿/, "").trim().split("\r\n");
    expect(lines[0]).toBe("date,user,email,module,action,element type,element,ip,before,after");
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain("Paul Essomba");
    expect(lines[1]).toContain("settings.updated");
  });

  it("starts with a byte order mark so that spreadsheets read the accents", async () => {
    const { exportLog } = fixture();

    expect((await exportLog.execute({})).startsWith("﻿")).toBe(true);
  });

  it("quotes commas, quotes and line breaks", async () => {
    const { queries, exportLog } = fixture();
    queries.add({ action: "a.b", module: "m", after: { note: 'say "hi", please\nthanks' }, createdAt: new Date("2026-12-10T10:00:00Z") });

    const csv = await exportLog.execute({});

    expect(csv).toContain('"{""note"":""say \\""hi\\"", please\\nthanks""}"');
  });

  it("neutralizes spreadsheet formulas", async () => {
    const { queries, exportLog } = fixture();
    queries.add({ action: "a.b", module: "m", entityId: "=HYPERLINK(\"http://evil\")", createdAt: new Date("2026-12-10T10:00:00Z") });

    const csv = await exportLog.execute({});

    expect(csv).toContain("'=HYPERLINK");
    expect(csv).not.toMatch(/,=HYPERLINK/);
  });

  it("is capped so that one export cannot exhaust the server", async () => {
    const { queries } = fixture();
    for (let index = 0; index < 5; index += 1) queries.add({ action: "a.b", module: "m", createdAt: new Date(Date.UTC(2026, 11, 1, 0, index)) });

    const csv = await new ExportAuditLog({ queries, directory: new InMemoryAuditActorDirectory(), maxRows: 3 }).execute({});

    expect(csv.trim().split("\r\n")).toHaveLength(4);
  });

  it("uses the column labels it is given", async () => {
    const { queries } = fixture();
    const labels = ["Date", "Utilisateur", "E-mail", "Module", "Action", "Type d'élément", "Élément", "Adresse IP", "Avant", "Après"];

    const csv = await new ExportAuditLog({ queries, directory: new InMemoryAuditActorDirectory(), labels }).execute({});

    expect(csv.replace(/^﻿/, "").split("\r\n")[0]).toBe(labels.join(","));
  });
});
