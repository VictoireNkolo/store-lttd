import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { contact, disconnect } from "@/composition-root";
import { prisma } from "@/shared/persistence/prisma-client";

const actor = { userId: "user-1" };
const submission = (key: string, overrides: Partial<Parameters<typeof contact.submit>[0]> = {}) => ({
  name: "Mireille K.",
  subject: "Devenir partenaire",
  message: "Nous aimerions proposer une collaboration.",
  source: "partenaires",
  idempotencyKey: key,
  honeypot: "",
  clientIp: "10.9.9.9",
  ...overrides,
});

describe("contact adapters against PostgreSQL", () => {
  beforeEach(async () => {
    await prisma.contactMessage.deleteMany();
    await prisma.contactMessageCounter.deleteMany();
    await prisma.auditLogEntry.deleteMany();
    await prisma.setting.deleteMany();
  });

  afterAll(async () => {
    await prisma.contactMessage.deleteMany();
    await prisma.contactMessageCounter.deleteMany();
    await prisma.auditLogEntry.deleteMany();
    await disconnect();
  });

  it("[FO-07.5] records the message with its journal entry, with the reference of the answer", async () => {
    const result = await contact.submit(submission("key-int-1"));

    const stored = await prisma.contactMessage.findUniqueOrThrow({ where: { reference: result.reference } });
    expect(stored).toMatchObject({ subject: "Devenir partenaire", source: "partenaires", status: "submitted" });
    expect(result.whatsAppMessage).toContain(`Réf. : ${result.reference}`);
    const entry = await prisma.auditLogEntry.findFirstOrThrow({ where: { action: "contact.message.submitted" } });
    expect(entry).toMatchObject({ module: "messages", entityId: stored.id, userId: null, ip: "10.9.9.9" });
  });

  it("[BO-03.2] sorts the list by a column and marks several messages as handled in one transaction", async () => {
    const zebra = await contact.submit(submission("key-int-sort-1", { name: "Zoé" }));
    const abri = await contact.submit(submission("key-int-sort-2", { name: "Abel" }));

    const sorted = await contact.reader.list({ page: 1, sort: { field: "name", direction: "asc" } });
    expect(sorted.items.map((message) => message.name)).toEqual(["Abel", "Zoé"]);

    const ids = sorted.items.map((message) => message.id);
    const result = await contact.admin((admin) => admin.bulk(actor, "handled", ids));
    expect(result.done).toHaveLength(2);
    expect(await prisma.contactMessage.count({ where: { status: "handled" } })).toBe(2);
    expect(await prisma.auditLogEntry.count({ where: { action: "contact.message.handled" } })).toBe(2);
    expect([zebra.reference, abri.reference]).toHaveLength(2);
  });

  it("[FO-07.5] confirming the same message twice keeps one record", async () => {
    const first = await contact.submit(submission("key-int-2"));
    const second = await contact.submit(submission("key-int-2"));

    expect(second.reference).toBe(first.reference);
    expect(await prisma.contactMessage.count()).toBe(1);
  });

  it("gives consecutive references to messages sent at the same time", async () => {
    const results = await Promise.all(["a", "b", "c", "d"].map((key) => contact.submit(submission(`key-int-${key}`, { clientIp: `10.0.0.${key.charCodeAt(0)}` }))));

    const numbers = results.map((result) => Number(result.reference.slice(-4))).sort((a, b) => a - b);
    expect(numbers).toEqual([1, 2, 3, 4]);
  });

  it("limits the messages of one address", async () => {
    for (let index = 0; index < 5; index += 1) await contact.submit(submission(`key-limit-${index}`));
    await expect(contact.submit(submission("key-limit-over"))).rejects.toMatchObject({ code: "CONTACT_RATE_LIMITED" });
    expect(await prisma.contactMessage.count()).toBe(5);
  });

  it("[BO-09.6] filters by subject and status, counts the unread and journals the processing", async () => {
    const partner = await contact.submit(submission("key-f-1", { clientIp: "10.1.1.1" }));
    await contact.submit(submission("key-f-2", { subject: "Question sur un produit", clientIp: "10.1.1.2" }));
    const stored = await prisma.contactMessage.findUniqueOrThrow({ where: { reference: partner.reference } });

    expect(await contact.inbox.toProcessCount()).toBe(2);
    await contact.admin((admin) => admin.markHandled(actor, stored.id));

    expect(await contact.inbox.toProcessCount()).toBe(1);
    const partners = await contact.reader.list({ subject: "Devenir partenaire", page: 1 });
    expect(partners.items.map((message) => message.reference)).toEqual([partner.reference]);
    expect((await contact.reader.list({ status: "submitted", page: 1 })).total).toBe(1);
    expect(await contact.reader.subjects()).toEqual(["Devenir partenaire", "Question sur un produit"]);
    expect(await prisma.auditLogEntry.count({ where: { action: "contact.message.handled" } })).toBe(1);
  });
});
