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
import { PrismaCampaignMediaUsage } from "@/modules/campaigns/adapters/out/prisma-campaign-media-usage";
import { PrismaCampaignRepository } from "@/modules/campaigns/adapters/out/prisma-campaign-repository";
import { DeleteCampaign, DuplicateCampaign, ListCampaigns, PreviewCampaign, SaveCampaign } from "@/modules/campaigns/application/campaign-admin";
import { CampaignDisplayPricing } from "@/modules/campaigns/application/campaign-display-pricing";
import { CampaignShowcaseService } from "@/modules/campaigns/application/campaign-showcase-service";
import type { CampaignShowcase } from "@/modules/campaigns/ports/campaign-showcase";
import type { DisplayPricing } from "@/modules/campaigns/ports/display-pricing";
import { PrismaCatalogDashboard } from "@/modules/catalog/adapters/out/prisma-catalog-dashboard";
import { PrismaCommerceCatalog } from "@/modules/catalog/adapters/out/prisma-commerce-catalog";
import type { CatalogDashboardQueries } from "@/modules/catalog/ports/catalog-dashboard";
import { PrismaDeliveryRepository } from "@/modules/delivery/adapters/out/prisma-delivery-repository";
import { CheckoutDeliveryService, DeleteDeliveryZone, SaveDeliveryOptions, SaveDeliveryZone } from "@/modules/delivery/application/delivery-admin";
import type { CheckoutDelivery } from "@/modules/delivery/ports/checkout-delivery";
import { EmailOrderNotifier } from "@/modules/orders/adapters/out/email-order-notifier";
import { PrismaOrderQueries } from "@/modules/orders/adapters/out/prisma-order-queries";
import { PrismaOrderRepository } from "@/modules/orders/adapters/out/prisma-order-repository";
import { AdjustOrder, ChangeOrderStatus, ExpireOrders, SaveInternalNote } from "@/modules/orders/application/order-admin";
import { SubmitOrder, type StockMoment } from "@/modules/orders/application/submit-order";
import { VerifyCart } from "@/modules/orders/application/verify-cart";
import type { OrderQueries } from "@/modules/orders/ports/order-queries";
import type { OrderSettings } from "@/modules/orders/ports/order-settings";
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
const mediaUsageSources: MediaUsageSource[] = [new PrismaCatalogMediaUsage(prisma), new PrismaCampaignMediaUsage(prisma)];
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

// --- Commerce: campaigns and displayed price (lot 6), delivery and orders (lots 9, 10) ----------------
const commerceCatalog = new PrismaCommerceCatalog(prisma, clock);
const campaignRepository = new PrismaCampaignRepository(prisma);
const displayPricing: DisplayPricing = new CampaignDisplayPricing({ catalog: commerceCatalog, campaigns: campaignRepository, clock });

// Public port DisplayPricing: ComputeDisplayPrice, the only source of the price shown to the customer.
export const pricing = { display: displayPricing };

function campaignDependencies(client: TransactionClient) {
  return { campaigns: new PrismaCampaignRepository(client), media: new PrismaMediaRepository(client), auditLog: new PrismaAuditLog(client) };
}

export const campaigns = {
  showcase: new CampaignShowcaseService({ campaigns: campaignRepository, catalog: commerceCatalog, pricing: displayPricing, clock }) as CampaignShowcase,
  list: new ListCampaigns({ campaigns: campaignRepository, catalog: commerceCatalog, clock }),
  find: (id: string) => campaignRepository.findById(id),
  cards: (productIds: readonly string[]) => commerceCatalog.productCards(productIds),
  targetOptions: async () => {
    const [options, products, variants] = await Promise.all([catalog.queries.editorOptions(), commerceCatalog.selectableProducts(), commerceCatalog.selectableVariants()]);
    return { categoryTypes: options.categoryTypes, brands: options.brands, series: options.series, products, variants };
  },
  preview: new PreviewCampaign({ campaigns: campaignRepository, catalog: commerceCatalog, clock }),
  save: transactional((client) => new SaveCampaign(campaignDependencies(client))),
  duplicate: transactional((client) => new DuplicateCampaign({ ...campaignDependencies(client), copySuffix: getMessages().commerce.admin.campaigns.copySuffix })),
  remove: transactional((client) => new DeleteCampaign(campaignDependencies(client))),
};

const deliveryRepository = new PrismaDeliveryRepository(prisma);
const checkoutDelivery: CheckoutDelivery = new CheckoutDeliveryService(deliveryRepository);

function deliveryDependencies(client: TransactionClient) {
  return { delivery: new PrismaDeliveryRepository(client), auditLog: new PrismaAuditLog(client) };
}

export const delivery = {
  // Public port CheckoutDelivery: modes, rules and published zones of the checkout.
  checkout: checkoutDelivery,
  zones: () => deliveryRepository.zones(),
  options: () => deliveryRepository.options(),
  saveZone: transactional((client) => new SaveDeliveryZone(deliveryDependencies(client))),
  deleteZone: transactional((client) => new DeleteDeliveryZone(deliveryDependencies(client))),
  saveOptions: transactional((client) => new SaveDeliveryOptions(deliveryDependencies(client))),
};

// Decision D2 (docs/commun/07 §2): stock taken at the confirmation by default; STOCK_DECREMENT_AT=submission to change it.
const stockMoment: StockMoment = process.env.STOCK_DECREMENT_AT === "submission" ? "submission" : "confirmation";

// Decisions D3 and D6: prefix, expiry and WhatsApp number come from the settings, read through their public port.
const orderSettings: OrderSettings = {
  async get() {
    const [whatsapp, commerce] = await Promise.all([settingsReader.get("whatsapp"), settingsReader.get("commerce")]);
    return {
      whatsAppNumber: whatsapp.number,
      introduction: whatsapp.introduction,
      closing: whatsapp.closing,
      referencePrefix: commerce.referencePrefix,
      expirationDays: commerce.requestExpirationDays,
    };
  },
};

const verifyCart = new VerifyCart({ catalog: commerceCatalog, pricing: displayPricing, delivery: checkoutDelivery });
const orderNotifier = new EmailOrderNotifier(mailer, async () => (await settingsReader.get("notifications")).orderEmails, appUrl);

function orderDependencies(client: TransactionClient) {
  return { orders: new PrismaOrderRepository(client), stock: new PrismaCommerceCatalog(client, clock), auditLog: new PrismaAuditLog(client), clock };
}

export const orders = {
  stockMoment,
  settings: orderSettings,
  verifyCart,
  // Saved in one transaction (counter, order, lines, history, journal) BEFORE the message is returned.
  submit: transactional((client) =>
    new SubmitOrder({
      ...orderDependencies(client),
      verifyCart,
      delivery: checkoutDelivery,
      settings: orderSettings,
      labels: getMessages().commerce.whatsApp,
      stockMoment,
    }),
  ),
  // Outside the transaction: an e-mail failure never loses an order.
  notifySubmitted: (order: { reference: string; whatsAppMessage: string }) => orderNotifier.orderSubmitted(order),
  queries: new PrismaOrderQueries(prisma) as OrderQueries,
  changeStatus: transactional((client) => new ChangeOrderStatus(orderDependencies(client))),
  adjust: transactional((client) => new AdjustOrder(orderDependencies(client))),
  saveInternalNote: transactional((client) => new SaveInternalNote(orderDependencies(client))),
  expire: { execute: () => unitOfWork.run((client) => new ExpireOrders({ ...orderDependencies(client), settings: orderSettings }).execute()) },
};

export const commerceDashboard = {
  catalog: new PrismaCatalogDashboard(prisma) as CatalogDashboardQueries,
  lowStockThreshold: async () => (await settingsReader.get("commerce")).lowStockThreshold,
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
