import { PrismaAuditLog } from "@/modules/audit/adapters/out/prisma-audit-log";
import { PrismaCatalogAdminQueries, PrismaTaxonomyQueries } from "@/modules/catalog/adapters/out/prisma-catalog-admin-queries";
import { PrismaTaxonomyRepository } from "@/modules/catalog/adapters/out/prisma-taxonomy-repository";
import { TaxonomyAdmin } from "@/modules/catalog/application/taxonomy-admin";
import { PrismaCatalogLookup, PrismaProductRepository } from "@/modules/catalog/adapters/out/prisma-product-repository";
import { ChangeProductStatus, GenerateProductVariants, SaveProduct, UpdateVariantStock } from "@/modules/catalog/application/product-admin";
import { Argon2PasswordHasher } from "@/modules/identity/adapters/out/argon2-password-hasher";
import { CryptoSecretTokens } from "@/modules/identity/adapters/out/crypto-secret-tokens";
import { EmailPasswordResetNotifier } from "@/modules/identity/adapters/out/email-password-reset-notifier";
import { PrismaOneTimeTokenRepository } from "@/modules/identity/adapters/out/prisma-one-time-token-repository";
import { PrismaRoleRepository } from "@/modules/identity/adapters/out/prisma-role-repository";
import { PrismaSessionRepository } from "@/modules/identity/adapters/out/prisma-session-repository";
import { PrismaUserRepository } from "@/modules/identity/adapters/out/prisma-user-repository";
import { DEFAULT_AUTH_POLICY, type AuthPolicy } from "@/modules/identity/application/auth-policy";
import { ChangeOwnPassword } from "@/modules/identity/application/change-own-password";
import { CreateSuperAdmin } from "@/modules/identity/application/create-super-admin";
import { LogIn } from "@/modules/identity/application/log-in";
import { LogOut } from "@/modules/identity/application/log-out";
import { RequestPasswordReset, ResetPassword } from "@/modules/identity/application/password-reset";
import { ResolveSession } from "@/modules/identity/application/resolve-session";
import { systemClock } from "@/shared/kernel/clock";
import { SmtpMailer } from "@/shared/mail/smtp-mailer";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaUnitOfWork } from "@/shared/persistence/prisma-unit-of-work";

// The only place that instantiates adapters and wires them into use cases.
// Pages, Server Actions, Route Handlers, scheduled tasks and CLIs get their use cases from here.

const appUrl = process.env.APP_URL ?? "http://localhost:3000";
const unitOfWork = new PrismaUnitOfWork(prisma);
const clock = systemClock;
const passwordHasher = new Argon2PasswordHasher();
const secretTokens = new CryptoSecretTokens();
const mailer = new SmtpMailer({
  host: process.env.SMTP_HOST ?? "localhost",
  port: Number(process.env.SMTP_PORT ?? 1025),
  user: process.env.SMTP_USER || undefined,
  password: process.env.SMTP_PASSWORD || undefined,
  from: process.env.SMTP_FROM ?? "LTDD <no-reply@ltdd.local>",
});

const authPolicy: AuthPolicy = {
  ...DEFAULT_AUTH_POLICY,
  idleTimeoutMinutes: Number(process.env.SESSION_IDLE_MINUTES ?? DEFAULT_AUTH_POLICY.idleTimeoutMinutes),
};

const users = new PrismaUserRepository(prisma);
const sessions = new PrismaSessionRepository(prisma);
const oneTimeTokens = new PrismaOneTimeTokenRepository(prisma);
const auditLog = new PrismaAuditLog(prisma);

export const identity = {
  authPolicy,
  // Not wrapped in a transaction: failed attempts and lockouts must persist although the use case throws.
  logIn: new LogIn({ users, sessions, hasher: passwordHasher, tokens: secretTokens, auditLog, clock, policy: authPolicy }),
  resolveSession: new ResolveSession({ users, sessions, tokens: secretTokens, clock, policy: authPolicy }),
  logOut: new LogOut({ sessions, tokens: secretTokens, auditLog }),
  // The e-mail is sent after the token is stored; a failed send leaves an unused token that expires in 1 h.
  requestPasswordReset: new RequestPasswordReset({
    users,
    oneTimeTokens,
    tokens: secretTokens,
    notifier: new EmailPasswordResetNotifier(mailer),
    auditLog,
    clock,
    policy: authPolicy,
    resetUrl: (token) => `${appUrl}/admin/reinitialiser?token=${encodeURIComponent(token)}`,
  }),
  resetPassword: transactional((client) =>
    new ResetPassword({
      users: new PrismaUserRepository(client),
      sessions: new PrismaSessionRepository(client),
      oneTimeTokens: new PrismaOneTimeTokenRepository(client),
      tokens: secretTokens,
      hasher: passwordHasher,
      auditLog: new PrismaAuditLog(client),
      clock,
    }),
  ),
  changeOwnPassword: transactional((client) =>
    new ChangeOwnPassword({
      users: new PrismaUserRepository(client),
      sessions: new PrismaSessionRepository(client),
      tokens: secretTokens,
      hasher: passwordHasher,
      auditLog: new PrismaAuditLog(client),
    }),
  ),
  createSuperAdmin: transactional((client) =>
    new CreateSuperAdmin({
      users: new PrismaUserRepository(client),
      roles: new PrismaRoleRepository(client),
      hasher: passwordHasher,
      auditLog: new PrismaAuditLog(client),
    }),
  ),
};


// Commerce setting `lowStockThreshold` (docs/back-office/10 §1); configurable once the settings module exists (lot 5).
const LOW_STOCK_THRESHOLD = Number(process.env.LOW_STOCK_THRESHOLD ?? 2);

function catalogDependencies(client: TransactionClient) {
  return {
    products: new PrismaProductRepository(client),
    lookup: new PrismaCatalogLookup(client),
    auditLog: new PrismaAuditLog(client),
  };
}

export const catalog = {
  lowStockThreshold: LOW_STOCK_THRESHOLD,
  queries: new PrismaCatalogAdminQueries(prisma, LOW_STOCK_THRESHOLD),
  saveProduct: transactional((client) => new SaveProduct(catalogDependencies(client))),
  changeProductStatus: transactional((client) => new ChangeProductStatus(catalogDependencies(client))),
  updateVariantStock: transactional((client) => new UpdateVariantStock(catalogDependencies(client))),
  generateProductVariants: transactional((client) => new GenerateProductVariants(catalogDependencies(client))),
  taxonomyQueries: new PrismaTaxonomyQueries(prisma),
  // Every taxonomy write runs in one transaction with its journal entry.
  taxonomy: <T>(work: (admin: TaxonomyAdmin) => Promise<T>): Promise<T> =>
    unitOfWork.run((client) => work(new TaxonomyAdmin({ taxonomy: new PrismaTaxonomyRepository(client), auditLog: new PrismaAuditLog(client) }))),
};

export const audit = {
  log: auditLog,
};

type UseCase<I, O> = { execute(input: I): Promise<O> };
type TransactionClient = Parameters<Parameters<PrismaUnitOfWork["run"]>[0]>[0];

function transactional<I, O>(build: (client: TransactionClient) => UseCase<I, O>): UseCase<I, O> {
  return { execute: (input) => unitOfWork.run((client) => build(client).execute(input)) };
}

export async function disconnect(): Promise<void> {
  await prisma.$disconnect();
}
