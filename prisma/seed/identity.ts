import type { PrismaClient } from "@prisma/client";
import { DEFAULT_ROLE_PERMISSIONS, ROLE_CODES, type SystemRoleCode } from "../../src/modules/identity/application/permissions";

// Role names are French content, editable by the Super administrator.
const ROLE_NAMES: Record<SystemRoleCode, string> = {
  SUPER_ADMIN: "Super administrateur",
  SHOP_ADMIN: "Administrateur boutique",
  EDITOR: "Éditeur de contenu",
  ORDER_MANAGER: "Gestionnaire des commandes",
};

export async function seedIdentity(prisma: PrismaClient): Promise<void> {
  for (const code of ROLE_CODES) {
    await prisma.role.upsert({
      where: { code },
      create: { code, name: ROLE_NAMES[code], permissions: DEFAULT_ROLE_PERMISSIONS[code] },
      update: {},
    });
  }
  console.log(`identity: ${ROLE_CODES.length} roles seeded.`);
}
