import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { InMemoryPopularSearches } from "../testing/in-memory-popular-searches";
import { ContentItemNotFound, InvalidPopularSearch } from "./content-errors";
import { PopularSearchAdmin } from "./popular-search-admin";
import { POPULAR_SEARCH_MAX, POPULAR_SEARCH_MAX_LENGTH } from "./popular-searches";

const actor = { userId: "user-1" };

describe("PopularSearchAdmin", () => {
  let searches: InMemoryPopularSearches;
  let auditLog: InMemoryAuditLog;
  let admin: PopularSearchAdmin;

  const terms = async () => (await searches.list()).map((row) => row.term);

  beforeEach(() => {
    searches = new InMemoryPopularSearches();
    auditLog = new InMemoryAuditLog();
    admin = new PopularSearchAdmin(searches, auditLog);
  });

  it("[BO-07.8] adds a trimmed term at the end of the list and journals it", async () => {
    await admin.add(actor, "Hoodie");
    const id = await admin.add(actor, "  T-shirt   Bandeau ");

    expect(await terms()).toEqual(["Hoodie", "T-shirt Bandeau"]);
    expect(auditLog.entries.at(-1)).toMatchObject({ action: "popularSearch.created", module: "menus", entityId: id, after: { term: "T-shirt Bandeau" } });
  });

  it("[BO-07.8] refuses an empty or too long term", async () => {
    await expect(admin.add(actor, "   ")).rejects.toMatchObject({ reason: "empty" });
    await expect(admin.add(actor, "x".repeat(POPULAR_SEARCH_MAX_LENGTH + 1))).rejects.toMatchObject({ reason: "tooLong" });
    await expect(admin.add(actor, "x".repeat(POPULAR_SEARCH_MAX_LENGTH))).resolves.toBeDefined();
  });

  it("[BO-07.8] refuses a duplicate whatever its case, accents or spacing", async () => {
    await admin.add(actor, "Écharpe");

    await expect(admin.add(actor, " echarpe ")).rejects.toMatchObject({ reason: "duplicate" });
    await expect(admin.add(actor, "ÉCHARPE")).rejects.toBeInstanceOf(InvalidPopularSearch);
    expect(await terms()).toEqual(["Écharpe"]);
  });

  it("[BO-07.8] refuses a term beyond the maximum number of terms", async () => {
    for (let index = 0; index < POPULAR_SEARCH_MAX; index += 1) await admin.add(actor, `Term ${index}`);

    await expect(admin.add(actor, "One too many")).rejects.toMatchObject({ reason: "limitReached" });
    expect(await terms()).toHaveLength(POPULAR_SEARCH_MAX);
  });

  it("[BO-07.8] edits a term keeping its place, journals before and after, and allows a change of case on itself", async () => {
    const hoodie = await admin.add(actor, "hoodie");
    await admin.add(actor, "Sacoche");

    await admin.rename(actor, hoodie, "Hoodie");

    expect(await terms()).toEqual(["Hoodie", "Sacoche"]);
    expect(auditLog.entries.at(-1)).toMatchObject({ action: "popularSearch.updated", before: { term: "hoodie" }, after: { term: "Hoodie" } });
  });

  it("[BO-07.8] refuses to rename a term into another existing term, or an unknown term", async () => {
    await admin.add(actor, "Hoodie");
    const sacoche = await admin.add(actor, "Sacoche");

    await expect(admin.rename(actor, sacoche, "hoodie")).rejects.toMatchObject({ reason: "duplicate" });
    await expect(admin.rename(actor, "missing", "Casquette")).rejects.toBeInstanceOf(ContentItemNotFound);
  });

  it("[BO-07.8] removes a term and journals the term removed", async () => {
    const hoodie = await admin.add(actor, "Hoodie");
    await admin.add(actor, "Sacoche");

    await admin.remove(actor, hoodie);

    expect(await terms()).toEqual(["Sacoche"]);
    expect(auditLog.entries.at(-1)).toMatchObject({ action: "popularSearch.deleted", before: { term: "Hoodie" } });
    await expect(admin.remove(actor, hoodie)).rejects.toBeInstanceOf(ContentItemNotFound);
  });

  it("[BO-07.8] moves a term up or down and does nothing at the ends of the list", async () => {
    await admin.add(actor, "A");
    const b = await admin.add(actor, "B");
    const c = await admin.add(actor, "C");

    await admin.move(actor, c, "up");
    expect(await terms()).toEqual(["A", "C", "B"]);
    await admin.move(actor, b, "down");
    expect(await terms()).toEqual(["A", "C", "B"]);
    await admin.move(actor, b, "up");
    expect(await terms()).toEqual(["A", "B", "C"]);
    expect(auditLog.entries.at(-1)).toMatchObject({ action: "popularSearch.reordered" });
  });
});
