import type { MediaRepository, MediaTransaction } from "../ports/media-repository";
import type { MediaUsageSource } from "../ports/media-usage-source";
import type { Storage } from "../ports/storage";
import type { Clock } from "@/shared/kernel/clock";
import { isPrivateFolder, kindOf, type Media } from "./media";
import { MediaNotFound } from "./media-errors";
import { collectUsages } from "./media-admin";
import { originalFileNameOf, storageKey } from "./media-files";

type Actor = { userId: string };
type Dependencies = { storage: Storage; repository: MediaRepository; transaction: MediaTransaction; clock: Clock };

export type PrivateDocumentInfo = { id: string; name: string; sizeKb: number; isPdf: boolean; inPrivateFolder: boolean };
export type PrivateDocument = { bytes: Uint8Array; mime: string; fileName: string };

// The only use of a document that allows it to be moved into a private folder.
export type PrivateUse = { module: string; field: string };

// "cleanupFailed": the file is private, but a public copy could not be removed: a human has to delete it.
export type PrivatizeOutcome = "moved" | "alreadyPrivate" | "notPdf" | "sharedUse" | "missing" | "cleanupFailed";
export type PrivatizeReport = { id: string; outcome: PrivatizeOutcome }[];

const AUDIT_MODULE = "media";
const TARGET_FOLDER = "consents";

// Reading and migration of the documents kept in a private folder (decision of 16 Dec 2026). The documents are
// never listed nor served publicly: the administration downloads them through a route that checks the permission.
export class PrivateDocuments {
  constructor(
    private readonly deps: Dependencies,
    private readonly usageSources: MediaUsageSource[],
  ) {}

  // The caller has already checked the permission that owns the folder. Every download is written to the journal.
  async download(actor: Actor, id: string): Promise<PrivateDocument> {
    const { deps } = this;
    const media = await deps.repository.findById(id);
    if (!media || !isPrivateFolder(media.folder)) throw new MediaNotFound();
    const bytes = await deps.storage.get(storageKey(media.id, media.revision, originalFileNameOf(media), media.folder));
    if (!bytes) throw new MediaNotFound();

    await deps.transaction.run(({ auditLog }) =>
      auditLog.record({ userId: actor.userId, action: "media.privateDownloaded", module: AUDIT_MODULE, entityType: "Media", entityId: media.id, after: { folder: media.folder } }),
    );
    return { bytes, mime: media.mime, fileName: media.originalName };
  }

  // Name and place of the documents an admin screen shows next to a field: `inPrivateFolder: false` means that the file
  // is still an ordinary media (not moved yet, or not a PDF) and has to be regularized. Unknown identifiers are skipped.
  async describe(ids: string[]): Promise<PrivateDocumentInfo[]> {
    if (ids.length === 0) return [];
    return (await this.deps.repository.findByIds(ids)).map((media) => ({ id: media.id, name: media.originalName, sizeKb: media.sizeKb, isPdf: kindOf(media) === "pdf", inPrivateFolder: isPrivateFolder(media.folder) }));
  }

  // Moves the public PDFs that only serve as `use` (a consent document) into the private folder. Idempotent. A file that is
  // not a PDF, or that something else displays, stays where it is and is reported: nothing is deleted.
  async privatize(ids: string[], use: PrivateUse): Promise<PrivatizeReport> {
    const report: PrivatizeReport = [];
    for (const id of new Set(ids)) report.push({ id, outcome: await this.privatizeOne(id, use) });
    return report;
  }

  private async privatizeOne(id: string, use: PrivateUse): Promise<PrivatizeOutcome> {
    const { deps } = this;
    const media = await deps.repository.findById(id);
    if (!media) return "missing";
    const publicKey = storageKey(media.id, media.revision, originalFileNameOf(media));
    // Already private: a previous run may have stopped before the public copy was removed, so it is removed again.
    if (isPrivateFolder(media.folder)) return (await this.removePublicCopy(publicKey)) ? "alreadyPrivate" : "cleanupFailed";
    if (kindOf(media) !== "pdf") return "notPdf";
    const usages = await collectUsages(this.usageSources, [id]);
    if (usages.some((usage) => usage.module !== use.module || usage.field !== use.field)) return "sharedUse";

    const privateKey = storageKey(media.id, media.revision, originalFileNameOf(media), TARGET_FOLDER);
    const bytes = await deps.storage.get(publicKey);
    // A previous run may have copied the file and stopped before the record changed.
    if (bytes) await deps.storage.put(privateKey, bytes);
    else if (!(await deps.storage.exists(privateKey))) return "missing";

    const next: Media = { ...media, folder: TARGET_FOLDER, updatedAt: deps.clock.now() };
    await deps.transaction.run(async ({ media: repository, auditLog }) => {
      await repository.update(next, null);
      await auditLog.record({ userId: null, action: "media.privatized", module: AUDIT_MODULE, entityType: "Media", entityId: id, before: { folder: media.folder }, after: { folder: next.folder } });
    });
    return (await this.removePublicCopy(publicKey)) ? "moved" : "cleanupFailed";
  }

  private async removePublicCopy(publicKey: string): Promise<boolean> {
    try {
      await this.deps.storage.remove([publicKey]);
      return !(await this.deps.storage.exists(publicKey));
    } catch {
      return false;
    }
  }
}
