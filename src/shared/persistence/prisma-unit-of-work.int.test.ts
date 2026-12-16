import { afterAll, beforeEach, describe, expect, it } from "vitest";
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

describe("PrismaUnitOfWork retries a transaction that PostgreSQL aborts on a deadlock", () => {
  const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const media = (id: string) => ({ id, originalName: `${id}.png`, mime: "image/png", sizeKb: 1 });
  beforeEach(async () => {
    await prisma.media.deleteMany({ where: { id: { in: ["lock-a", "lock-b"] } } });
    await prisma.media.createMany({ data: [media("lock-a"), media("lock-b")] });
  });
  afterAll(() => prisma.media.deleteMany({ where: { id: { in: ["lock-a", "lock-b"] } } }));

  // Two saves that each lock two media in separate calls, in opposite orders (brand A: logo X then banner Y; brand B:
  // logo Y then banner X): PostgreSQL kills one of them with 40P01; it is run again and both end up committed.
  it("[m-1] runs the victim again, and both transactions commit", async () => {
    const unitOfWork = new PrismaUnitOfWork(prisma);
    const attempts = { first: 0, second: 0 };
    const lockBoth = (name: keyof typeof attempts, first: string, second: string) =>
      unitOfWork.run(
        async (client) => {
          attempts[name] += 1;
          await client.$queryRaw`SELECT "id" FROM "Media" WHERE "id" = ${first} FOR UPDATE`;
          await pause(300);
          await client.$queryRaw`SELECT "id" FROM "Media" WHERE "id" = ${second} FOR UPDATE`;
          await client.media.update({ where: { id: first }, data: { alt: name } });
          return name;
        },
        { timeoutMs: 15_000 },
      );

    const results = await Promise.all([lockBoth("first", "lock-a", "lock-b"), lockBoth("second", "lock-b", "lock-a")]);

    expect(results).toEqual(["first", "second"]);
    expect(attempts.first + attempts.second).toBe(3);
  }, 30_000);

  it("does not run again a transaction that fails for another reason", async () => {
    const unitOfWork = new PrismaUnitOfWork(prisma);
    let attempts = 0;
    await expect(
      unitOfWork.run(async () => {
        attempts += 1;
        throw new Error("business rule");
      }),
    ).rejects.toThrow("business rule");
    expect(attempts).toBe(1);
  });
});
