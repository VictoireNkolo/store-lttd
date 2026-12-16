import { describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import type { MediaUsability } from "@/shared/kernel/media-references";
import { InMemoryPartnerRepository } from "../testing/in-memory-partners";
import type { PartnerInput } from "./partner";
import { partnerTrashBin } from "./partner-trash";

const actor = { userId: "u1" };
// "gone" does not exist any more; "doc.pdf" is a PDF, never a logo.
const media: MediaUsability = {
  usabilityOf: async (ids) => ids.filter((id) => id !== "gone").map((id) => ({ id, hasAlt: true, kind: id.endsWith(".pdf") ? ("pdf" as const) : ("image" as const) })),
};

function input(overrides: Partial<PartnerInput> = {}): PartnerInput {
  return {
    name: "Partenaire",
    slug: "partenaire",
    acronym: "PAR",
    categoryId: "category-1",
    role: "",
    description: "",
    logoDarkId: "logo-dark",
    logoLightId: "logo-light",
    link: null,
    openInNewTab: true,
    showOnHome: false,
    showOnPage: true,
    startsAt: null,
    endsAt: null,
    status: "published",
    ...overrides,
  };
}

async function trashed(partners: InMemoryPartnerRepository, overrides: Partial<PartnerInput> = {}): Promise<string> {
  const partner = await partners.save(null, input(overrides));
  await partners.softDelete(partner.id);
  return partner.id;
}

function setup() {
  const partners = new InMemoryPartnerRepository();
  const auditLog = new InMemoryAuditLog();
  return { partners, auditLog, bin: partnerTrashBin({ store: partners, auditLog, media }) };
}

describe("partner trash", () => {
  it("[BO-03.4] lists the deleted partners with their acronym, not the live ones", async () => {
    const { partners, bin } = setup();
    const id = await trashed(partners);
    await partners.save(null, input({ name: "Vivant", slug: "vivant" }));

    expect(await bin.list()).toEqual([{ kind: "partner", id, name: "Partenaire", detail: "PAR", deletedAt: partners.now }]);
  });

  it("[BO-03.4] restores a partner as it was, and journals it", async () => {
    const { partners, auditLog, bin } = setup();
    const id = await trashed(partners);

    expect(await bin.restore(actor, "partner", id)).toEqual({ name: "Partenaire", hidden: false });

    expect(await partners.findById(id)).toMatchObject({ status: "published" });
    expect(auditLog.entries[0]).toMatchObject({ action: "partner.restored", module: "partners", entityType: "partner", entityId: id });
  });

  it("[BO-03.4] brings back hidden a published partner whose logo is gone or is not an image", async () => {
    const { partners, bin } = setup();
    const missing = await trashed(partners, { slug: "a", logoDarkId: "gone" });
    const pdf = await trashed(partners, { slug: "b", logoLightId: "doc.pdf" });

    expect(await bin.restore(actor, "partner", missing)).toMatchObject({ hidden: true });
    expect(await bin.restore(actor, "partner", pdf)).toMatchObject({ hidden: true });
    expect(await partners.findById(missing)).toMatchObject({ status: "hidden" });
  });

  it("keeps a draft as a draft and accepts a partner without logo", async () => {
    const { partners, bin } = setup();
    const draft = await trashed(partners, { slug: "c", status: "draft", logoDarkId: "gone" });
    const noLogo = await trashed(partners, { slug: "d", logoDarkId: null, logoLightId: null });

    expect(await bin.restore(actor, "partner", draft)).toMatchObject({ hidden: false });
    expect(await bin.restore(actor, "partner", noLogo)).toMatchObject({ hidden: false });
    expect(await partners.findById(draft)).toMatchObject({ status: "draft" });
  });

  it("refuses a partner that is not in the trash", async () => {
    const { partners, bin } = setup();
    const alive = (await partners.save(null, input())).id;

    await expect(bin.restore(actor, "partner", alive)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
