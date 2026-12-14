import type { PopularSearchInput, PopularSearchRecord } from "../application/popular-searches";
import { InMemoryOrderedCollection } from "./in-memory-content";

export class InMemoryPopularSearches extends InMemoryOrderedCollection<PopularSearchRecord, PopularSearchInput> {
  constructor() {
    super((id, input) => ({ id, position: 0, ...input }));
  }

  // A copy, like a database read: later writes must not alter what the caller already holds.
  override async find(id: string): Promise<PopularSearchRecord | null> {
    const row = await super.find(id);
    return row ? { ...row } : null;
  }
}
