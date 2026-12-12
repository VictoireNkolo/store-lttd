import type { Prisma } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import {
  mergeHomeSettings,
  type AnnouncementInput,
  type AnnouncementRecord,
  type BannerInput,
  type BannerRecord,
  type HeroSlideInput,
  type HeroSlideRecord,
  type HomeSectionInput,
  type HomeSectionKey,
  type HomeSectionRecord,
  type HomeSettings,
  type HomeSettingsGroup,
  type TrustItemInput,
  type TrustItemRecord,
} from "../../application/home-content";
import { reorderedIds } from "../../application/ordering";
import type { HomeRepository } from "../../ports/home-repository";
import type { MoveDirection } from "../../ports/ordered-collection";
import { PrismaOrderedCollection } from "./prisma-ordered-collection";

const ORDER = [{ position: "asc" as const }, { createdAt: "asc" as const }];

class PrismaSlides extends PrismaOrderedCollection<HeroSlideRecord, HeroSlideInput> {
  constructor(private readonly client: TransactionClient) {
    super();
  }
  async list() {
    const rows = await this.client.heroSlide.findMany({ orderBy: ORDER });
    return rows.map(({ createdAt: _createdAt, updatedAt: _updatedAt, updatedBy: _updatedBy, ...record }) => record);
  }
  async find(id: string) {
    return (await this.list()).find((row) => row.id === id) ?? null;
  }
  async save(id: string | null, input: HeroSlideInput, actorId: string) {
    if (id) {
      await this.client.heroSlide.update({ where: { id }, data: { ...input, updatedBy: actorId } });
      return id;
    }
    const last = await this.client.heroSlide.aggregate({ _max: { position: true } });
    return (await this.client.heroSlide.create({ data: { ...input, position: (last._max.position ?? 0) + 1, updatedBy: actorId } })).id;
  }
  async delete(id: string) {
    await this.client.heroSlide.delete({ where: { id } });
  }
  protected async siblingIds() {
    return (await this.client.heroSlide.findMany({ orderBy: ORDER, select: { id: true } })).map((row) => row.id);
  }
  protected async setPosition(id: string, position: number) {
    await this.client.heroSlide.update({ where: { id }, data: { position } });
  }
}

class PrismaAnnouncements extends PrismaOrderedCollection<AnnouncementRecord, AnnouncementInput> {
  constructor(private readonly client: TransactionClient) {
    super();
  }
  async list() {
    const rows = await this.client.announcementMessage.findMany({ orderBy: ORDER });
    return rows.map(({ createdAt: _createdAt, updatedAt: _updatedAt, updatedBy: _updatedBy, ...record }) => record);
  }
  async find(id: string) {
    return (await this.list()).find((row) => row.id === id) ?? null;
  }
  async save(id: string | null, input: AnnouncementInput, actorId: string) {
    if (id) {
      await this.client.announcementMessage.update({ where: { id }, data: { ...input, updatedBy: actorId } });
      return id;
    }
    const last = await this.client.announcementMessage.aggregate({ _max: { position: true } });
    return (await this.client.announcementMessage.create({ data: { ...input, position: (last._max.position ?? 0) + 1, updatedBy: actorId } })).id;
  }
  async delete(id: string) {
    await this.client.announcementMessage.delete({ where: { id } });
  }
  protected async siblingIds() {
    return (await this.client.announcementMessage.findMany({ orderBy: ORDER, select: { id: true } })).map((row) => row.id);
  }
  protected async setPosition(id: string, position: number) {
    await this.client.announcementMessage.update({ where: { id }, data: { position } });
  }
}

class PrismaBanners extends PrismaOrderedCollection<BannerRecord, BannerInput> {
  constructor(private readonly client: TransactionClient) {
    super();
  }
  async list() {
    const rows = await this.client.banner.findMany({ orderBy: [{ placement: "asc" }, ...ORDER] });
    return rows.map(({ createdAt: _createdAt, updatedAt: _updatedAt, updatedBy: _updatedBy, ...record }) => record);
  }
  async find(id: string) {
    return (await this.list()).find((row) => row.id === id) ?? null;
  }
  async save(id: string | null, input: BannerInput, actorId: string) {
    if (id) {
      await this.client.banner.update({ where: { id }, data: { ...input, updatedBy: actorId } });
      return id;
    }
    const last = await this.client.banner.aggregate({ where: { placement: input.placement }, _max: { position: true } });
    return (await this.client.banner.create({ data: { ...input, position: (last._max.position ?? 0) + 1, updatedBy: actorId } })).id;
  }
  async delete(id: string) {
    await this.client.banner.delete({ where: { id } });
  }
  protected async siblingIds(id: string) {
    const row = await this.client.banner.findUnique({ where: { id }, select: { placement: true } });
    if (!row) return [];
    return (await this.client.banner.findMany({ where: { placement: row.placement }, orderBy: ORDER, select: { id: true } })).map((sibling) => sibling.id);
  }
  protected async setPosition(id: string, position: number) {
    await this.client.banner.update({ where: { id }, data: { position } });
  }
}

class PrismaTrustItems extends PrismaOrderedCollection<TrustItemRecord, TrustItemInput> {
  constructor(private readonly client: TransactionClient) {
    super();
  }
  async list() {
    const rows = await this.client.trustItem.findMany({ orderBy: ORDER });
    return rows.map(({ createdAt: _createdAt, updatedAt: _updatedAt, updatedBy: _updatedBy, ...record }) => record);
  }
  async find(id: string) {
    return (await this.list()).find((row) => row.id === id) ?? null;
  }
  async save(id: string | null, input: TrustItemInput, actorId: string) {
    if (id) {
      await this.client.trustItem.update({ where: { id }, data: { ...input, updatedBy: actorId } });
      return id;
    }
    const last = await this.client.trustItem.aggregate({ _max: { position: true } });
    return (await this.client.trustItem.create({ data: { ...input, position: (last._max.position ?? 0) + 1, updatedBy: actorId } })).id;
  }
  async delete(id: string) {
    await this.client.trustItem.delete({ where: { id } });
  }
  protected async siblingIds() {
    return (await this.client.trustItem.findMany({ orderBy: ORDER, select: { id: true } })).map((row) => row.id);
  }
  protected async setPosition(id: string, position: number) {
    await this.client.trustItem.update({ where: { id }, data: { position } });
  }
}

export class PrismaHomeRepository implements HomeRepository {
  readonly slides: PrismaSlides;
  readonly announcements: PrismaAnnouncements;
  readonly banners: PrismaBanners;
  readonly trust: PrismaTrustItems;

  constructor(private readonly client: TransactionClient) {
    this.slides = new PrismaSlides(client);
    this.announcements = new PrismaAnnouncements(client);
    this.banners = new PrismaBanners(client);
    this.trust = new PrismaTrustItems(client);
  }

  readonly sections = {
    list: async (): Promise<HomeSectionRecord[]> => {
      const rows = await this.client.homeSection.findMany({ orderBy: { position: "asc" } });
      return rows.map((row) => ({ key: row.key, title: row.title, subtitle: row.subtitle, enabled: row.enabled, position: row.position }));
    },
    save: async (key: HomeSectionKey, input: HomeSectionInput, actorId: string): Promise<void> => {
      await this.client.homeSection.update({ where: { key }, data: { ...input, updatedBy: actorId } });
    },
    move: async (key: HomeSectionKey, direction: MoveDirection): Promise<void> => {
      const ordered = (await this.client.homeSection.findMany({ orderBy: { position: "asc" }, select: { key: true } })).map((row) => row.key);
      const next = reorderedIds(ordered, key, direction);
      if (!next) return;
      for (const [index, sectionKey] of next.entries()) {
        await this.client.homeSection.update({ where: { key: sectionKey as HomeSectionKey }, data: { position: index + 1 } });
      }
    },
  };

  async settings<G extends HomeSettingsGroup>(group: G): Promise<HomeSettings[G]> {
    const row = await this.client.homeSetting.findUnique({ where: { key: group } });
    return mergeHomeSettings(group, row?.value);
  }

  async saveSettings<G extends HomeSettingsGroup>(group: G, values: HomeSettings[G], actorId: string): Promise<void> {
    const value = values as unknown as Prisma.InputJsonValue;
    await this.client.homeSetting.upsert({ where: { key: group }, create: { key: group, value, updatedBy: actorId }, update: { value, updatedBy: actorId } });
  }
}
