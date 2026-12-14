import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { RedirectBook, StoredRedirectResolver } from "../../application/redirects";
import { PrismaRedirectRepository } from "./prisma-redirect-repository";

describe("redirect adapter against PostgreSQL", () => {
  const repository = new PrismaRedirectRepository(prisma);
  const book = new RedirectBook(repository);

  beforeEach(async () => {
    await prisma.redirect.deleteMany();
  });

  afterAll(async () => {
    await prisma.redirect.deleteMany();
    await prisma.$disconnect();
  });

  it("stores a redirect once per old address [BO-07.7]", async () => {
    await repository.upsert({ fromPath: "/a", toPath: "/b", origin: "manual", createdBy: "user-1" });
    await repository.upsert({ fromPath: "/a", toPath: "/c", origin: "automatic", createdBy: null });
    expect(await prisma.redirect.count()).toBe(1);
    expect(await repository.findByFromPath("/a")).toMatchObject({ toPath: "/c", origin: "automatic" });
  });

  it("keeps the table free of chains and loops across slug changes", async () => {
    const product = (slug: string) => ({ kind: "product" as const, slug });
    await book.slugChanged(product("a"), product("b"));
    await book.slugChanged(product("b"), product("c"));
    await book.slugChanged(product("c"), product("a"));
    const rows = await repository.list();
    expect(rows.map((row) => row.fromPath).sort()).toEqual(["/store/produit/b", "/store/produit/c"]);
    expect(new Set(rows.map((row) => row.toPath))).toEqual(new Set(["/store/produit/a"]));
  });

  it("resolves and deletes", async () => {
    await repository.upsert({ fromPath: "/old", toPath: "/new", origin: "manual", createdBy: null });
    expect(await new StoredRedirectResolver(repository).resolve("/old")).toBe("/new");
    const stored = await repository.findByFromPath("/old");
    await repository.deleteById(stored!.id);
    expect(await repository.list()).toEqual([]);
  });
});
