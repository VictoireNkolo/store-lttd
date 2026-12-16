import { execSync } from "node:child_process";
import { hash } from "@node-rs/argon2";
import { PrismaClient } from "@prisma/client";
import { ROLE_NAMES } from "../../prisma/seed/identity";
import { DEFAULT_ROLE_PERMISSIONS, ROLE_CODES } from "../../src/modules/identity/application/permissions";
import { E2E_PASSWORD, E2E_PROJECTS, e2eEmail, type E2eAccount } from "./support/accounts";
import { removeCatalogFixtures } from "./support/catalog-fixtures";
import { E2E_TRASH_PREFIX } from "./support/trash-fixtures";

const ACCOUNTS: { account: E2eAccount; role: string; mustChangePassword: boolean }[] = [
  { account: "admin", role: "SUPER_ADMIN", mustChangePassword: false },
  { account: "orders", role: "ORDER_MANAGER", mustChangePassword: false },
  { account: "locked", role: "SHOP_ADMIN", mustChangePassword: false },
  { account: "first", role: "SUPER_ADMIN", mustChangePassword: true },
  { account: "reset", role: "EDITOR", mustChangePassword: false },
  { account: "editor", role: "EDITOR", mustChangePassword: false },
  { account: "shop", role: "SHOP_ADMIN", mustChangePassword: false },
];

// E2E runs against DATABASE_URL_TEST (never the development database): migrations, roles, test accounts.
export default async function globalSetup(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL_TEST;
  if (!databaseUrl) throw new Error("DATABASE_URL_TEST is not set (see .env.example).");

  const env = { ...process.env, DATABASE_URL: databaseUrl };
  execSync("prisma migrate deploy", { stdio: "inherit", env });

  const prisma = new PrismaClient({ datasourceUrl: databaseUrl });
  try {
    // Settings changed by a previous run (maintenance, WhatsApp number…) are removed before the seed writes them again.
    await prisma.setting.deleteMany();
    // Redirections created by previous runs (slug changes, manual ones) would shadow addresses of the seed.
    await prisma.redirect.deleteMany();
    // Popular searches added by a previous run: the seed puts back its own terms.
    await prisma.popularSearch.deleteMany();
    // Accounts, share settings and publications edited by a previous run.
    await prisma.socialAccount.deleteMany();
    await prisma.shareSettings.deleteMany();
    await prisma.socialPost.deleteMany();
    execSync("prisma db seed", { stdio: "inherit", env });
    // Failed logins of previous runs would trigger the per-IP limit (all E2E requests share one IP).
    await prisma.auditLogEntry.deleteMany();
    // Users and roles created by previous runs (invitations, custom roles) would only make the screens grow.
    await prisma.user.deleteMany({ where: { email: { endsWith: "@ltdd.test" } } });
    await prisma.role.deleteMany({ where: { code: { notIn: [...ROLE_CODES] } } });
    // Integration tests recreate the roles with technical names: restore the seeded names and rights.
    for (const code of ROLE_CODES) {
      await prisma.role.update({ where: { code }, data: { name: ROLE_NAMES[code], permissions: DEFAULT_ROLE_PERMISSIONS[code] } });
    }
    // Commerce (lots 6, 9, 10): campaigns and zones created by previous runs would pile up in the lists.
    await prisma.campaign.deleteMany({ where: { slug: { startsWith: "flash-e2e" } } });
    await prisma.deliveryZone.deleteMany({ where: { name: { startsWith: "Zone E2E" } } });
    // Trash specs: items of every module deleted by a previous run (campaigns are covered by the prefix above).
    await prisma.page.deleteMany({ where: { slug: { startsWith: E2E_TRASH_PREFIX } } });
    await prisma.partner.deleteMany({ where: { slug: { startsWith: E2E_TRASH_PREFIX } } });
    await prisma.ambassador.deleteMany({ where: { slug: { startsWith: E2E_TRASH_PREFIX } } });
    await prisma.award.deleteMany({ where: { slug: { startsWith: E2E_TRASH_PREFIX } } });
    // Catalog editor (lots 3, 6): categories and size charts created by previous runs.
    await removeCatalogFixtures(prisma);
    const passwordHash = await hash(E2E_PASSWORD, { algorithm: 2 });
    for (const project of E2E_PROJECTS) {
      for (const { account, role, mustChangePassword } of ACCOUNTS) {
        const email = e2eEmail(account, project);
        const roleRow = await prisma.role.findUniqueOrThrow({ where: { code: role } });
        await prisma.user.deleteMany({ where: { email } });
        await prisma.user.create({
          data: { name: `E2E ${account}`, email, passwordHash, roleId: roleRow.id, mustChangePassword },
        });
      }
    }
  } finally {
    await prisma.$disconnect();
  }
}
