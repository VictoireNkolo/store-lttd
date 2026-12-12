import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { fixedClock } from "@/shared/kernel/clock";
import { InMemoryContactMessageRepository } from "../testing/in-memory-contact";
import { ContactRateLimited, ContactWhatsAppNotConfigured } from "./contact-errors";
import { SubmitContactMessage, type SubmitContactMessageInput } from "./submit-contact-message";

const input = (overrides: Partial<SubmitContactMessageInput> = {}): SubmitContactMessageInput => ({
  name: "Mireille K.",
  subject: "Question sur un produit",
  message: "Le hoodie Bandeau existe-t-il en XXXL ?",
  source: "contact",
  idempotencyKey: "key-1",
  honeypot: "",
  clientIp: "10.0.0.1",
  ...overrides,
});

describe("SubmitContactMessage", () => {
  let messages: InMemoryContactMessageRepository;
  let auditLog: InMemoryAuditLog;
  let number: string;
  let submit: SubmitContactMessage;
  const now = new Date("2026-12-12T10:00:00Z");

  beforeEach(() => {
    messages = new InMemoryContactMessageRepository();
    auditLog = new InMemoryAuditLog(() => now);
    number = "237679175746";
    submit = new SubmitContactMessage({ messages, auditLog, clock: fixedClock(now), whatsAppNumber: async () => number, rateLimit: { max: 3, windowMinutes: 10 } });
  });

  it("[FO-07.5] records the message before answering, with the reference used in the WhatsApp message", async () => {
    const result = await submit.execute(input());

    expect(messages.messages).toHaveLength(1);
    expect(result.reference).toBe("MSG-261212-0001");
    expect(messages.messages[0]?.reference).toBe(result.reference);
    expect(result.whatsAppMessage).toBe(
      [
        "Bonjour LTDD,",
        "",
        "Nom : Mireille K.",
        "Objet : Question sur un produit",
        "",
        "Le hoodie Bandeau existe-t-il en XXXL ?",
        "",
        "(Message envoyé depuis la page Contact du site)",
        "Réf. : MSG-261212-0001",
      ].join("\n"),
    );
    expect(result.whatsAppUrl).toBe(`https://wa.me/237679175746?text=${encodeURIComponent(result.whatsAppMessage)}`);
    expect(result.whatsAppWebUrl).toContain("https://web.whatsapp.com/send?phone=237679175746&text=");
    expect(result.created).toBe(true);
  });

  it("[FO-07.5] uses the WhatsApp number of the settings", async () => {
    number = "237600000000";
    const result = await submit.execute(input());
    expect(result.whatsAppUrl.startsWith("https://wa.me/237600000000?text=")).toBe(true);
  });

  it("[FO-07.5] confirming twice does not create a duplicate", async () => {
    const first = await submit.execute(input());
    const second = await submit.execute(input());

    expect(messages.messages).toHaveLength(1);
    expect(second.reference).toBe(first.reference);
    expect(second.created).toBe(false);
  });

  it("numbers the references of the same day one after the other", async () => {
    await submit.execute(input());
    const second = await submit.execute(input({ idempotencyKey: "key-2" }));
    expect(second.reference).toBe("MSG-261212-0002");
  });

  it("journals the submission without any user", async () => {
    await submit.execute(input());
    expect(auditLog.entries[0]).toMatchObject({ action: "contact.message.submitted", module: "messages", userId: null, ip: "10.0.0.1" });
  });

  it("[FO-07.5] refuses a name, subject or message outside the limits", async () => {
    await expect(submit.execute(input({ name: "A" }))).rejects.toThrow();
    await expect(submit.execute(input({ message: "Court" }))).rejects.toThrow();
    await expect(submit.execute(input({ message: "x".repeat(1001) }))).rejects.toThrow();
    await expect(submit.execute(input({ subject: " " }))).rejects.toThrow();
    expect(messages.messages).toHaveLength(0);
  });

  it("limits the messages per address in a window of time", async () => {
    for (const key of ["a", "b", "c"]) await submit.execute(input({ idempotencyKey: key }));
    await expect(submit.execute(input({ idempotencyKey: "d" }))).rejects.toBeInstanceOf(ContactRateLimited);
    await expect(submit.execute(input({ idempotencyKey: "e", clientIp: "10.0.0.2" }))).resolves.toBeDefined();
  });

  it("drops silently what a bot filled in the hidden field", async () => {
    const result = await submit.execute(input({ honeypot: "http://spam.example" }));
    expect(messages.messages).toHaveLength(0);
    expect(result.created).toBe(false);
  });

  it("refuses to record a message nobody could continue on WhatsApp", async () => {
    number = "";
    await expect(submit.execute(input())).rejects.toBeInstanceOf(ContactWhatsAppNotConfigured);
    expect(messages.messages).toHaveLength(0);
  });
});
