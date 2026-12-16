import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { InMemoryNavigationRepository } from "../testing/in-memory-content";
import { ContentItemNotFound, InvalidMenuEntry } from "./content-errors";
import type { MenuEntryInput } from "./navigation";
import { NavigationAdmin } from "./navigation-admin";

const actor = { userId: "user-1" };
const entry = (overrides: Partial<MenuEntryInput> = {}): MenuEntryInput => ({
  placement: "main",
  label: "Store",
  targetKind: "store",
  targetValue: "",
  visibility: "always",
  parentId: null,
  status: "published",
  ...overrides,
});

describe("NavigationAdmin", () => {
  let repository: InMemoryNavigationRepository;
  let auditLog: InMemoryAuditLog;
  let admin: NavigationAdmin;

  beforeEach(() => {
    repository = new InMemoryNavigationRepository();
    auditLog = new InMemoryAuditLog();
    admin = new NavigationAdmin(repository, auditLog);
  });

  it("[BO-07.1] creates an entry and records it in the journal", async () => {
    const id = await admin.saveEntry(actor, null, entry());

    expect(await repository.entries.find(id)).toMatchObject({ label: "Store" });
    expect(auditLog.entries[0]).toMatchObject({ action: "menuEntry.created", module: "menus" });
  });

  it("[BO-07.2] a page entry needs its page, a free link must be a safe address", async () => {
    await expect(admin.saveEntry(actor, null, entry({ targetKind: "page", targetValue: " " }))).rejects.toBeInstanceOf(InvalidMenuEntry);
    await expect(admin.saveEntry(actor, null, entry({ targetKind: "url", targetValue: "javascript:alert(1)" }))).rejects.toBeInstanceOf(InvalidMenuEntry);
    await expect(admin.saveEntry(actor, null, entry({ targetKind: "page", targetValue: "faq" }))).resolves.toBeDefined();
  });

  it("allows two levels only, within the same placement", async () => {
    const parent = await admin.saveEntry(actor, null, entry());
    const child = await admin.saveEntry(actor, null, entry({ label: "Child", parentId: parent }));

    await expect(admin.saveEntry(actor, null, entry({ parentId: child }))).rejects.toMatchObject({ reason: "tooDeep" });
    await expect(admin.saveEntry(actor, null, entry({ parentId: parent, placement: "footerHelp" }))).rejects.toMatchObject({ reason: "otherPlacement" });
    await expect(admin.saveEntry(actor, parent, entry({ parentId: parent }))).rejects.toMatchObject({ reason: "tooDeep" });
  });

  it("[FO-01.2] moves an entry among its siblings", async () => {
    const first = await admin.saveEntry(actor, null, entry({ label: "First" }));
    const second = await admin.saveEntry(actor, null, entry({ label: "Second" }));

    await admin.reorderEntries(actor, [second, first]);

    expect((await repository.entries.list()).map((row) => row.id)).toEqual([second, first]);
  });

  it("refuses to change or delete an entry that does not exist", async () => {
    await expect(admin.deleteEntry(actor, "missing")).rejects.toBeInstanceOf(ContentItemNotFound);
    await expect(admin.saveEntry(actor, "missing", entry())).rejects.toBeInstanceOf(ContentItemNotFound);
  });

  it("[BO-07.5] records the credit under its own module and rejects unsafe links", async () => {
    await admin.saveCredit(actor, { creditText: "Made by Crina Studio", creditUrl: "https://crinastudio.com/", creditNewTab: true });

    expect(auditLog.entries[0]).toMatchObject({ action: "credit.updated", module: "credit" });
    await expect(admin.saveCredit(actor, { creditText: "x", creditUrl: "javascript:alert(1)", creditNewTab: true })).rejects.toBeInstanceOf(InvalidMenuEntry);
  });

  it("[BO-07.5] hiding the padlock is a footer setting recorded with before and after", async () => {
    await admin.saveFooterTexts(actor, { presentation: "p", copyright: "c", showAdminAccess: false, showSocialInMobile: true });

    expect((await repository.footer()).showAdminAccess).toBe(false);
    expect(auditLog.entries[0]).toMatchObject({ action: "footer.updated", before: { showAdminAccess: true }, after: { showAdminAccess: false } });
  });
});
