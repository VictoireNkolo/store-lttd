import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { Media, MediaFolder, MediaKind } from "../application/media";

export const MEDIA_PAGE_SIZE = 25;

export type MediaListFilter = {
  folder?: MediaFolder;
  kind?: MediaKind;
  search?: string;
  page: number;
};

export type MediaPage = { items: Media[]; total: number; page: number; pageCount: number };

export interface MediaRepository {
  findById(id: string): Promise<Media | null>;
  findByIds(ids: string[]): Promise<Media[]>;
  list(filter: MediaListFilter): Promise<MediaPage>;
  insert(media: Media, actorId: string | null): Promise<void>;
  update(media: Media, actorId: string): Promise<void>;
  delete(id: string): Promise<void>;
  // Identifiers of the media created before the cutoff, ascending, after `afterId` (keyset pagination).
  listIdsCreatedBefore(cutoff: Date, afterId: string | null, limit: number): Promise<string[]>;
}

// Unit of work of the media module: the repository and the journal share one transaction.
// File storage never runs inside it (no external I/O in a transaction).
export interface MediaTransaction {
  run<T>(work: (context: { media: MediaRepository; auditLog: AuditLog }) => Promise<T>): Promise<T>;
}
