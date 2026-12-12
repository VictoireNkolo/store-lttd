import type { MenuEntry } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import { DEFAULT_FOOTER, type FooterConfigRecord, type MenuEntryInput, type MenuEntryRecord } from "../../application/navigation";
import type { NavigationRepository } from "../../ports/navigation-repository";
import { PrismaOrderedCollection } from "./prisma-ordered-collection";

const FOOTER_ID = "footer";

function toRecord(row: MenuEntry): MenuEntryRecord {
  return {
    id: row.id,
    placement: row.placement,
    label: row.label,
    targetKind: row.targetKind,
    targetValue: row.targetValue,
    visibility: row.visibility,
    parentId: row.parentId,
    position: row.position,
    status: row.status,
  };
}

class PrismaMenuEntries extends PrismaOrderedCollection<MenuEntryRecord, MenuEntryInput> {
  constructor(private readonly client: TransactionClient) {
    super();
  }

  async list(): Promise<MenuEntryRecord[]> {
    const rows = await this.client.menuEntry.findMany({ orderBy: [{ placement: "asc" }, { position: "asc" }] });
    return rows.map(toRecord);
  }

  async find(id: string): Promise<MenuEntryRecord | null> {
    const row = await this.client.menuEntry.findUnique({ where: { id } });
    return row ? toRecord(row) : null;
  }

  async save(id: string | null, input: MenuEntryInput, actorId: string): Promise<string> {
    const values = { ...input, targetValue: input.targetValue.trim() };
    if (id) {
      await this.client.menuEntry.update({ where: { id }, data: { ...values, updatedBy: actorId } });
      return id;
    }
    const last = await this.client.menuEntry.aggregate({ where: { placement: input.placement, parentId: input.parentId }, _max: { position: true } });
    const created = await this.client.menuEntry.create({ data: { ...values, position: (last._max.position ?? 0) + 1, createdBy: actorId, updatedBy: actorId } });
    return created.id;
  }

  async delete(id: string): Promise<void> {
    await this.client.menuEntry.delete({ where: { id } });
  }

  protected async siblingIds(id: string): Promise<string[]> {
    const row = await this.client.menuEntry.findUnique({ where: { id }, select: { placement: true, parentId: true } });
    if (!row) return [];
    const siblings = await this.client.menuEntry.findMany({
      where: { placement: row.placement, parentId: row.parentId },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      select: { id: true },
    });
    return siblings.map((sibling) => sibling.id);
  }

  protected async setPosition(id: string, position: number): Promise<void> {
    await this.client.menuEntry.update({ where: { id }, data: { position } });
  }
}

export class PrismaNavigationRepository implements NavigationRepository {
  readonly entries: PrismaMenuEntries;

  constructor(private readonly client: TransactionClient) {
    this.entries = new PrismaMenuEntries(client);
  }

  async footer(): Promise<FooterConfigRecord> {
    const row = await this.client.footerConfig.findUnique({ where: { id: FOOTER_ID } });
    if (!row) return { ...DEFAULT_FOOTER };
    return {
      presentation: row.presentation,
      copyright: row.copyright,
      showAdminAccess: row.showAdminAccess,
      showSocialInMobile: row.showSocialInMobile,
      creditText: row.creditText,
      creditUrl: row.creditUrl,
      creditNewTab: row.creditNewTab,
    };
  }

  async saveFooter(values: Partial<FooterConfigRecord>, actorId: string): Promise<void> {
    await this.client.footerConfig.upsert({
      where: { id: FOOTER_ID },
      create: { id: FOOTER_ID, ...DEFAULT_FOOTER, ...values, updatedBy: actorId },
      update: { ...values, updatedBy: actorId },
    });
  }
}
