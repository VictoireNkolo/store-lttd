import type { Ambassador, AmbassadorInput } from "../application/ambassador";

export interface AmbassadorRepository {
  // Every ambassador that is not deleted, in display order.
  list(options?: { search?: string }): Promise<Ambassador[]>;
  findById(id: string): Promise<Ambassador | null>;
  // Deleted ambassadors keep their slug in the database, so they count as taken.
  slugTaken(slug: string, exceptId?: string): Promise<boolean>;
  save(id: string | null, input: AmbassadorInput, userId: string): Promise<Ambassador>;
  softDelete(id: string, userId: string): Promise<void>;
  reorder(orderedIds: string[]): Promise<void>;
  // The consent documents of every ambassador, the ones in the trash included (a restored ambassador needs its document).
  consentDocuments(): Promise<{ ambassadorId: string; name: string; documentId: string; inTrash: boolean }[]>;
}
