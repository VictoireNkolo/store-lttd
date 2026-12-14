import type { PopularSearchInput, PopularSearchRecord } from "../application/popular-searches";
import type { OrderedCollection } from "./ordered-collection";

export type PopularSearchRepository = OrderedCollection<PopularSearchRecord, PopularSearchInput>;
