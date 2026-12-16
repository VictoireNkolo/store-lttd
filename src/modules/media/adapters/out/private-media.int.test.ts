import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { audit } from "@/composition-root";
import { fixedClock } from "@/shared/kernel/clock";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaUnitOfWork } from "@/shared/persistence/prisma-unit-of-work";
import { UploadMedia } from "../../application/media-admin";
import { MediaLibrary } from "../../application/media-library";
import { PrivateDocuments } from "../../application/private-documents";
import { InMemoryMediaUsageSource } from "../../testing/in-memory-media";
import { LocalDiskStorage } from "./local-disk-storage";
import { PrismaMediaRepository } from "./prisma-media-repository";
import { PrismaMediaTransaction } from "./prisma-media-transaction";
import { RoutedStorage } from "../../application/routed-storage";
import { SharpImageProcessor } from "./sharp-image-processor";

const actor = { userId: "int-private-user" };
const ID_PREFIX = "int-private-";
const pdf = new TextEncoder().encode("%PDF-1.4 signed agreement");
let counter = 0;

async function clean() {
  await prisma.auditLogEntry.deleteMany({ where: { module: "media", entityId: { startsWith: ID_PREFIX } } });
  await prisma.media.deleteMany({ where: { id: { startsWith: ID_PREFIX } } });
}

describe("private media folder against PostgreSQL and the disk [BO-06.5]", () => {
  let publicDirectory: string;
  let privateDirectory: string;
  const repository = new PrismaMediaRepository(prisma);

  function services() {
    const deps = {
      storage: new RoutedStorage(new LocalDiskStorage(publicDirectory), new LocalDiskStorage(privateDirectory)),
      images: new SharpImageProcessor(),
      repository,
      transaction: new PrismaMediaTransaction(new PrismaUnitOfWork(prisma), () => audit.log),
      clock: fixedClock(new Date("2026-12-16T10:00:00Z")),
      newId: () => `${ID_PREFIX}${++counter}-${Date.now()}`,
    };
    const usages = new InMemoryMediaUsageSource();
    return { upload: new UploadMedia(deps), library: new MediaLibrary(repository, [usages]), documents: new PrivateDocuments(deps, [usages]) };
  }

  beforeEach(async () => {
    publicDirectory = await mkdtemp(join(tmpdir(), "ltdd-public-"));
    privateDirectory = await mkdtemp(join(tmpdir(), "ltdd-private-"));
    await clean();
  });
  afterEach(async () => {
    await rm(publicDirectory, { recursive: true, force: true });
    await rm(privateDirectory, { recursive: true, force: true });
    await clean();
  });
  afterAll(() => prisma.$disconnect());

  it("keeps the PDF out of the public directory, out of the library, and downloadable by the administration", async () => {
    const { upload, library, documents } = services();
    const media = await upload.execute({ actor, fileName: "accord.pdf", bytes: pdf, folder: "consents" });

    expect(await readdir(publicDirectory)).toEqual([]);
    expect(await readdir(join(privateDirectory, media.id, "1"))).toEqual(["original.pdf"]);
    expect((await library.list({ page: 1, search: "accord" })).items).toEqual([]);
    expect((await library.list({ page: 1, folder: "consents" })).total).toBe(0);
    expect(await library.summaries([media.id])).toEqual([]);

    const file = await documents.download(actor, media.id);
    expect(new TextDecoder().decode(file.bytes)).toBe("%PDF-1.4 signed agreement");
    expect(await prisma.auditLogEntry.count({ where: { action: "media.privateDownloaded", entityId: media.id } })).toBe(1);
  });

  it("moves an existing public PDF into the private directory, once", async () => {
    const { upload, documents } = services();
    const media = await upload.execute({ actor, fileName: "ancien.pdf", bytes: pdf, folder: "other", alt: "Accord" });
    expect(await readdir(join(publicDirectory, media.id, "1"))).toEqual(["original.pdf"]);

    const use = { module: "ambassadors", field: "consentDocument" };
    expect(await documents.privatize([media.id], use)).toEqual([{ id: media.id, outcome: "moved" }]);
    expect(await documents.privatize([media.id], use)).toEqual([{ id: media.id, outcome: "alreadyPrivate" }]);

    expect(await readdir(publicDirectory)).toEqual([]);
    expect(await readdir(join(privateDirectory, media.id, "1"))).toEqual(["original.pdf"]);
    expect((await prisma.media.findUnique({ where: { id: media.id } }))?.folder).toBe("consents");
  });
});
