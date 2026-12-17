import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaNotificationRepository } from "./prisma-notification-repository";
import { SavepointAdminNotifier } from "./savepoint-admin-notifier";

const request = { kind: "stock.soldOut", permission: "stock" as const, subjectKey: "int-savepoint", data: {}, href: "/admin" };

describe("SavepointAdminNotifier against PostgreSQL", () => {
  beforeEach(() => prisma.adminNotification.deleteMany({ where: { subjectKey: "int-savepoint" } }));
  afterAll(async () => {
    await prisma.adminNotification.deleteMany({ where: { subjectKey: "int-savepoint" } });
    await prisma.$disconnect();
  });

  it("[BO-09.9] a failing notification (even a database error) never aborts the producer's transaction", async () => {
    await prisma.$transaction(async (tx) => {
      await new SavepointAdminNotifier(tx, { notify: async () => void (await tx.$executeRaw`SELECT * FROM "NoSuchTable"`) }).notify(request);
      // The transaction is still usable, and what the producer writes after is committed.
      await new PrismaNotificationRepository(tx).addUnlessUnread([{ ...request, userId: "u-after" }]);
    });

    expect((await prisma.adminNotification.findMany({ where: { subjectKey: "int-savepoint" } })).map((row) => row.userId)).toEqual(["u-after"]);
  });

  it("keeps the notification when it succeeds", async () => {
    await prisma.$transaction(async (tx) => {
      const repository = new PrismaNotificationRepository(tx);
      await new SavepointAdminNotifier(tx, { notify: (notification) => repository.addUnlessUnread([{ ...notification, userId: "u1" }]) }).notify(request);
    });

    expect(await prisma.adminNotification.count({ where: { subjectKey: "int-savepoint" } })).toBe(1);
  });
});
