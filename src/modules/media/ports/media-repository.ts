import type { AuditLog } from "@/modules/audit/ports/audit-log";
import type { Media, MediaFolder, MediaKind } from "../application/media";

export const MEDIA_PAGE_SIZE = 25;

export type MediaListFilter = {
  folder?: MediaFolder;
  // One kind, or several (a logo field lists raster images and SVG files).
  kind?: MediaKind | readonly MediaKind[];
  search?: string;
  page: number;
};

export type MediaPage = { items: Media[]; total: number; page: number; pageCount: number };

export interface MediaRepository {
  findById(id: string): Promise<Media | null>;
  // The read of a deletion: locks the row until the end of the transaction (FOR UPDATE), so that an attachment, which
  // takes the same lock (MediaReader.usabilityOf), can never slip between the usage check and the DELETE.
  findForDeletion(id: string): Promise<Media | null>;
  findByIds(ids: string[]): Promise<Media[]>;
  list(filter: MediaListFilter): Promise<MediaPage>;
  insert(media: Media, actorId: string | null): Promise<void>;
  // `null`: a change made by the system, not by a team member (same convention as the journal).
  update(media: Media, actorId: string | null): Promise<void>;
  // A new revision, written only if the stored one is still `expectedRevision`; false otherwise (someone saved first).
  updateRevision(media: Media, expectedRevision: number, actorId: string | null): Promise<boolean>;
  delete(id: string): Promise<void>;
}

// Unit of work of the media module: the repository and the journal share one transaction.
// File storage never runs inside it (no external I/O in a transaction).
export interface MediaTransaction {
  run<T>(work: (context: { media: MediaRepository; auditLog: AuditLog }) => Promise<T>): Promise<T>;
}
