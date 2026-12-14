import { describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { InMemoryRedirectRepository } from "../testing/in-memory-redirects";
import { RedirectAdmin, RedirectBook, StoredRedirectResolver } from "./redirects";
import { InvalidRedirectPath, RedirectAlreadyExists, RedirectLoop, RedirectNotFound, RedirectToItself } from "./seo-errors";

const actor = { userId: "admin-1" };

function setup() {
  const repository = new InMemoryRedirectRepository();
  const auditLog = new InMemoryAuditLog();
  const book = new RedirectBook(repository);
  return { repository, auditLog, book, admin: new RedirectAdmin({ redirects: repository, book, auditLog }), resolver: new StoredRedirectResolver(repository) };
}

const product = (slug: string) => ({ kind: "product" as const, slug });

describe("slug change redirects [BO-07.7]", () => {
  it("creates a redirect from the old address to the new one", async () => {
    const { book, repository } = setup();
    await book.slugChanged(product("hoodie-noir"), product("hoodie-ltdd"));
    expect(repository.snapshot()).toEqual({ "/store/produit/hoodie-noir": "/store/produit/hoodie-ltdd" });
  });

  it("does nothing when the slug did not change", async () => {
    const { book, repository } = setup();
    await book.slugChanged(product("same"), product("same"));
    expect(repository.snapshot()).toEqual({});
  });

  it("builds the address of a category from its type", async () => {
    const { book, repository } = setup();
    await book.slugChanged({ kind: "category", typeSlug: "vetements", slug: "hauts" }, { kind: "category", typeSlug: "vetements", slug: "tops" });
    expect(repository.snapshot()).toEqual({ "/store/vetements/hauts": "/store/vetements/tops" });
  });

  it.each([
    [{ kind: "brand" as const, slug: "a" }, { kind: "brand" as const, slug: "b" }, "/marques/a", "/marques/b"],
    [{ kind: "series" as const, slug: "a" }, { kind: "series" as const, slug: "b" }, "/series/a", "/series/b"],
    [{ kind: "campaign" as const, slug: "a" }, { kind: "campaign" as const, slug: "b" }, "/soldes/a", "/soldes/b"],
    [{ kind: "page" as const, slug: "a" }, { kind: "page" as const, slug: "b" }, "/a", "/b"],
  ])("covers %j", async (previous, current, from, to) => {
    const { book, repository } = setup();
    await book.slugChanged(previous, current);
    expect(repository.snapshot()).toEqual({ [from]: to });
  });

  it("points older redirects to the latest address (no chain)", async () => {
    const { book, repository } = setup();
    await book.slugChanged(product("a"), product("b"));
    await book.slugChanged(product("b"), product("c"));
    expect(repository.snapshot()).toEqual({ "/store/produit/a": "/store/produit/c", "/store/produit/b": "/store/produit/c" });
  });

  it("removes the redirect of an address that becomes live again (no loop A→B then B→A)", async () => {
    const { book, repository } = setup();
    await book.slugChanged(product("a"), product("b"));
    await book.slugChanged(product("b"), product("a"));
    expect(repository.snapshot()).toEqual({ "/store/produit/b": "/store/produit/a" });
  });

  it("never leaves a redirect pointing to a live address after A→B→A→B", async () => {
    const { book, repository } = setup();
    await book.slugChanged(product("a"), product("b"));
    await book.slugChanged(product("b"), product("a"));
    await book.slugChanged(product("a"), product("b"));
    expect(repository.snapshot()).toEqual({ "/store/produit/a": "/store/produit/b" });
  });

  it("frees the address of a new content from an older redirect", async () => {
    const { book, repository } = setup();
    await book.slugChanged(product("old"), product("new"));
    await book.slugChanged(null, product("old"));
    expect(repository.snapshot()).toEqual({});
  });
});

describe("redirect administration", () => {
  it("creates a manual redirect and journals it [BO-07.7]", async () => {
    const { admin, repository, auditLog } = setup();
    await admin.create(actor, { fromPath: "/ancienne-page", toPath: "/store" });
    expect(repository.snapshot()).toEqual({ "/ancienne-page": "/store" });
    expect(auditLog.entries).toHaveLength(1);
    expect(auditLog.entries[0]).toMatchObject({ action: "redirect.created", module: "seo", userId: "admin-1", after: { fromPath: "/ancienne-page", toPath: "/store" } });
  });

  it("normalizes the addresses (trailing slash, query, fragment)", async () => {
    const { admin, repository } = setup();
    await admin.create(actor, { fromPath: "/ancienne/?utm_source=x#top", toPath: "/store/" });
    expect(repository.snapshot()).toEqual({ "/ancienne": "/store" });
  });

  it.each(["", "ancienne", "https://example.com/x", "//evil.example", "/admin", "/admin/produits", "/api/orders", "/_next/x", "/a b", "/é", "/a/../b", "/a\\b", "/a\u0000b"])("refuses the address %j", async (path) => {
    const { admin } = setup();
    await expect(admin.create(actor, { fromPath: path, toPath: "/store" })).rejects.toBeInstanceOf(InvalidRedirectPath);
  });

  it("refuses a redirect to itself", async () => {
    const { admin } = setup();
    await expect(admin.create(actor, { fromPath: "/store/", toPath: "/store" })).rejects.toBeInstanceOf(RedirectToItself);
  });

  it("refuses a second redirect from the same address", async () => {
    const { admin } = setup();
    await admin.create(actor, { fromPath: "/a", toPath: "/b" });
    await expect(admin.create(actor, { fromPath: "/a", toPath: "/c" })).rejects.toBeInstanceOf(RedirectAlreadyExists);
  });

  it("refuses a redirect that would close a loop", async () => {
    const { admin } = setup();
    await admin.create(actor, { fromPath: "/b", toPath: "/a" });
    await expect(admin.create(actor, { fromPath: "/a", toPath: "/b" })).rejects.toBeInstanceOf(RedirectLoop);
  });

  it("flattens a redirect created towards an address that is itself redirected", async () => {
    const { admin, repository } = setup();
    await admin.create(actor, { fromPath: "/b", toPath: "/c" });
    await admin.create(actor, { fromPath: "/a", toPath: "/b" });
    expect(repository.snapshot()).toEqual({ "/b": "/c", "/a": "/c" });
  });

  it("repoints the redirects that arrive at the new origin", async () => {
    const { admin, repository } = setup();
    await admin.create(actor, { fromPath: "/x", toPath: "/a" });
    await admin.create(actor, { fromPath: "/a", toPath: "/b" });
    expect(repository.snapshot()).toEqual({ "/x": "/b", "/a": "/b" });
  });

  it("deletes a redirect and journals it", async () => {
    const { admin, repository, auditLog } = setup();
    await admin.create(actor, { fromPath: "/a", toPath: "/b" });
    const [stored] = await admin.list();
    await admin.delete(actor, stored!.id);
    expect(repository.snapshot()).toEqual({});
    expect(auditLog.entries.at(-1)).toMatchObject({ action: "redirect.deleted", before: { fromPath: "/a", toPath: "/b" } });
  });

  it("reports an unknown redirect", async () => {
    const { admin } = setup();
    await expect(admin.delete(actor, "missing")).rejects.toBeInstanceOf(RedirectNotFound);
  });
});

describe("redirect resolution", () => {
  it("resolves an old address, ignoring the trailing slash", async () => {
    const { admin, resolver } = setup();
    await admin.create(actor, { fromPath: "/a", toPath: "/b" });
    expect(await resolver.resolve("/a/")).toBe("/b");
  });

  it("returns null when the address is not redirected", async () => {
    const { resolver } = setup();
    expect(await resolver.resolve("/store")).toBeNull();
  });
});
