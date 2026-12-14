import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { MoveDirection } from "../ports/ordered-collection";
import type { PopularSearchRepository } from "../ports/popular-search-repository";
import { InvalidPopularSearch } from "./content-errors";
import { OrderedContentAdmin, type ContentActor } from "./ordered-content-admin";
import { normalizeSearchTerm, POPULAR_SEARCH_MAX, POPULAR_SEARCH_MAX_LENGTH, searchTermKey, type PopularSearchInput, type PopularSearchRecord } from "./popular-searches";

// Popular searches of the storefront search (BO-07.8). Writes need the `menus` right (checked by the caller).
export class PopularSearchAdmin {
  private readonly terms: OrderedContentAdmin<PopularSearchRecord, PopularSearchInput>;

  constructor(
    private readonly repository: PopularSearchRepository,
    auditLog: AuditLog,
  ) {
    this.terms = new OrderedContentAdmin(repository, auditLog, { module: "menus", entity: "popularSearch" });
  }

  async add(actor: ContentActor, term: string): Promise<string> {
    const clean = normalizeSearchTerm(term);
    const existing = await this.repository.list();
    this.assertValid(clean, existing, null);
    if (existing.length >= POPULAR_SEARCH_MAX) throw new InvalidPopularSearch("limitReached");
    return this.terms.save(actor, null, { term: clean });
  }

  async rename(actor: ContentActor, id: string, term: string): Promise<void> {
    const clean = normalizeSearchTerm(term);
    this.assertValid(clean, await this.repository.list(), id);
    await this.terms.save(actor, id, { term: clean });
  }

  remove(actor: ContentActor, id: string): Promise<void> {
    return this.terms.delete(actor, id);
  }

  move(actor: ContentActor, id: string, direction: MoveDirection): Promise<void> {
    return this.terms.move(actor, id, direction);
  }

  private assertValid(term: string, existing: PopularSearchRecord[], ownId: string | null): void {
    if (term === "") throw new InvalidPopularSearch("empty");
    if (term.length > POPULAR_SEARCH_MAX_LENGTH) throw new InvalidPopularSearch("tooLong");
    const key = searchTermKey(term);
    if (existing.some((row) => row.id !== ownId && searchTermKey(row.term) === key)) throw new InvalidPopularSearch("duplicate");
  }
}
