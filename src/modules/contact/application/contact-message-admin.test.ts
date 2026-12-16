import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { fixedClock } from "@/shared/kernel/clock";
import { InMemoryContactMessageRepository } from "../testing/in-memory-contact";
import { ContactMessageNotFound, InvalidContactTransition } from "./contact-errors";
import { ContactMessageAdmin } from "./contact-message-admin";

const actor = { userId: "user-1" };
const now = new Date("2026-12-12T10:00:00Z");

async function seed(messages: InMemoryContactMessageRepository, subject: string, index: number) {
  return messages.create({ reference: `MSG-261212-000${index}`, idempotencyKey: `k${index}`, name: `Visitor ${index}`, subject, message: "Un message assez long", source: "contact" });
}

describe("ContactMessageAdmin", () => {
  let messages: InMemoryContactMessageRepository;
  let auditLog: InMemoryAuditLog;
  let admin: ContactMessageAdmin;

  beforeEach(() => {
    messages = new InMemoryContactMessageRepository();
    auditLog = new InMemoryAuditLog();
    admin = new ContactMessageAdmin({ messages, auditLog, clock: fixedClock(now) });
  });

  it("[BO-09.6] filters the list by subject and by status", async () => {
    await seed(messages, "Devenir partenaire", 1);
    await seed(messages, "Question sur un produit", 2);
    const handled = await seed(messages, "Devenir partenaire", 3);
    await admin.markHandled(actor, handled.id);

    const partners = await admin.list({ subject: "Devenir partenaire", page: 1 });
    expect(partners.items.map((message) => message.reference).sort()).toEqual(["MSG-261212-0001", "MSG-261212-0003"]);
    const submitted = await admin.list({ status: "submitted", subject: "Devenir partenaire", page: 1 });
    expect(submitted.items.map((message) => message.reference)).toEqual(["MSG-261212-0001"]);
  });

  it("lists the subjects that exist, for the filter", async () => {
    await seed(messages, "Devenir ambassadeur", 1);
    expect(await admin.subjects()).toEqual(["Devenir ambassadeur"]);
  });

  it("[BO-09.6] marks a message as handled and journals it", async () => {
    const message = await seed(messages, "Devenir partenaire", 1);

    const updated = await admin.markHandled(actor, message.id);

    expect(updated.status).toBe("handled");
    expect(updated.handledAt).toEqual(now);
    expect(auditLog.entries[0]).toMatchObject({ action: "contact.message.handled", module: "messages", userId: "user-1", entityId: message.id });
  });

  it("archives a submitted or handled message, never twice", async () => {
    const message = await seed(messages, "Autre demande", 1);
    await admin.archive(actor, message.id);
    await expect(admin.archive(actor, message.id)).rejects.toBeInstanceOf(InvalidContactTransition);
    await expect(admin.markHandled(actor, message.id)).rejects.toBeInstanceOf(InvalidContactTransition);
  });

  it("counts what the team still has to process", async () => {
    const first = await seed(messages, "Autre demande", 1);
    await seed(messages, "Autre demande", 2);
    expect(await admin.toProcessCount()).toBe(2);
    await admin.markHandled(actor, first.id);
    expect(await admin.toProcessCount()).toBe(1);
  });

  it("deletes a message and journals it", async () => {
    const message = await seed(messages, "Autre demande", 1);
    await admin.remove(actor, message.id);
    expect(messages.messages).toHaveLength(0);
    expect(auditLog.actions()).toEqual(["contact.message.deleted"]);
  });

  it("reports an unknown message", async () => {
    await expect(admin.markHandled(actor, "missing")).rejects.toBeInstanceOf(ContactMessageNotFound);
    await expect(admin.remove(actor, "missing")).rejects.toBeInstanceOf(ContactMessageNotFound);
  });

  describe("bulk actions [BO-03.2]", () => {
    it("marks several messages as handled and journals each one", async () => {
      const first = await seed(messages, "Autre demande", 1);
      const second = await seed(messages, "Autre demande", 2);

      const result = await admin.bulk(actor, "handled", [first.id, second.id]);

      expect(result).toEqual({ done: [first.id, second.id], failed: [] });
      expect(auditLog.actions()).toEqual(["contact.message.handled", "contact.message.handled"]);
    });

    it("applies the rules of a single action to each message and reports the refused ones", async () => {
      const open = await seed(messages, "Autre demande", 1);
      const archived = await seed(messages, "Autre demande", 2);
      await admin.archive(actor, archived.id);

      const result = await admin.bulk(actor, "handled", [open.id, archived.id, "missing"]);

      expect(result.done).toEqual([open.id]);
      expect(result.failed.map((failure) => [failure.name, failure.code])).toEqual([
        ["MSG-261212-0002", "CONTACT_INVALID_TRANSITION"],
        ["missing", "NOT_FOUND"],
      ]);
    });

    it("archives several messages", async () => {
      const first = await seed(messages, "Autre demande", 1);
      const second = await seed(messages, "Autre demande", 2);
      await admin.markHandled(actor, second.id);

      const result = await admin.bulk(actor, "archive", [first.id, second.id]);

      expect(result.done).toHaveLength(2);
      expect(messages.messages.map((message) => message.status)).toEqual(["archived", "archived"]);
    });
  });

  it("[BO-03.2] sorts the list by a column", async () => {
    await seed(messages, "Zèbre", 1);
    await seed(messages, "Abri", 2);

    const page = await admin.list({ page: 1, sort: { field: "subject", direction: "asc" } });

    expect(page.items.map((message) => message.subject)).toEqual(["Abri", "Zèbre"]);
  });
});
