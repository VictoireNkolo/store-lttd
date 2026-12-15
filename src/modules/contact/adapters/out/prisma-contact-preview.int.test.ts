import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaContactMessageRepository } from "./prisma-contact-message-repository";

describe("contact inbox preview against PostgreSQL [BO-04.1]", () => {
  const inbox = new PrismaContactMessageRepository(prisma);
  beforeEach(() => prisma.contactMessage.deleteMany());
  afterAll(async () => {
    await prisma.contactMessage.deleteMany();
    await prisma.$disconnect();
  });

  async function message(reference: string, createdAt: string, overrides: { status?: "submitted" | "handled"; text?: string } = {}) {
    await prisma.contactMessage.create({
      data: { reference, idempotencyKey: reference, name: `Client ${reference}`, subject: "Partenariat", message: overrides.text ?? "Bonjour", status: overrides.status ?? "submitted", createdAt: new Date(createdAt) },
    });
  }

  it("lists the messages not processed yet, the most recent first, with a short excerpt", async () => {
    await message("MSG-1", "2026-12-10T10:00:00Z");
    await message("MSG-2", "2026-12-12T10:00:00Z", { text: "x".repeat(300) });
    await message("MSG-3", "2026-12-13T10:00:00Z", { status: "handled" });

    const preview = await inbox.recentToProcess(5);

    expect(preview.map((item) => item.name)).toEqual(["Client MSG-2", "Client MSG-1"]);
    expect(preview[0]?.excerpt.length).toBeLessThanOrEqual(91);
    expect(preview[0]?.excerpt.endsWith("…")).toBe(true);
  });

  it("keeps only the requested number", async () => {
    await message("MSG-1", "2026-12-10T10:00:00Z");
    await message("MSG-2", "2026-12-11T10:00:00Z");

    expect(await inbox.recentToProcess(1)).toHaveLength(1);
  });
});
