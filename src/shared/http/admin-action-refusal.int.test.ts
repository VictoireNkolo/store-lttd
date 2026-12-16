import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// The only seam is the request context of Next (the session cookie): the guard below applies the real decision
// function `can` to the real default permissions of a role, so what is tested is that each action asks for the right
// permission before it touches anything.
const current = vi.hoisted(() => ({ actor: null as null | { userId: string; permissions: Record<string, string> } }));

vi.mock("@/modules/identity/adapters/in/next/admin-guard", async () => {
  const { can } = await import("@/modules/identity/application/permissions");
  return {
    requireAdminPermission: async (key: string, level: string) => {
      if (!current.actor || !can(current.actor.permissions as never, key as never, level as never)) throw new Error("FORBIDDEN");
      return current.actor;
    },
    isSuperAdminActor: () => false,
  };
});
vi.mock("next/cache", async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), revalidateTag: vi.fn(), revalidatePath: vi.fn() }));

import { disconnect } from "@/composition-root";
import { bulkAmbassadorsAction, reorderAmbassadorsAction } from "@/modules/ambassadors/adapters/in/next/ambassador-actions";
import { bulkMessagesAction } from "@/modules/contact/adapters/in/next/message-actions";
import { duplicateItemAction, reorderItemsAction } from "@/modules/content/adapters/in/next/home-actions";
import { reorderMenuEntriesAction } from "@/modules/content/adapters/in/next/navigation-actions";
import { bulkPagesAction } from "@/modules/content/adapters/in/next/page-actions";
import { DEFAULT_ROLE_PERMISSIONS } from "@/modules/identity/application/permissions";
import { bulkPartnersAction, reorderPartnersAction } from "@/modules/partners/adapters/in/next/partner-actions";
import { bulkAwardsAction, reorderAwardsAction } from "@/modules/rewards/adapters/in/next/award-actions";
import { prisma } from "@/shared/persistence/prisma-client";

const SUFFIX = `refusal-${Date.now().toString(36)}`;
const ids: Record<string, string> = {};

function actAs(role: "ORDER_MANAGER" | "EDITOR"): void {
  current.actor = { userId: "refused-user", permissions: DEFAULT_ROLE_PERMISSIONS[role] as never };
}

describe("administration actions refuse a role without the right to manage [BO-02.1, BO-03.2]", () => {
  beforeAll(async () => {
    const category = await prisma.partnerCategory.upsert({ where: { slug: SUFFIX }, update: {}, create: { slug: SUFFIX, name: SUFFIX } });
    ids.partnerCategory = category.id;
    ids.partner = (await prisma.partner.create({ data: { slug: SUFFIX, name: SUFFIX, categoryId: category.id, status: "draft" } })).id;
    ids.ambassador = (await prisma.ambassador.create({ data: { slug: SUFFIX, name: SUFFIX, status: "draft" } })).id;
    ids.award = (await prisma.award.create({ data: { slug: SUFFIX, name: SUFFIX, year: 2020, status: "draft" } })).id;
    ids.page = (await prisma.page.create({ data: { slug: SUFFIX, kind: "institutional", status: "draft", title: SUFFIX } })).id;
    ids.message = (await prisma.contactMessage.create({ data: { reference: `MSG-${SUFFIX}`, idempotencyKey: SUFFIX, name: SUFFIX, subject: "Autre", message: "Un message assez long" } })).id;
    ids.slide = (await prisma.heroSlide.create({ data: { title: SUFFIX, status: "published" } })).id;
    ids.entry = (await prisma.menuEntry.create({ data: { label: SUFFIX, placement: "main", targetKind: "url", targetValue: "/contact" } })).id;
  });

  afterAll(async () => {
    await prisma.partner.deleteMany({ where: { slug: SUFFIX } });
    await prisma.partnerCategory.deleteMany({ where: { slug: SUFFIX } });
    await prisma.ambassador.deleteMany({ where: { slug: SUFFIX } });
    await prisma.award.deleteMany({ where: { slug: SUFFIX } });
    await prisma.page.deleteMany({ where: { slug: SUFFIX } });
    await prisma.contactMessage.deleteMany({ where: { idempotencyKey: SUFFIX } });
    await prisma.heroSlide.deleteMany({ where: { title: { startsWith: SUFFIX } } });
    await prisma.menuEntry.deleteMany({ where: { label: SUFFIX } });
    await disconnect();
  });

  it("bulk actions: nothing is published, hidden, deleted or marked, and nothing is journaled", async () => {
    actAs("ORDER_MANAGER");
    const journalBefore = await prisma.auditLogEntry.count();

    await expect(bulkPartnersAction("delete", [ids.partner as string])).rejects.toThrow("FORBIDDEN");
    await expect(bulkAmbassadorsAction("delete", [ids.ambassador as string])).rejects.toThrow("FORBIDDEN");
    await expect(bulkAwardsAction("delete", [ids.award as string])).rejects.toThrow("FORBIDDEN");
    await expect(bulkPagesAction("publish", [ids.page as string])).rejects.toThrow("FORBIDDEN");
    actAs("EDITOR");
    await expect(bulkMessagesAction("archive", [ids.message as string])).rejects.toThrow("FORBIDDEN");

    expect((await prisma.partner.findUniqueOrThrow({ where: { id: ids.partner } })).deletedAt).toBeNull();
    expect((await prisma.ambassador.findUniqueOrThrow({ where: { id: ids.ambassador } })).deletedAt).toBeNull();
    expect((await prisma.award.findUniqueOrThrow({ where: { id: ids.award } })).deletedAt).toBeNull();
    expect((await prisma.page.findUniqueOrThrow({ where: { id: ids.page } })).status).toBe("draft");
    expect((await prisma.contactMessage.findUniqueOrThrow({ where: { id: ids.message } })).status).toBe("submitted");
    expect(await prisma.auditLogEntry.count()).toBe(journalBefore);
  });

  it("order actions: the stored order does not change", async () => {
    actAs("ORDER_MANAGER");
    const positions = async () => ({
      partner: (await prisma.partner.findUniqueOrThrow({ where: { id: ids.partner } })).position,
      slide: (await prisma.heroSlide.findUniqueOrThrow({ where: { id: ids.slide } })).position,
      entry: (await prisma.menuEntry.findUniqueOrThrow({ where: { id: ids.entry } })).position,
    });
    const before = await positions();

    await expect(reorderPartnersAction([ids.partner as string])).rejects.toThrow("FORBIDDEN");
    await expect(reorderAmbassadorsAction([ids.ambassador as string])).rejects.toThrow("FORBIDDEN");
    await expect(reorderAwardsAction([ids.award as string])).rejects.toThrow("FORBIDDEN");
    await expect(reorderItemsAction("slide", [ids.slide as string])).rejects.toThrow("FORBIDDEN");
    await expect(reorderMenuEntriesAction([ids.entry as string])).rejects.toThrow("FORBIDDEN");

    expect(await positions()).toEqual(before);
  });

  it("the copy of a slide is refused and creates nothing", async () => {
    actAs("ORDER_MANAGER");
    const form = new FormData();
    form.set("entity", "slide");
    form.set("id", ids.slide as string);

    await expect(duplicateItemAction({}, form)).rejects.toThrow("FORBIDDEN");

    expect(await prisma.heroSlide.count({ where: { title: { startsWith: SUFFIX } } })).toBe(1);
  });
});
