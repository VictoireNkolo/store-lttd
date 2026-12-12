import { createHash } from "node:crypto";
import { hash } from "@node-rs/argon2";
import { PrismaClient } from "@prisma/client";
import { E2E_PASSWORD } from "./accounts";

// Direct access to the E2E database, for the preconditions a screen cannot create (an account with a
// known password, an activation link that would otherwise travel by e-mail). Never the development database.
async function withDatabase<T>(work: (prisma: PrismaClient) => Promise<T>): Promise<T> {
  const url = process.env.DATABASE_URL_TEST;
  if (!url) throw new Error("DATABASE_URL_TEST is not set (see .env.example).");
  const prisma = new PrismaClient({ datasourceUrl: url });
  try {
    return await work(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

export function uniqueSuffix(projectName: string): string {
  return `${projectName.replace(/\W/g, "")}${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
}

// An active team member that can log in with E2E_PASSWORD, with an existing role (code) or a custom one.
export async function createTeamAccount(options: { email: string; name?: string; roleCode: string }): Promise<void> {
  await withDatabase(async (prisma) => {
    const role = await prisma.role.findUniqueOrThrow({ where: { code: options.roleCode } });
    await prisma.user.create({
      data: {
        name: options.name ?? "E2E member",
        email: options.email,
        passwordHash: await hash(E2E_PASSWORD, { algorithm: 2 }),
        roleId: role.id,
      },
    });
  });
}

// A pending invitation: the user exists with an unusable password and an unused 72 h activation token.
export async function createPendingActivation(email: string): Promise<{ token: string }> {
  const token = `e2e-activation-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6)}`;
  await withDatabase(async (prisma) => {
    const role = await prisma.role.findUniqueOrThrow({ where: { code: "EDITOR" } });
    const user = await prisma.user.create({
      data: { name: "E2E invited", email, passwordHash: await hash(`unusable-${token}`, { algorithm: 2 }), roleId: role.id, mustChangePassword: true },
    });
    await prisma.oneTimeToken.create({
      data: {
        userId: user.id,
        purpose: "activation",
        tokenHash: createHash("sha256").update(token).digest("hex"),
        expiresAt: new Date(Date.now() + 72 * 3_600_000),
      },
    });
  });
  return { token };
}

export async function readSetting(key: string): Promise<unknown> {
  return withDatabase(async (prisma) => (await prisma.setting.findUnique({ where: { key } }))?.value ?? null);
}
