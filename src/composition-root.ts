import { PrismaAuditLog } from "@/modules/audit/adapters/out/prisma-audit-log";
import { Argon2PasswordHasher } from "@/modules/identity/adapters/out/argon2-password-hasher";
import { PrismaRoleRepository } from "@/modules/identity/adapters/out/prisma-role-repository";
import { PrismaUserRepository } from "@/modules/identity/adapters/out/prisma-user-repository";
import { CreateSuperAdmin } from "@/modules/identity/application/create-super-admin";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaUnitOfWork } from "@/shared/persistence/prisma-unit-of-work";

// The only place that instantiates adapters and wires them into use cases.
// Pages, Server Actions, Route Handlers, scheduled tasks and CLIs get their use cases from here.

const unitOfWork = new PrismaUnitOfWork(prisma);
const passwordHasher = new Argon2PasswordHasher();

export const identity = {
  createSuperAdmin: {
    execute: (input: { name: string; email: string; password: string }) =>
      unitOfWork.run((transaction) =>
        new CreateSuperAdmin({
          users: new PrismaUserRepository(transaction),
          roles: new PrismaRoleRepository(transaction),
          hasher: passwordHasher,
          auditLog: new PrismaAuditLog(transaction),
        }).execute(input),
      ),
  },
};

export async function disconnect(): Promise<void> {
  await prisma.$disconnect();
}
