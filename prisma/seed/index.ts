import { PrismaClient } from "@prisma/client";
import { seedCatalog } from "./catalog";
import { seedIdentity } from "./identity";
import { seedSettings } from "./settings";
import { seedMedia } from "./media";
import { seedStorefront } from "./storefront";

// One seeder per module. The first Super administrator is never seeded: use `pnpm admin:create`.
const prisma = new PrismaClient();

async function main(): Promise<void> {
  await seedIdentity(prisma);
  await seedCatalog(prisma);
  await seedSettings(prisma);
  await seedMedia(prisma);
  await seedStorefront(prisma);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
