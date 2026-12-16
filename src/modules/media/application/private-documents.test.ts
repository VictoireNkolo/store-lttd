import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { fixedClock } from "@/shared/kernel/clock";
import { FakeImageProcessor, InMemoryMediaRepository, InMemoryMediaTransaction, InMemoryMediaUsageSource, InMemoryRoutedStorage, InMemoryStorage, fakePng } from "../testing/in-memory-media";
import { UploadMedia } from "./media-admin";
import { MediaLibrary } from "./media-library";
import { MediaNotFound, UnsupportedMediaTypeForFolder } from "./media-errors";
import { PrivateDocuments } from "./private-documents";

const actor = { userId: "user-1" };
const text = (value: string) => new TextEncoder().encode(value);
const consentRule = { module: "ambassadors", field: "consentDocument" };

function setup(usages: InMemoryMediaUsageSource = new InMemoryMediaUsageSource()) {
  const repository = new InMemoryMediaRepository();
  const publicStorage = new InMemoryStorage();
  const privateStorage = new InMemoryStorage();
  const storage = new InMemoryRoutedStorage(publicStorage, privateStorage);
  const auditLog = new InMemoryAuditLog();
  let counter = 0;
  const deps = {
    storage,
    images: new FakeImageProcessor(),
    repository,
    transaction: new InMemoryMediaTransaction(repository, auditLog),
    clock: fixedClock(new Date("2026-12-16T10:00:00Z")),
    newId: () => `media-${++counter}`,
  };
  return {
    repository,
    publicStorage,
    privateStorage,
    auditLog,
    upload: new UploadMedia(deps),
    library: new MediaLibrary(repository, [usages]),
    documents: new PrivateDocuments(deps, [usages]),
  };
}

describe("private consent documents", () => {
  let context: ReturnType<typeof setup>;
  beforeEach(() => {
    context = setup();
  });

  it("[BO-06.5] stores a consent PDF in the private directory, never in the public one", async () => {
    const media = await context.upload.execute({ actor, fileName: "consentement.pdf", bytes: text("%PDF-1.4 signed"), folder: "consents" });

    expect(media).toMatchObject({ folder: "consents", mime: "application/pdf" });
    expect([...context.privateStorage.files.keys()]).toEqual(["media-1/1/original.pdf"]);
    expect(context.publicStorage.files.size).toBe(0);
  });

  it("[BO-06.5] refuses a consent that is not a PDF", async () => {
    await expect(context.upload.execute({ actor, fileName: "scan.png", bytes: fakePng(10, 10), folder: "consents" })).rejects.toThrow(UnsupportedMediaTypeForFolder);
  });

  it("never lists a private document in the library, whatever the filter", async () => {
    await context.upload.execute({ actor, fileName: "consentement.pdf", bytes: text("%PDF-1.4"), folder: "consents" });
    await context.upload.execute({ actor, fileName: "attestation.pdf", bytes: text("%PDF-1.4"), folder: "other", alt: "Attestation" });

    expect((await context.library.list({ page: 1 })).items.map((item) => item.media.originalName)).toEqual(["attestation.pdf"]);
    expect((await context.library.list({ page: 1, folder: "consents" })).total).toBe(0);
    expect((await context.library.list({ page: 1, kind: ["pdf"] })).items).toHaveLength(1);
  });

  it("does not describe a private document to the storefront or to the library detail", async () => {
    const media = await context.upload.execute({ actor, fileName: "consentement.pdf", bytes: text("%PDF-1.4"), folder: "consents" });

    expect(await context.library.summaries([media.id])).toEqual([]);
    await expect(context.library.detail(media.id)).rejects.toThrow(MediaNotFound);
  });

  it("downloads the document for the administration and writes the download to the journal", async () => {
    const media = await context.upload.execute({ actor, fileName: "Accord Aïcha.pdf", bytes: text("%PDF-1.4 signed"), folder: "consents" });

    const file = await context.documents.download(actor, media.id);

    expect(file).toMatchObject({ mime: "application/pdf", fileName: "Accord Aïcha.pdf" });
    expect(new TextDecoder().decode(file.bytes)).toBe("%PDF-1.4 signed");
    expect(context.auditLog.entries.at(-1)).toMatchObject({ action: "media.privateDownloaded", entityId: media.id, userId: "user-1" });
    // The journal names the document by its identifier only: the file name may carry the ambassador's name.
    expect(JSON.stringify(context.auditLog.entries.at(-1))).not.toContain("Aïcha");
  });

  it("describes the documents of a field, and tells which ones are not private PDFs yet", async () => {
    const consent = await context.upload.execute({ actor, fileName: "accord.pdf", bytes: text("%PDF-1.4"), folder: "consents" });
    const scan = await context.upload.execute({ actor, fileName: "scan.png", bytes: fakePng(10, 10), folder: "other", alt: "Scan" });

    expect(await context.documents.describe([consent.id, scan.id, "ghost"])).toEqual([
      { id: consent.id, name: "accord.pdf", sizeKb: 1, isPdf: true, inPrivateFolder: true },
      { id: scan.id, name: "scan.png", sizeKb: 1, isPdf: false, inPrivateFolder: false },
    ]);
  });

  it("refuses to download a public media through the private door", async () => {
    const media = await context.upload.execute({ actor, fileName: "attestation.pdf", bytes: text("%PDF-1.4"), folder: "other", alt: "Attestation" });

    await expect(context.documents.download(actor, media.id)).rejects.toThrow(MediaNotFound);
  });
});

describe("PrivatizeMedia (move of the existing consent documents)", () => {
  it("moves a public PDF used only as a consent document, and removes the public copy", async () => {
    const usages = new InMemoryMediaUsageSource([{ mediaId: "media-1", module: "ambassadors", entityType: "ambassador", entityId: "a1", entityName: "Aïcha", field: "consentDocument", href: "/admin/ambassadeurs" }]);
    const context = setup(usages);
    const media = await context.upload.execute({ actor, fileName: "accord.pdf", bytes: text("%PDF-1.4 old"), folder: "other", alt: "Accord" });
    expect(context.publicStorage.files.has("media-1/1/original.pdf")).toBe(true);

    const report = await context.documents.privatize([media.id], consentRule);

    expect(report).toEqual([{ id: "media-1", outcome: "moved" }]);
    expect(context.repository.items.get("media-1")?.folder).toBe("consents");
    expect(context.publicStorage.files.size).toBe(0);
    expect(new TextDecoder().decode(context.privateStorage.files.get("media-1/1/original.pdf"))).toBe("%PDF-1.4 old");
  });

  it("is idempotent: a document already private is left alone", async () => {
    const context = setup();
    const media = await context.upload.execute({ actor, fileName: "accord.pdf", bytes: text("%PDF-1.4"), folder: "consents" });

    expect(await context.documents.privatize([media.id], consentRule)).toEqual([{ id: media.id, outcome: "alreadyPrivate" }]);
    expect(await context.documents.privatize([media.id], consentRule)).toEqual([{ id: media.id, outcome: "alreadyPrivate" }]);
  });

  it("finishes an interrupted run: a private document that still has a public copy loses the copy", async () => {
    const context = setup();
    const media = await context.upload.execute({ actor, fileName: "accord.pdf", bytes: text("%PDF-1.4"), folder: "consents" });
    // The record was changed, the removal of the public copy never happened.
    await context.publicStorage.put(`${media.id}/1/original.pdf`, text("%PDF-1.4"));

    expect(await context.documents.privatize([media.id], consentRule)).toEqual([{ id: media.id, outcome: "alreadyPrivate" }]);
    expect(context.publicStorage.files.size).toBe(0);
  });

  it("reports a public copy that cannot be removed instead of claiming success", async () => {
    const context = setup();
    const media = await context.upload.execute({ actor, fileName: "accord.pdf", bytes: text("%PDF-1.4"), folder: "consents" });
    await context.publicStorage.put(`${media.id}/1/original.pdf`, text("%PDF-1.4"));
    context.publicStorage.remove = async () => {
      throw new Error("disk busy");
    };

    expect(await context.documents.privatize([media.id], consentRule)).toEqual([{ id: media.id, outcome: "cleanupFailed" }]);
  });

  it("leaves a document that is not a PDF where it is, and reports it to be regularized", async () => {
    const usages = new InMemoryMediaUsageSource([{ mediaId: "media-1", module: "ambassadors", entityType: "ambassador", entityId: "a1", entityName: "Aïcha", field: "consentDocument", href: "/admin/ambassadeurs" }]);
    const context = setup(usages);
    const media = await context.upload.execute({ actor, fileName: "scan.png", bytes: fakePng(10, 10), folder: "other", alt: "Scan" });

    expect(await context.documents.privatize([media.id], consentRule)).toEqual([{ id: "media-1", outcome: "notPdf" }]);
    expect(context.repository.items.get("media-1")?.folder).toBe("other");
    expect(context.publicStorage.files.has("media-1/1/original.png")).toBe(true);
  });

  it("does not hide a PDF that something else still displays", async () => {
    const usages = new InMemoryMediaUsageSource([
      { mediaId: "media-1", module: "ambassadors", entityType: "ambassador", entityId: "a1", entityName: "Aïcha", field: "consentDocument", href: "/admin/ambassadeurs" },
      { mediaId: "media-1", module: "rewards", entityType: "reward", entityId: "r1", entityName: "Prix", field: "certificate", href: "/admin/rewards" },
    ]);
    const context = setup(usages);
    const media = await context.upload.execute({ actor, fileName: "accord.pdf", bytes: text("%PDF-1.4"), folder: "other", alt: "Accord" });

    expect(await context.documents.privatize([media.id], consentRule)).toEqual([{ id: "media-1", outcome: "sharedUse" }]);
    expect(context.repository.items.get("media-1")?.folder).toBe("other");
  });

  it("reports an unknown media", async () => {
    expect(await setup().documents.privatize(["ghost"], consentRule)).toEqual([{ id: "ghost", outcome: "missing" }]);
  });
});
