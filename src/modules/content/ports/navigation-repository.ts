import type { FooterConfigRecord, MenuEntryInput, MenuEntryRecord } from "../application/navigation";
import type { OrderedCollection } from "./ordered-collection";

export interface NavigationRepository {
  entries: OrderedCollection<MenuEntryRecord, MenuEntryInput>;
  footer(): Promise<FooterConfigRecord>;
  saveFooter(values: Partial<FooterConfigRecord>, actorId: string): Promise<void>;
}
