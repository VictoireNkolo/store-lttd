import {
  DEFAULT_HOME_SETTINGS,
  HOME_SECTION_KEYS,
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
} from "../application/home-content";
import type { HomeRepository } from "../ports/home-repository";
import type { MoveDirection } from "../ports/ordered-collection";
import { InMemoryOrderedCollection } from "./in-memory-content";

export class InMemoryHomeRepository implements HomeRepository {
  readonly slides = new InMemoryOrderedCollection<HeroSlideRecord, HeroSlideInput>((id, input) => ({ id, position: 0, ...input }));
  readonly announcements = new InMemoryOrderedCollection<AnnouncementRecord, AnnouncementInput>((id, input) => ({ id, position: 0, ...input }));
  readonly banners = new InMemoryOrderedCollection<BannerRecord, BannerInput>((id, input) => ({ id, position: 0, ...input }), (row) => row.placement);
  readonly trust = new InMemoryOrderedCollection<TrustItemRecord, TrustItemInput>((id, input) => ({ id, position: 0, ...input }));
  private readonly stored = new Map<HomeSettingsGroup, unknown>();
  private readonly sectionRows: HomeSectionRecord[] = HOME_SECTION_KEYS.map((key, index) => ({ key, title: key, subtitle: "", enabled: true, position: index + 1 }));

  readonly sections = {
    list: async (): Promise<HomeSectionRecord[]> => [...this.sectionRows].sort((a, b) => a.position - b.position),
    save: async (key: HomeSectionKey, input: HomeSectionInput, _actorId?: string): Promise<void> => {
      Object.assign(this.sectionRows.find((row) => row.key === key) ?? {}, input);
    },
    move: async (key: HomeSectionKey, direction: MoveDirection): Promise<void> => {
      const ordered = [...this.sectionRows].sort((a, b) => a.position - b.position);
      const index = ordered.findIndex((row) => row.key === key);
      const other = ordered[direction === "up" ? index - 1 : index + 1];
      const row = ordered[index];
      if (!row || !other) return;
      [row.position, other.position] = [other.position, row.position];
    },
  };

  async settings<G extends HomeSettingsGroup>(group: G): Promise<HomeSettings[G]> {
    return mergeHomeSettings(group, this.stored.get(group));
  }

  async saveSettings<G extends HomeSettingsGroup>(group: G, values: HomeSettings[G]): Promise<void> {
    this.stored.set(group, { ...values });
  }

  defaults(): HomeSettings {
    return DEFAULT_HOME_SETTINGS;
  }
}
