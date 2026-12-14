import { PrismaClient } from "@prisma/client";
import { seedCatalog } from "./catalog";
import { seedIdentity } from "./identity";
import { seedSettings } from "./settings";
import { seedMedia } from "./media";
import { seedCommerce } from "./commerce";
import { seedContactMessages } from "./contact-messages";
import { seedPages } from "./pages";
import { seedAmbassadors } from "./ambassadors";
import { seedPartners } from "./partners";
import { seedRewards } from "./rewards";
import { seedStorefront } from "./storefront";
import { seedSocial } from "./social";

// One seeder per module. The first Super administrator is never seeded: use `pnpm admin:create`.
const prisma = new PrismaClient();

async function main(): Promise<void> {
  await seedIdentity(prisma);
  await seedCatalog(prisma);
  await seedSettings(prisma);
  await seedMedia(prisma);
  // Commerce (lots 6, 9): campaigns and delivery, after the catalog whose products they target.
  await seedCommerce(prisma);
  // Content pages (lot 12): linked to the images of the media seeder by their stable identifiers.
  await seedPages(prisma);
  await seedPartners(prisma);
  await seedAmbassadors(prisma);
  await seedRewards(prisma);
  await seedContactMessages(prisma);
  await seedStorefront(prisma);
  await seedSocial(prisma);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
