import type {
  AnnouncementInput,
  AnnouncementRecord,
  BannerInput,
  BannerRecord,
  HeroSlideInput,
  HeroSlideRecord,
  HomeSectionInput,
  HomeSectionKey,
  HomeSectionRecord,
  HomeSettings,
  HomeSettingsGroup,
  TrustItemInput,
  TrustItemRecord,
} from "../application/home-content";
import type { MoveDirection, OrderedCollection } from "./ordered-collection";

export interface HomeRepository {
  sections: {
    list(): Promise<HomeSectionRecord[]>;
    save(key: HomeSectionKey, input: HomeSectionInput, actorId: string): Promise<void>;
    move(key: HomeSectionKey, direction: MoveDirection): Promise<void>;
  };
  slides: OrderedCollection<HeroSlideRecord, HeroSlideInput>;
  announcements: OrderedCollection<AnnouncementRecord, AnnouncementInput>;
  banners: OrderedCollection<BannerRecord, BannerInput>;
  trust: OrderedCollection<TrustItemRecord, TrustItemInput>;
  settings<G extends HomeSettingsGroup>(group: G): Promise<HomeSettings[G]>;
  saveSettings<G extends HomeSettingsGroup>(group: G, values: HomeSettings[G], actorId: string): Promise<void>;
}
