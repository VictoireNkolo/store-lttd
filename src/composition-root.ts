import { randomUUID } from "node:crypto";
import { PrismaAuditLog } from "@/modules/audit/adapters/out/prisma-audit-log";
import { PrismaAuditQueries } from "@/modules/audit/adapters/out/prisma-audit-queries";
import { ExportAuditLog, SearchAuditLog } from "@/modules/audit/application/search-audit-log";
import { PrismaCatalogAdminQueries, PrismaTaxonomyQueries } from "@/modules/catalog/adapters/out/prisma-catalog-admin-queries";
import { PrismaTaxonomyRepository } from "@/modules/catalog/adapters/out/prisma-taxonomy-repository";
import { TaxonomyAdmin } from "@/modules/catalog/application/taxonomy-admin";
import { PrismaCatalogLookup, PrismaProductRepository } from "@/modules/catalog/adapters/out/prisma-product-repository";
import { ChangeProductStatus, GenerateProductVariants, SaveProduct, SetProductColorMedia, UpdateVariantStock } from "@/modules/catalog/application/product-admin";
import { PrismaCatalogMediaUsage } from "@/modules/catalog/adapters/out/prisma-media-usage";
import { Argon2PasswordHasher } from "@/modules/identity/adapters/out/argon2-password-hasher";
import { CryptoSecretTokens } from "@/modules/identity/adapters/out/crypto-secret-tokens";
import { EmailActivationNotifier } from "@/modules/identity/adapters/out/email-activation-notifier";
import { EmailPasswordResetNotifier } from "@/modules/identity/adapters/out/email-password-reset-notifier";
import { PrismaAuditActorDirectory } from "@/modules/identity/adapters/out/prisma-audit-actor-directory";
import { PrismaOneTimeTokenRepository } from "@/modules/identity/adapters/out/prisma-one-time-token-repository";
import { PrismaRoleRepository } from "@/modules/identity/adapters/out/prisma-role-repository";
import { PrismaSessionRepository } from "@/modules/identity/adapters/out/prisma-session-repository";
import { PrismaUserAdminQueries } from "@/modules/identity/adapters/out/prisma-user-admin-queries";
import { PrismaUserRepository } from "@/modules/identity/adapters/out/prisma-user-repository";
import { ActivateAccount } from "@/modules/identity/application/activate-account";
import { DEFAULT_AUTH_POLICY, type AuthPolicy } from "@/modules/identity/application/auth-policy";
import { ChangeOwnPassword } from "@/modules/identity/application/change-own-password";
import { CreateSuperAdmin } from "@/modules/identity/application/create-super-admin";
import { LogIn } from "@/modules/identity/application/log-in";
import { LogOut } from "@/modules/identity/application/log-out";
import { RequestPasswordReset, ResetPassword } from "@/modules/identity/application/password-reset";
import { ResolveSession } from "@/modules/identity/application/resolve-session";
import { CreateRole, SaveRolePermissions } from "@/modules/identity/application/role-admin";
import { CreateUser, DeactivateUser, InviteUser, ReactivateUser, SendResetLink, UpdateUser } from "@/modules/identity/application/user-admin";
import { LazySecretCipher } from "@/modules/settings/adapters/out/aes-gcm-secret-cipher";
import { PrismaSettingsRepository } from "@/modules/settings/adapters/out/prisma-settings-repository";
import { TtlCachedSettingsReader } from "@/modules/settings/adapters/out/ttl-cached-settings-reader";
import { IntegrationsAdmin, StoredIntegrationCredentials, type SaveIntegrationInput } from "@/modules/settings/application/integrations-admin";
import { SettingsAdmin, type SettingsActor } from "@/modules/settings/application/settings-admin";
import type { InitialSettings, SettingsGroup, SettingsValues } from "@/modules/settings/application/settings-groups";
import { StoredSettingsReader } from "@/modules/settings/application/stored-settings-reader";
import { getMessages } from "@/shared/i18n/messages";
import { LocalDiskStorage } from "@/modules/media/adapters/out/local-disk-storage";
import { PrismaMediaRepository } from "@/modules/media/adapters/out/prisma-media-repository";
import { PrismaMediaTransaction } from "@/modules/media/adapters/out/prisma-media-transaction";
import { SharpImageProcessor } from "@/modules/media/adapters/out/sharp-image-processor";
import { DeleteMedia, ReplaceMediaFile, UpdateMediaDetails, UploadMedia } from "@/modules/media/application/media-admin";
import { MediaLibrary } from "@/modules/media/application/media-library";
import type { MediaUsageSource } from "@/modules/media/ports/media-usage-source";
import type { Storage } from "@/modules/media/ports/storage";
import { ReferencePriceDisplayPricing } from "@/modules/campaigns/adapters/out/reference-price-display-pricing";
import type { DisplayPricing } from "@/modules/campaigns/ports/display-pricing";
import { systemClock } from "@/shared/kernel/clock";
import { SmtpMailer } from "@/shared/mail/smtp-mailer";
import { prisma } from "@/shared/persistence/prisma-client";
import { PrismaUnitOfWork } from "@/shared/persistence/prisma-unit-of-work";
// --- Storefront: shell, store, home (lots 7, 8, 11) ---
import { CachedStorefrontQueries } from "@/modules/catalog/adapters/out/cached-storefront-queries";
import { PrismaStorefrontQueries } from "@/modules/catalog/adapters/out/prisma-storefront-queries";
import { StorefrontCatalog } from "@/modules/catalog/application/storefront-catalog";
import { NO_BEST_SELLER_RANKING, type BestSellerRanking } from "@/modules/catalog/ports/best-sellers";
import { NO_WORN_BY } from "@/modules/catalog/ports/worn-by";
import { CachedStorefrontContent } from "@/modules/content/adapters/out/cached-storefront-content";
import { PrismaContentMediaUsage } from "@/modules/content/adapters/out/prisma-content-media-usage";
import { PrismaHomeRepository } from "@/modules/content/adapters/out/prisma-home-repository";
import { PrismaNavigationRepository } from "@/modules/content/adapters/out/prisma-navigation-repository";
import { HomeAdmin } from "@/modules/content/application/home-admin";
import { NavigationAdmin } from "@/modules/content/application/navigation-admin";
import { StorefrontContent } from "@/modules/content/application/storefront-content";
import type { ContentAvailability } from "@/modules/content/ports/content-availability";
import { MediaLibraryLookup } from "@/modules/media/adapters/out/media-library-lookup";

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

// Users and roles administration (docs/back-office/10 §2). Every write runs in one transaction with its
// journal entry; e-mails are sent after the transaction, never inside it.
export const identityAdmin = {
  queries: new PrismaUserAdminQueries(prisma),
  inviteUser: new InviteUser({
    createUser: transactional((client) =>
      new CreateUser({
        users: new PrismaUserRepository(client),
        roles: new PrismaRoleRepository(client),
        oneTimeTokens: new PrismaOneTimeTokenRepository(client),
        tokens: secretTokens,
        hasher: passwordHasher,
        auditLog: new PrismaAuditLog(client),
        clock,
        activationHours: authPolicy.activationHours,
      }),
    ),
    notifier: new EmailActivationNotifier(mailer),
    activationUrl: (token) => `${appUrl}/admin/activer?token=${encodeURIComponent(token)}`,
  }),
  updateUser: transactional((client) =>
    new UpdateUser({ users: new PrismaUserRepository(client), roles: new PrismaRoleRepository(client), auditLog: new PrismaAuditLog(client) }),
  ),
  deactivateUser: transactional((client) =>
    new DeactivateUser({ users: new PrismaUserRepository(client), sessions: new PrismaSessionRepository(client), auditLog: new PrismaAuditLog(client) }),
  ),
  reactivateUser: transactional((client) => new ReactivateUser({ users: new PrismaUserRepository(client), auditLog: new PrismaAuditLog(client) })),
  sendResetLink: new SendResetLink({
    users,
    oneTimeTokens,
    tokens: secretTokens,
    notifier: new EmailPasswordResetNotifier(mailer),
    auditLog,
    clock,
    resetMinutes: authPolicy.passwordResetMinutes,
    resetUrl: (token) => `${appUrl}/admin/reinitialiser?token=${encodeURIComponent(token)}`,
  }),
  activateAccount: transactional((client) =>
    new ActivateAccount({
      users: new PrismaUserRepository(client),
      sessions: new PrismaSessionRepository(client),
      oneTimeTokens: new PrismaOneTimeTokenRepository(client),
      tokens: secretTokens,
      hasher: passwordHasher,
      auditLog: new PrismaAuditLog(client),
      clock,
    }),
  ),
  saveRolePermissions: transactional((client) => new SaveRolePermissions({ roles: new PrismaRoleRepository(client), auditLog: new PrismaAuditLog(client) })),
  createRole: transactional((client) => new CreateRole({ roles: new PrismaRoleRepository(client), auditLog: new PrismaAuditLog(client) })),
};

// Settings (docs/back-office/10 §1). The environment only provides initial values: once an administrator
// saves a group, the stored value wins (decision D11 for the integrations, commun/07 §2 for the rest).
function initialSettingsFromEnvironment(): InitialSettings {
  const threshold = process.env.LOW_STOCK_THRESHOLD;
  const whatsappNumber = process.env.WHATSAPP_NUMBER;
  return {
    ...(threshold ? { commerce: { lowStockThreshold: Number(threshold) } } : {}),
    ...(whatsappNumber ? { whatsapp: { number: whatsappNumber } } : {}),
  };
}

const initialSettings = initialSettingsFromEnvironment();
const SETTINGS_CACHE_MS = 5_000;
const settingsReader = new TtlCachedSettingsReader(new StoredSettingsReader(new PrismaSettingsRepository(prisma), initialSettings), SETTINGS_CACHE_MS);
const secretCipher = new LazySecretCipher(() => process.env.ENCRYPTION_KEY);

export const settings = {
  // Public port: the other modules read their settings through it.
  reader: settingsReader,
  integrationCredentials: new StoredIntegrationCredentials(new PrismaSettingsRepository(prisma), secretCipher),
  listIntegrations: (actor: SettingsActor) =>
    new IntegrationsAdmin({ settings: new PrismaSettingsRepository(prisma), cipher: secretCipher, auditLog }).list(actor),
  async save<G extends SettingsGroup>(actor: SettingsActor, group: G, values: SettingsValues[G]): Promise<void> {
    await unitOfWork.run((client) =>
      new SettingsAdmin({ settings: new PrismaSettingsRepository(client), auditLog: new PrismaAuditLog(client), initial: initialSettings }).save(actor, group, values),
    );
    settingsReader.invalidate();
  },
  saveIntegration: (actor: SettingsActor, input: SaveIntegrationInput) =>
    unitOfWork.run((client) =>
      new IntegrationsAdmin({ settings: new PrismaSettingsRepository(client), cipher: secretCipher, auditLog: new PrismaAuditLog(client) }).save(actor, input),
    ),
};

function catalogDependencies(client: TransactionClient) {
  return {
    products: new PrismaProductRepository(client),
    lookup: new PrismaCatalogLookup(client),
    auditLog: new PrismaAuditLog(client),
  };
}

export const catalog = {
  // Commerce setting `lowStockThreshold` (docs/back-office/10 §1), read through the settings port.
  queries: new PrismaCatalogAdminQueries(prisma, async () => (await settingsReader.get("commerce")).lowStockThreshold),
  saveProduct: transactional((client) => new SaveProduct(catalogDependencies(client))),
  changeProductStatus: transactional((client) => new ChangeProductStatus(catalogDependencies(client))),
  updateVariantStock: transactional((client) => new UpdateVariantStock(catalogDependencies(client))),
  generateProductVariants: transactional((client) => new GenerateProductVariants(catalogDependencies(client))),
  setProductColorMedia: transactional((client) => new SetProductColorMedia({ ...catalogDependencies(client), media: new PrismaMediaRepository(client) })),
  taxonomyQueries: new PrismaTaxonomyQueries(prisma),
  // Every taxonomy write runs in one transaction with its journal entry.
  taxonomy: <T>(work: (admin: TaxonomyAdmin) => Promise<T>): Promise<T> =>
    unitOfWork.run((client) => work(new TaxonomyAdmin({ taxonomy: new PrismaTaxonomyRepository(client), auditLog: new PrismaAuditLog(client) }))),
};

const auditQueries = new PrismaAuditQueries(prisma);
const auditActors = new PrismaAuditActorDirectory(prisma);
// --- Module media (lot 4) -------------------------------------------------------------------------
// Files go to the local disk in development; an S3 adapter will plug in behind the same Storage port.
function createMediaStorage(): Storage {
  const driver = process.env.STORAGE_DRIVER ?? "local";
  if (driver !== "local") throw new Error(`STORAGE_DRIVER "${driver}" is not supported yet: use "local".`);
  return new LocalDiskStorage(process.env.STORAGE_LOCAL_DIR ?? ".data/uploads");
}

const mediaStorage = createMediaStorage();
const mediaRepository = new PrismaMediaRepository(prisma);
// Every module that references media registers here how its usages are found (BO-07 §5, "Utilisé par").
const mediaUsageSources: MediaUsageSource[] = [new PrismaCatalogMediaUsage(prisma)];
const mediaDependencies = {
  storage: mediaStorage,
  images: new SharpImageProcessor(),
  repository: mediaRepository,
  // The journal entry is written in the same transaction as the media record; files are written outside it.
  transaction: new PrismaMediaTransaction(unitOfWork, (client) => new PrismaAuditLog(client)),
  clock,
  newId: () => randomUUID(),
};

export const media = {
  storage: mediaStorage,
  library: new MediaLibrary(mediaRepository, mediaUsageSources),
  upload: new UploadMedia(mediaDependencies),
  replaceFile: new ReplaceMediaFile(mediaDependencies),
  updateDetails: new UpdateMediaDetails(mediaDependencies),
  remove: new DeleteMedia(mediaDependencies, mediaUsageSources),
};

// --- Display price (public port of campaigns): interim reference price until lot 6 ------------------
export const pricing = { display: new ReferencePriceDisplayPricing(prisma) as DisplayPricing };

// --- Storefront: shell, store, home (lots 7, 8, 11) -----------------------------------------------
// Other modules plug their implementation here, in place of the interim ones:
// - `bestSellers`: ranking of confirmed orders (orders module, decision D7); until then the manual flags apply;
// - `contentAvailability`: what exists on the storefront (an active campaign for the "Soldes" menu entry, published
//   awards, partners and displayable ambassadors). Interim values: no campaign, the other pages are listed.
const mediaLookup = new MediaLibraryLookup(media.library);
mediaUsageSources.push(new PrismaContentMediaUsage(prisma));

const contentAvailability: ContentAvailability = {
  facts: async () => ({ campaignActive: false, awardsPublished: true, partnersPublished: true, ambassadorsDisplayable: true }),
};
const bestSellers: BestSellerRanking = NO_BEST_SELLER_RANKING;

const navigationRepository = new PrismaNavigationRepository(prisma);
const homeRepository = new PrismaHomeRepository(prisma);

export const storefront = {
  content: new CachedStorefrontContent(
    new StorefrontContent({ navigation: navigationRepository, home: homeRepository, availability: contentAvailability, media: mediaLookup, clock }),
  ),
  catalog: new StorefrontCatalog({
    queries: new CachedStorefrontQueries(new PrismaStorefrontQueries(prisma)),
    // Display price: the only source of amounts for the cards, the modal and the filters.
    pricing: pricing.display,
    media: mediaLookup,
    clock,
    lowStockThreshold: async () => (await settingsReader.get("commerce")).lowStockThreshold,
    featured: () => homeRepository.settings("featured"),
    bestSellers,
    wornBy: NO_WORN_BY,
  }),
  media: mediaLookup,
};

// Administration of menus, footer and home (docs/back-office/06 §3, 07 §4). Writes run in one transaction with their journal entry.
export const contentAdmin = {
  navigation: navigationRepository,
  home: homeRepository,
  navigationWrite: <T>(work: (admin: NavigationAdmin) => Promise<T>): Promise<T> =>
    unitOfWork.run((client) => work(new NavigationAdmin(new PrismaNavigationRepository(client), new PrismaAuditLog(client)))),
  homeWrite: <T>(work: (admin: HomeAdmin) => Promise<T>): Promise<T> =>
    unitOfWork.run((client) => work(new HomeAdmin(new PrismaHomeRepository(client), new PrismaAuditLog(client)))),
};

export const audit = {
  log: auditLog,
  search: new SearchAuditLog({ queries: auditQueries, directory: auditActors }),
  exportCsv: new ExportAuditLog({ queries: auditQueries, directory: auditActors, labels: getMessages().admin.audit.csvColumns }),
};

type UseCase<I, O> = { execute(input: I): Promise<O> };
type TransactionClient = Parameters<Parameters<PrismaUnitOfWork["run"]>[0]>[0];

function transactional<I, O>(build: (client: TransactionClient) => UseCase<I, O>): UseCase<I, O> {
  return { execute: (input) => unitOfWork.run((client) => build(client).execute(input)) };
}

export async function disconnect(): Promise<void> {
  await prisma.$disconnect();
}
