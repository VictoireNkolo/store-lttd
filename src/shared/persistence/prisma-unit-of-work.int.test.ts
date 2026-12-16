import { afterAll, describe, expect, it } from "vitest";
import { disconnect } from "@/composition-root";
import { BULK_TRANSACTION_TIMEOUT_MS } from "@/shared/kernel/unit-of-work";
import { prisma } from "./prisma-client";
import { PrismaUnitOfWork } from "./prisma-unit-of-work";

const SLOW_SECONDS = 6;

describe("PrismaUnitOfWork transaction time [BO-03.2]", () => {
  afterAll(disconnect);

  it("stops a slow transaction at the default time, and lets a bulk action take the time it needs", async () => {
    const unitOfWork = new PrismaUnitOfWork(prisma);
    const slow = (client: { $queryRawUnsafe: (sql: string) => Promise<unknown> }) => client.$queryRawUnsafe(`select pg_sleep(${SLOW_SECONDS})::text`);

    await expect(unitOfWork.run(slow)).rejects.toThrow();
    await expect(unitOfWork.run(slow, { timeoutMs: BULK_TRANSACTION_TIMEOUT_MS })).resolves.toBeDefined();
  }, 30_000);
});
