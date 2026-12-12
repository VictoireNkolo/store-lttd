import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { InMemoryTaxonomyRepository } from "../testing/in-memory-taxonomy";
import { DeletionBlocked, InvalidCategoryParent, SlugAlreadyTaken } from "./catalog-errors";
import type { CategoryInput, CategoryTypeInput } from "./taxonomy";
import { TaxonomyAdmin } from "./taxonomy-admin";

const actor = { userId: "user-1" };
const typeInput = (slug: string): CategoryTypeInput => ({
  name: slug,
  slug,
  assignment: "multiple",
  required: false,
  showInFilters: true,
  showInMenu: false,
  showOnHome: false,
  status: "published",
});
const categoryInput = (typeId: string, slug: string, parentId: string | null = null): CategoryInput => ({
  typeId,
  parentId,
  name: slug,
  slug,
  description: "",
  sizeChartId: null,
  showOnHome: false,
  showInMenu: true,
  status: "published",
});

describe("TaxonomyAdmin", () => {
  let taxonomy: InMemoryTaxonomyRepository;
  let auditLog: InMemoryAuditLog;
  let admin: TaxonomyAdmin;

  beforeEach(() => {
    taxonomy = new InMemoryTaxonomyRepository();
    auditLog = new InMemoryAuditLog();
    admin = new TaxonomyAdmin({ taxonomy, auditLog });
  });

  it("[BO-05.1] creates a category type and records it", async () => {
    const id = await admin.saveCategoryType(actor, null, typeInput("occasion"));

    expect(await taxonomy.exists("categoryType", id)).toBe(true);
    expect(auditLog.entries[0]).toMatchObject({ action: "categoryType.created", module: "categories" });
  });

  it("refuses a slug already used, but a category slug only within its type", async () => {
    const audience = await admin.saveCategoryType(actor, null, typeInput("public"));
    const article = await admin.saveCategoryType(actor, null, typeInput("article"));
    await admin.saveCategory(actor, null, categoryInput(audience, "cross"));

    await expect(admin.saveCategoryType(actor, null, typeInput("public"))).rejects.toBeInstanceOf(SlugAlreadyTaken);
    await expect(admin.saveCategory(actor, null, categoryInput(audience, "cross"))).rejects.toBeInstanceOf(SlugAlreadyTaken);
    await expect(admin.saveCategory(actor, null, categoryInput(article, "cross"))).resolves.toBeDefined();
  });

  it("refuses a third level of category", async () => {
    const type = await admin.saveCategoryType(actor, null, typeInput("article"));
    const shoes = await admin.saveCategory(actor, null, categoryInput(type, "chaussures"));
    const sneakers = await admin.saveCategory(actor, null, categoryInput(type, "sneakers", shoes));

    await expect(admin.saveCategory(actor, null, categoryInput(type, "montantes", sneakers))).rejects.toBeInstanceOf(InvalidCategoryParent);
  });

  it.each([
    ["categoryType", { categoriesOfType: 4 }, "typeHasCategories"],
    ["category", { productsOfCategory: 12 }, "categoryHasProducts"],
    ["series", { productsOfSeries: 3 }, "seriesHasProducts"],
    ["color", { colorUsage: 9 }, "colorIsUsed"],
  ] as const)("[BO-05.7] blocks the deletion of a %s still in use", async (entity, usage, reason) => {
    const type = await admin.saveCategoryType(actor, null, typeInput("public"));
    const ids = {
      categoryType: type,
      category: await admin.saveCategory(actor, null, categoryInput(type, "hommes")),
      series: await taxonomy.saveSeries(null, { slug: "bandeau", name: "Bandeau" }),
      color: await taxonomy.saveColor(null, { code: "noir", name: "Noir" }),
    };
    taxonomy.usages.set(ids[entity], usage);

    await expect(admin.delete(actor, entity, ids[entity])).rejects.toEqual(new DeletionBlocked(reason, Object.values(usage)[0] ?? 0));
    expect(await taxonomy.exists(entity, ids[entity])).toBe(true);
  });

  it("never deletes the primary brand LTDD", async () => {
    const ltdd = taxonomy.givenPrimaryBrand();

    await expect(admin.delete(actor, "brand", ltdd)).rejects.toEqual(new DeletionBlocked("brandIsPrimary", 1));
  });

  it("deletes an unused element and records it", async () => {
    const color = await taxonomy.saveColor(null, { code: "orange", name: "Orange" });

    await admin.delete(actor, "color", color);

    expect(await taxonomy.exists("color", color)).toBe(false);
    expect(auditLog.actions()).toEqual(["color.deleted"]);
  });
});
