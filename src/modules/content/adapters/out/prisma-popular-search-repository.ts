import type { PopularSearch } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import { searchTermKey, type PopularSearchInput, type PopularSearchRecord } from "../../application/popular-searches";
import { PrismaOrderedCollection } from "./prisma-ordered-collection";

function toRecord(row: PopularSearch): PopularSearchRecord {
  return { id: row.id, term: row.term, position: row.position };
}

export class PrismaPopularSearchRepository extends PrismaOrderedCollection<PopularSearchRecord, PopularSearchInput> {
  constructor(private readonly client: TransactionClient) {
    super();
  }

  async list(): Promise<PopularSearchRecord[]> {
    const rows = await this.client.popularSearch.findMany({ orderBy: [{ position: "asc" }, { createdAt: "asc" }] });
    return rows.map(toRecord);
  }

  async find(id: string): Promise<PopularSearchRecord | null> {
    const row = await this.client.popularSearch.findUnique({ where: { id } });
    return row ? toRecord(row) : null;
  }

  async save(id: string | null, input: PopularSearchInput, actorId: string): Promise<string> {
    const values = { term: input.term, termKey: searchTermKey(input.term) };
    if (id) {
      await this.client.popularSearch.update({ where: { id }, data: { ...values, updatedBy: actorId } });
      return id;
    }
    const last = await this.client.popularSearch.aggregate({ _max: { position: true } });
    const created = await this.client.popularSearch.create({ data: { ...values, position: (last._max.position ?? 0) + 1, createdBy: actorId, updatedBy: actorId } });
    return created.id;
  }

  async delete(id: string): Promise<void> {
    await this.client.popularSearch.delete({ where: { id } });
  }

  protected async siblingIds(): Promise<string[]> {
    const rows = await this.client.popularSearch.findMany({ orderBy: [{ position: "asc" }, { createdAt: "asc" }], select: { id: true } });
    return rows.map((row) => row.id);
  }

  protected async setPosition(id: string, position: number): Promise<void> {
    await this.client.popularSearch.update({ where: { id }, data: { position } });
  }
}
