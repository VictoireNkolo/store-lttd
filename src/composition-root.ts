import { randomUUID } from "node:crypto";
import { PrismaDatabaseProbe } from "@/modules/audit/adapters/out/prisma-database-probe";
import { PrismaAuditRetention } from "@/modules/audit/adapters/out/prisma-audit-retention";
import { PurgeAuditLog } from "@/modules/audit/application/purge-audit-log";
import { PrismaCatalogTrash } from "@/modules/catalog/adapters/out/prisma-catalog-trash";
import { PrismaCatalogTrashBin } from "@/modules/catalog/adapters/out/prisma-catalog-trash-bin";
import { CatalogTrashAdmin } from "@/modules/catalog/application/catalog-trash";
import { BulkProductActions } from "@/modules/catalog/application/product-bulk";
import { DuplicateProduct } from "@/modules/catalog/application/product-duplicate";
import { PrismaCatalogWatch } from "@/modules/catalog/adapters/out/prisma-catalog-watch";
import { PrismaContentDashboard } from "@/modules/content/adapters/out/prisma-content-dashboard";
import type { ContentDashboard } from "@/modules/content/ports/content-dashboard";
import type { ContactInboxPreview } from "@/modules/contact/ports/contact-inbox-counter";
import { PrismaSocialWatch } from "@/modules/social/adapters/out/prisma-social-watch";
import { PrismaAmbassadorWatch } from "@/modules/ambassadors/adapters/out/prisma-ambassador-watch";
import { PrismaPartnerWatch } from "@/modules/partners/adapters/out/prisma-partner-watch";
import type { DashboardWatchSource } from "@/shared/kernel/dashboard-watch";
import type { PermissionKey } from "@/modules/identity/application/permissions";
import { PrismaCampaignTrash } from "@/modules/campaigns/adapters/out/prisma-campaign-trash";
import { PrismaCampaignReferenceStore } from "@/modules/campaigns/adapters/out/prisma-campaign-reference-store";
import { RemoveDeletedCatalogItems } from "@/modules/campaigns/application/campaign-references";
import type { CampaignCatalogReferences } from "@/modules/campaigns/ports/catalog-references";
import { PrismaDeliveryTrash } from "@/modules/delivery/adapters/out/prisma-delivery-trash";
import { PrismaPageTrash } from "@/modules/content/adapters/out/prisma-page-trash";
import { PrismaPartnerTrash } from "@/modules/partners/adapters/out/prisma-partner-trash";
import { PrismaAmbassadorTrash } from "@/modules/ambassadors/adapters/out/prisma-ambassador-trash";
import { PrismaAwardTrash } from "@/modules/rewards/adapters/out/prisma-award-trash";
import { PrismaContactMessageRetention } from "@/modules/contact/adapters/out/prisma-contact-message-retention";
import { PurgeOldContactMessages } from "@/modules/contact/application/purge-old-messages";
import { PrismaCredentialRetention } from "@/modules/identity/adapters/out/prisma-credential-retention";
import { PurgeExpiredCredentials } from "@/modules/identity/application/purge-expired-credentials";
import { PrismaMediaLifecycle } from "@/modules/media/adapters/out/prisma-media-lifecycle";
import { PurgeOrphanMedia } from "@/modules/media/application/purge-orphan-media";
import { PurgeTrash } from "@/modules/media/application/purge-trash";
import { PrismaOrderRetention } from "@/modules/orders/adapters/out/prisma-order-retention";
import { PurgeOldOrders } from "@/modules/orders/application/purge-old-orders";
import { checkHealth } from "@/shared/kernel/health";
import type { TrashSource } from "@/shared/kernel/trash";
import type { RefreshTargets } from "@/shared/kernel/refresh-targets";
import type { TrashBin } from "@/shared/kernel/trash-bin";
import { TrashRegistry, type TrashModule } from "@/shared/trash/trash-registry";
import { CATALOG_REFRESH } from "@/modules/catalog/ports/refresh-targets";
import { CAMPAIGNS_REFRESH } from "@/modules/campaigns/ports/refresh-targets";
import { DELIVERY_REFRESH } from "@/modules/delivery/ports/refresh-targets";
import { PAGES_REFRESH } from "@/modules/content/ports/refresh-targets";
import { PARTNERS_REFRESH } from "@/modules/partners/ports/refresh-targets";
import { AMBASSADORS_REFRESH } from "@/modules/ambassadors/ports/refresh-targets";
import { REWARDS_REFRESH } from "@/modules/rewards/ports/refresh-targets";
import { PrismaCampaignTrashStore } from "@/modules/campaigns/adapters/out/prisma-campaign-trash-store";
import { campaignTrashBin } from "@/modules/campaigns/application/campaign-trash";
import { PrismaDeliveryTrashStore } from "@/modules/delivery/adapters/out/prisma-delivery-trash-store";
import { deliveryTrashBin } from "@/modules/delivery/application/delivery-trash";
import { PrismaPageTrashStore } from "@/modules/content/adapters/out/prisma-page-trash-store";
import { pageTrashBin } from "@/modules/content/application/page-trash";
import { PrismaPartnerTrashStore } from "@/modules/partners/adapters/out/prisma-partner-trash-store";
import { partnerTrashBin } from "@/modules/partners/application/partner-trash";
import { PrismaAmbassadorTrashStore } from "@/modules/ambassadors/adapters/out/prisma-ambassador-trash-store";
import { ambassadorTrashBin } from "@/modules/ambassadors/application/ambassador-trash";
import { PrismaAwardTrashStore } from "@/modules/rewards/adapters/out/prisma-award-trash-store";
import { awardTrashBin } from "@/modules/rewards/application/award-trash";
import { effectiveIndexing } from "@/modules/seo/application/indexing-policy";
import { PrismaAuditLog } from "@/modules/audit/adapters/out/prisma-audit-log";
import { PrismaAuditQueries } from "@/modules/audit/adapters/out/prisma-audit-queries";
import { ExportAuditLog, SearchAuditLog } from "@/modules/audit/application/search-audit-log";
import { PrismaCatalogAdminQueries, PrismaTaxonomyQueries } from "@/modules/catalog/adapters/out/prisma-catalog-admin-queries";
import { PrismaTaxonomyRepository } from "@/modules/catalog/adapters/out/prisma-taxonomy-repository";
import { TaxonomyAdmin } from "@/modules/catalog/application/taxonomy-admin";
import { PrismaCatalogLookup, PrismaProductRepository } from "@/modules/catalog/adapters/out/prisma-product-repository";
import { ChangeProductStatus, DeleteProductVariant, GenerateProductVariants, SaveProduct, SetProductColorMedia, UpdateVariantDetails, UpdateVariantStock } from "@/modules/catalog/application/product-admin";
import { PrismaOrderedVariants } from "@/modules/orders/adapters/out/prisma-ordered-variants";
import { SetProductSuggestions } from "@/modules/catalog/application/product-suggestions";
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
import { PrismaSettingsMediaUsage } from "@/modules/settings/adapters/out/prisma-settings-media-usage";
import { PrismaSettingsRepository } from "@/modules/settings/adapters/out/prisma-settings-repository";
import { TtlCachedSettingsReader } from "@/modules/settings/adapters/out/ttl-cached-settings-reader";
import { IntegrationsAdmin, StoredIntegrationCredentials, type SaveIntegrationInput } from "@/modules/settings/application/integrations-admin";
import { SettingsAdmin, type SettingsActor } from "@/modules/settings/application/settings-admin";
import type { InitialSettings, SettingsGroup, SettingsValues } from "@/modules/settings/application/settings-groups";
import { StoredSettingsReader } from "@/modules/settings/application/stored-settings-reader";
import { getMessages } from "@/shared/i18n/messages";
import { EmailContactNotifier } from "@/modules/contact/adapters/out/email-contact-notifier";
import { PrismaContactMessageRepository } from "@/modules/contact/adapters/out/prisma-contact-message-repository";
import { ContactMessageAdmin } from "@/modules/contact/application/contact-message-admin";
import { SubmitContactMessage, type SubmitContactMessageInput, type SubmitContactMessageResult } from "@/modules/contact/application/submit-contact-message";
import type { ContactInboxCounter } from "@/modules/contact/ports/contact-inbox-counter";
import { CRON_SECRET_MIN_LENGTH, cronSecretProblem } from "@/shared/http/cron-auth";
import { logger } from "@/shared/logging/logger";
import { PrismaAwardMediaUsage } from "@/modules/rewards/adapters/out/prisma-award-media-usage";
import { PrismaAwardRepository } from "@/modules/rewards/adapters/out/prisma-award-repository";
import { AwardAdmin } from "@/modules/rewards/application/award-admin";
import { StoredPublishedAwards } from "@/modules/rewards/application/stored-published-awards";
import type { AwardRepository } from "@/modules/rewards/ports/award-repository";
import type { PublishedAwards } from "@/modules/rewards/ports/published-awards";
import { PrismaAmbassadorMediaUsage } from "@/modules/ambassadors/adapters/out/prisma-ambassador-media-usage";
import { PrismaAmbassadorRepository } from "@/modules/ambassadors/adapters/out/prisma-ambassador-repository";
import { AmbassadorAdmin } from "@/modules/ambassadors/application/ambassador-admin";
import { StoredPublishedAmbassadors } from "@/modules/ambassadors/application/stored-published-ambassadors";
import type { AmbassadorRepository } from "@/modules/ambassadors/ports/ambassador-repository";
import type { PublishedAmbassadors } from "@/modules/ambassadors/ports/published-ambassadors";
import { PrismaProductDirectory } from "@/modules/catalog/adapters/out/prisma-product-directory";
import type { ProductDirectory } from "@/modules/catalog/ports/product-directory";
import { PrismaPartnerMediaUsage } from "@/modules/partners/adapters/out/prisma-partner-media-usage";
import { PrismaPartnerRepository } from "@/modules/partners/adapters/out/prisma-partner-repository";
import { PartnerAdmin } from "@/modules/partners/application/partner-admin";
import { StoredPublishedPartners } from "@/modules/partners/application/stored-published-partners";
import type { PartnerRepository } from "@/modules/partners/ports/partner-repository";
import type { PublishedPartners } from "@/modules/partners/ports/published-partners";
import { CachedPublishedSocial } from "@/modules/social/adapters/out/cached-published-social";
import { PrismaSocialMediaUsage } from "@/modules/social/adapters/out/prisma-social-media-usage";
import { PrismaShareSettingsRepository, PrismaSocialAccountRepository, PrismaSocialEventRepository, PrismaSocialPostRepository } from "@/modules/social/adapters/out/prisma-social-repositories";
import { SocialAdmin } from "@/modules/social/application/social-admin";
import { SocialStatsService } from "@/modules/social/application/social-stats";
import { StoredPublishedSocial } from "@/modules/social/application/stored-published-social";
import type { PublishedSocial } from "@/modules/social/ports/published-social";
import { RenderMediaVisual } from "@/modules/media/application/render-media-visual";
import type { MediaVisuals } from "@/modules/media/ports/media-visuals";
import { PrismaPageMediaUsage } from "@/modules/content/adapters/out/prisma-page-media-usage";
import { PrismaPageRepository } from "@/modules/content/adapters/out/prisma-page-repository";
import { PrismaPublishedPages } from "@/modules/content/adapters/out/prisma-published-pages";
import { PageAdmin } from "@/modules/content/application/page-admin";
import { PagePreviewReader } from "@/modules/content/application/page-preview";
import type { PageRepository } from "@/modules/content/ports/page-repository";
import type { PublishedPages } from "@/modules/content/ports/published-pages";
import { LocalDiskStorage } from "@/modules/media/adapters/out/local-disk-storage";
import type { PrivateMediaFolder } from "@/modules/media/application/media";
import { PrivateDocuments } from "@/modules/media/application/private-documents";
import { PublicPortsContents } from "@/modules/social/adapters/out/publishable-contents";
import { DraftFromContent } from "@/modules/social/application/draft-from-content";
import { campaignStatus } from "@/modules/campaigns/application/campaign";
import { RoutedStorage } from "@/modules/media/adapters/out/routed-storage";
import { storageDirectories as resolveStorageDirectories } from "@/modules/media/adapters/out/storage-directories";
import { PrismaMediaRepository } from "@/modules/media/adapters/out/prisma-media-repository";
import { PrismaMediaTransaction } from "@/modules/media/adapters/out/prisma-media-transaction";
import { SharpImageProcessor } from "@/modules/media/adapters/out/sharp-image-processor";
import { CropMedia, DeleteMedia, MediaCropSource, ReplaceMediaFile, UpdateMediaDetails, UploadMedia } from "@/modules/media/application/media-admin";
import { MediaLibrary } from "@/modules/media/application/media-library";
import type { MediaUsageSource } from "@/modules/media/ports/media-usage-source";
import type { Storage } from "@/modules/media/ports/storage";
import { PrismaCampaignMediaUsage } from "@/modules/campaigns/adapters/out/prisma-campaign-media-usage";
import { PrismaCampaignRepository } from "@/modules/campaigns/adapters/out/prisma-campaign-repository";
import { DeleteCampaign, DuplicateCampaign, ListCampaigns, PreviewCampaign, SaveCampaign } from "@/modules/campaigns/application/campaign-admin";
import { PreviewCampaignLanding } from "@/modules/campaigns/application/campaign-landing-preview";
import { CachedCampaignShowcase } from "@/modules/campaigns/adapters/out/cached-campaign-showcase";
import { CampaignDisplayPricing } from "@/modules/campaigns/application/campaign-display-pricing";
import { CampaignShowcaseService } from "@/modules/campaigns/application/campaign-showcase-service";
import type { CampaignShowcase } from "@/modules/campaigns/ports/campaign-showcase";
import type { DisplayPricing } from "@/modules/campaigns/ports/display-pricing";
import { PrismaCatalogDashboard } from "@/modules/catalog/adapters/out/prisma-catalog-dashboard";
import { PrismaCommerceCatalog } from "@/modules/catalog/adapters/out/prisma-commerce-catalog";
import { PrismaStockLevels } from "@/modules/catalog/adapters/out/prisma-stock-levels";
import { SavepointStockAlerts } from "@/modules/catalog/adapters/out/savepoint-stock-alerts";
import { AlertingStockLedger, StockAlerts, type StockAlertReporter } from "@/modules/catalog/application/stock-alerts";
import { PrismaTeamDirectory } from "@/modules/identity/adapters/out/prisma-team-directory";
import { PrismaNotificationRepository } from "@/modules/notifications/adapters/out/prisma-notification-repository";
import { SavepointAdminNotifier } from "@/modules/notifications/adapters/out/savepoint-admin-notifier";
import type { AdminNotifier } from "@/modules/notifications/ports/admin-notifier";
import { AdminInbox, NotifyAdmins, PurgeReadNotifications } from "@/modules/notifications/application/admin-notifications";
import type { CatalogDashboardQueries } from "@/modules/catalog/ports/catalog-dashboard";
import { PrismaDeliveryRepository } from "@/modules/delivery/adapters/out/prisma-delivery-repository";
import { CachedCheckoutDelivery } from "@/modules/delivery/adapters/out/cached-checkout-delivery";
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
import { BULK_TRANSACTION_TIMEOUT_MS, type TransactionOptions } from "@/shared/kernel/unit-of-work";
import { PrismaUnitOfWork } from "@/shared/persistence/prisma-unit-of-work";
// --- Storefront: shell, store, home (lots 7, 8, 11) ---
import { CachedStorefrontQueries } from "@/modules/catalog/adapters/out/cached-storefront-queries";
import { PrismaStorefrontQueries } from "@/modules/catalog/adapters/out/prisma-storefront-queries";
import { StorefrontCatalog } from "@/modules/catalog/application/storefront-catalog";
import type { WornByReader } from "@/modules/catalog/ports/worn-by";
import { CachedStorefrontContent } from "@/modules/content/adapters/out/cached-storefront-content";
import { PrismaContentMediaUsage } from "@/modules/content/adapters/out/prisma-content-media-usage";
import { PrismaHomeRepository } from "@/modules/content/adapters/out/prisma-home-repository";
import { PrismaNavigationRepository } from "@/modules/content/adapters/out/prisma-navigation-repository";
import { PrismaPopularSearchRepository } from "@/modules/content/adapters/out/prisma-popular-search-repository";
import { HomeAdmin } from "@/modules/content/application/home-admin";
import { PopularSearchAdmin } from "@/modules/content/application/popular-search-admin";
import { NavigationAdmin } from "@/modules/content/application/navigation-admin";
import { StorefrontContent } from "@/modules/content/application/storefront-content";
import type { ContentAvailability } from "@/modules/content/ports/content-availability";
import { MediaLibraryLookup } from "@/modules/media/adapters/out/media-library-lookup";
import { PrismaRedirectRepository } from "@/modules/seo/adapters/out/prisma-redirect-repository";
import { RedirectAdmin, RedirectBook, StoredRedirectResolver } from "@/modules/seo/application/redirects";
import { buildRobots, buildSitemap } from "@/modules/seo/application/site-files";
import { PrismaCatalogSitemapSource } from "@/modules/catalog/adapters/out/prisma-sitemap-source";
import { CampaignSitemapSource } from "@/modules/campaigns/application/campaign-sitemap-source";
import { PrismaPageSitemapSource } from "@/modules/content/adapters/out/prisma-page-sitemap-source";
import type { SitemapSource } from "@/modules/seo/ports/sitemap-source";
import type { RedirectResolver } from "@/modules/seo/ports/redirect-resolver";
import type { SlugRedirects } from "@/modules/seo/ports/slug-redirects";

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
// Commerce setting `lowStockThreshold` (docs/back-office/10 §1), read at each use: an administrator may change it at any time.
const readLowStockThreshold = async () => (await settingsReader.get("commerce")).lowStockThreshold;

const authPolicy: AuthPolicy = DEFAULT_AUTH_POLICY;

const users = new PrismaUserRepository(prisma);
const sessions = new PrismaSessionRepository(prisma);
const oneTimeTokens = new PrismaOneTimeTokenRepository(prisma);
const auditLog = new PrismaAuditLog(prisma);

// The inactivity delay is a setting of the security group (Super administrator), read through the public settings port.
const idleTimeoutMinutes = async (): Promise<number> => (await settingsReader.get("security")).sessionIdleMinutes;

export const identity = {
  authPolicy,
  // Not wrapped in a transaction: failed attempts and lockouts must persist although the use case throws.
  logIn: new LogIn({ users, sessions, hasher: passwordHasher, tokens: secretTokens, auditLog, clock, policy: authPolicy }),
  resolveSession: new ResolveSession({ users, sessions, tokens: secretTokens, clock, idleTimeoutMinutes }),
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

const secretCipher = new LazySecretCipher(() => process.env.ENCRYPTION_KEY);

export const settings = {
  // Public port: the other modules read their settings through it.
  reader: settingsReader,
  integrationCredentials: new StoredIntegrationCredentials(new PrismaSettingsRepository(prisma), secretCipher),
  listIntegrations: (actor: SettingsActor) =>
    new IntegrationsAdmin({ settings: new PrismaSettingsRepository(prisma), cipher: secretCipher, auditLog }).list(actor),
  async save<G extends SettingsGroup>(actor: SettingsActor, group: G, values: SettingsValues[G]): Promise<void> {
    await unitOfWork.run((client) =>
      new SettingsAdmin({ settings: new PrismaSettingsRepository(client), auditLog: new PrismaAuditLog(client), initial: initialSettings, media: new PrismaMediaRepository(client) }).save(actor, group, values),
    );
    settingsReader.invalidate();
  },
  async setStorefrontOnline(actor: SettingsActor, online: boolean): Promise<void> {
    await unitOfWork.run((client) =>
      new SettingsAdmin({ settings: new PrismaSettingsRepository(client), auditLog: new PrismaAuditLog(client), initial: initialSettings, media: new PrismaMediaRepository(client) }).setStorefrontOnline(actor, online),
    );
    settingsReader.invalidate();
  },
  saveIntegration: (actor: SettingsActor, input: SaveIntegrationInput) =>
    unitOfWork.run((client) =>
      new IntegrationsAdmin({ settings: new PrismaSettingsRepository(client), cipher: secretCipher, auditLog: new PrismaAuditLog(client) }).save(actor, input),
    ),
};

// Public port of the seo module for the modules that own a slug: it runs in their transaction (BO-07.7).
function slugRedirectsFor(client: TransactionClient): SlugRedirects {
  return new RedirectBook(new PrismaRedirectRepository(client));
}

// Public port of the campaigns module for the catalog: deleted items leave the campaigns in the catalog's transaction (BO-05 §7).
function campaignCatalogReferences(client: TransactionClient): CampaignCatalogReferences {
  return new RemoveDeletedCatalogItems({ store: new PrismaCampaignReferenceStore(client), auditLog: new PrismaAuditLog(client) });
}

// Notification centre of the administration (decision of 17 Dec 2026): stored in the transaction of the producer.
// Inside a savepoint: a failing notification never aborts the order or the stock change that produced it.
function adminNotifierFor(client: TransactionClient): AdminNotifier {
  return new SavepointAdminNotifier(client, new NotifyAdmins({ notifications: new PrismaNotificationRepository(client), team: new PrismaTeamDirectory(client) }));
}

// The whole alert (levels, threshold, notifications) is isolated: an order or a stock change never fails because of it.
function stockAlertsFor(client: TransactionClient): StockAlertReporter {
  return new SavepointStockAlerts(client, new StockAlerts({ levels: new PrismaStockLevels(client), notifier: adminNotifierFor(client), defaultThreshold: readLowStockThreshold }));
}

export const notifications = {
  inbox: new AdminInbox({ notifications: new PrismaNotificationRepository(prisma), clock }),
};

function catalogDependencies(client: TransactionClient) {
  return {
    products: new PrismaProductRepository(client),
    lookup: new PrismaCatalogLookup(client),
    auditLog: new PrismaAuditLog(client),
  };
}

export const catalog = {
  queries: new PrismaCatalogAdminQueries(prisma, readLowStockThreshold),
  defaultLowStockThreshold: readLowStockThreshold,
  saveProduct: transactional((client) => new SaveProduct({ ...catalogDependencies(client), slugRedirects: slugRedirectsFor(client), media: new PrismaMediaRepository(client) })),
  changeProductStatus: transactional((client) => new ChangeProductStatus(catalogDependencies(client))),
  updateVariantStock: transactional((client) => new UpdateVariantStock({ ...catalogDependencies(client), stockAlerts: stockAlertsFor(client) })),
  updateVariantDetails: transactional((client) => new UpdateVariantDetails(catalogDependencies(client))),
  // Orders are asked through their public port, in the same transaction as the deletion.
  deleteProductVariant: transactional((client) =>
    new DeleteProductVariant({ ...catalogDependencies(client), orderedVariants: new PrismaOrderedVariants(client), campaigns: campaignCatalogReferences(client) }),
  ),
  generateProductVariants: transactional((client) => new GenerateProductVariants(catalogDependencies(client))),
  setProductColorMedia: transactional((client) => new SetProductColorMedia({ ...catalogDependencies(client), media: new PrismaMediaRepository(client) })),
  setProductSuggestions: transactional((client) => new SetProductSuggestions(catalogDependencies(client))),
  // Choice list of the suggestions picker (product editor).
  productChoices: () => new PrismaProductDirectory(prisma).listAll(),
  taxonomyQueries: new PrismaTaxonomyQueries(prisma),
  // Every taxonomy write runs in one transaction with its journal entry.
  taxonomy: <T>(work: (admin: TaxonomyAdmin) => Promise<T>): Promise<T> =>
    unitOfWork.run((client) => work(new TaxonomyAdmin({ taxonomy: new PrismaTaxonomyRepository(client), auditLog: new PrismaAuditLog(client), slugRedirects: slugRedirectsFor(client), media: new PrismaMediaRepository(client) }))),
};

// Administration shell (lot 2): bulk actions on products and duplication.
export const catalogShell = {
  bulkProducts: transactional((client) => {
    const deps = catalogDependencies(client);
    return new BulkProductActions({ products: deps.products, changeStatus: new ChangeProductStatus(deps), trash: new PrismaCatalogTrashBin(client), auditLog: deps.auditLog });
  }, { timeoutMs: BULK_TRANSACTION_TIMEOUT_MS }),
  duplicateProduct: transactional((client) => {
    const deps = catalogDependencies(client);
    return new DuplicateProduct({
      products: deps.products,
      saveProduct: new SaveProduct({ ...deps, slugRedirects: slugRedirectsFor(client), media: new PrismaMediaRepository(client) }),
      generateVariants: new GenerateProductVariants(deps),
      auditLog: deps.auditLog,
      media: new PrismaMediaRepository(client),
    });
  }),
};

// Admin dashboard (BO-04): every card reads its module through a public port, and shows only to the roles that read it.
const contentDashboard = new PrismaContentDashboard(prisma);
export const dashboardShell = {
  inboxPreview: new PrismaContactMessageRepository(prisma) as ContactInboxPreview,
  storefront: contentDashboard as ContentDashboard,
  watch: [
    { permission: "products", source: new PrismaCatalogWatch(prisma) },
    { permission: "pages", source: contentDashboard },
    { permission: "socialPosts", source: new PrismaSocialWatch(prisma, new PrismaProductDirectory(prisma)) },
    { permission: "ambassadors", source: new PrismaAmbassadorWatch(prisma, new PrismaMediaRepository(prisma)) },
    { permission: "partners", source: new PrismaPartnerWatch(prisma) },
  ] satisfies { permission: PermissionKey; source: DashboardWatchSource }[],
};

const auditQueries = new PrismaAuditQueries(prisma);
const auditActors = new PrismaAuditActorDirectory(prisma);
// --- Module media (lot 4) -------------------------------------------------------------------------
// Files go to the server disk, in development and in production (decision D13).
// The private folders (consent PDFs) live in a directory of their own, which the public route never reads.
const storageDirectories = resolveStorageDirectories(process.env);
const mediaStorage: Storage = new RoutedStorage(new LocalDiskStorage(storageDirectories.publicDirectory), new LocalDiskStorage(storageDirectories.privateDirectory));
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
  crop: new CropMedia(mediaDependencies),
  cropSource: new MediaCropSource(mediaDependencies),
  remove: new DeleteMedia(mediaDependencies, mediaUsageSources),
  privateDocuments: new PrivateDocuments(mediaDependencies, mediaUsageSources),
  // The permission that owns each private folder (decision of 16 Dec 2026): the consent PDFs belong to the ambassadors.
  privateFolderPermissions: { consents: "ambassadors" } as const satisfies Record<PrivateMediaFolder, PermissionKey>,
};

// --- Commerce: campaigns and displayed price (lot 6), delivery and orders (lots 9, 10) ----------------
const commerceCatalog = new PrismaCommerceCatalog(prisma, clock);
const campaignRepository = new PrismaCampaignRepository(prisma);
const displayPricing: DisplayPricing = new CampaignDisplayPricing({ catalog: commerceCatalog, campaigns: campaignRepository, clock });

// Public port DisplayPricing: ComputeDisplayPrice, the only source of the price shown to the customer.
export const pricing = { display: displayPricing };

function campaignDependencies(client: TransactionClient) {
  return { campaigns: new PrismaCampaignRepository(client), media: new PrismaMediaRepository(client), auditLog: new PrismaAuditLog(client), slugRedirects: slugRedirectsFor(client), catalog: new PrismaCommerceCatalog(client, clock) };
}

export const campaigns = {
  // Lookup by slug cached 60 s (metadata and share cards of public pages), invalidated by every campaign write.
  showcase: new CachedCampaignShowcase(new CampaignShowcaseService({ campaigns: campaignRepository, catalog: commerceCatalog, pricing: displayPricing, clock })) as CampaignShowcase,
  list: new ListCampaigns({ campaigns: campaignRepository, catalog: commerceCatalog, clock }),
  find: (id: string) => campaignRepository.findById(id),
  cards: (productIds: readonly string[]) => commerceCatalog.productCards(productIds),
  targetOptions: async () => {
    const [options, products, variants] = await Promise.all([catalog.queries.editorOptions(), commerceCatalog.selectableProducts(), commerceCatalog.selectableVariants()]);
    return { categoryTypes: options.categoryTypes, brands: options.brands, series: options.series, products, variants };
  },
  preview: new PreviewCampaign({ campaigns: campaignRepository, catalog: commerceCatalog, clock }),
  // Signed preview of the campaign page: its products and the displayed prices of its period (decision of 17 Dec 2026).
  landingPreview: new PreviewCampaignLanding({ campaigns: campaignRepository, catalog: commerceCatalog, clock }),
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
  // Public port CheckoutDelivery: modes, rules and published zones of the checkout, read live.
  checkout: checkoutDelivery,
  // The same, cached, for the pages that only show them (shell, cart, delivery page).
  storefront: new CachedCheckoutDelivery(checkoutDelivery) as CheckoutDelivery,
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
  return { orders: new PrismaOrderRepository(client), stock: new AlertingStockLedger(new PrismaCommerceCatalog(client, clock), stockAlertsFor(client)), auditLog: new PrismaAuditLog(client), clock };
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
  lowStockThreshold: readLowStockThreshold,
};

// --- Storefront: shell, store, home (lots 7, 8, 11) -----------------------------------------------
// Other modules plug their implementation here, in place of the interim ones:
// - `contentAvailability`: what exists on the storefront (an active campaign for the "Soldes" menu entry, published
//   awards, partners and displayable ambassadors), read from the public ports of campaigns, rewards, partners and
//   ambassadors (resolved at call time: those modules are wired further down).
const mediaLookup = new MediaLibraryLookup(media.library);
mediaUsageSources.push(new PrismaContentMediaUsage(prisma));

const contentAvailability: ContentAvailability = {
  facts: async () => {
    const [activeCampaigns, awardsPublished, partnersPublished, displayableAmbassadors] = await Promise.all([
      campaigns.showcase.active(),
      rewards.published.hasAwards(),
      partners.published.hasPagePartners(),
      ambassadors.published.list(),
    ]);
    return { campaignActive: activeCampaigns.length > 0, awardsPublished, partnersPublished, ambassadorsDisplayable: displayableAmbassadors.length > 0 };
  },
  // `/soldes` is the campaign of highest priority, the others have their own address.
  campaignAnnouncements: async () =>
    (await campaigns.showcase.active()).flatMap((campaign, index) =>
      campaign.showInAnnouncementBar && campaign.announcementText.trim() !== ""
        ? [{ id: `campaign-${campaign.id}`, text: campaign.announcementText, link: index === 0 ? "/soldes" : `/soldes/${campaign.slug}` }]
        : [],
    ),
};
// "Porté par" of the product modal: displayable ambassadors only (consent checked by the ambassadors module).
const wornBy: WornByReader = {
  wornBy: async (productId) => {
    const wearing = await ambassadors.published.wearingProduct(productId);
    const portraits = await mediaLookup.viewsOf(wearing.flatMap((ambassador) => (ambassador.portraitId ? [ambassador.portraitId] : [])));
    const portraitsById = new Map(portraits.map((portrait) => [portrait.id, portrait]));
    return wearing.map((ambassador) => ({
      name: ambassador.name,
      href: `/ambassadeurs#${ambassador.slug}`,
      portrait: ambassador.portraitId ? (portraitsById.get(ambassador.portraitId) ?? null) : null,
    }));
  },
};

const navigationRepository = new PrismaNavigationRepository(prisma);
const homeRepository = new PrismaHomeRepository(prisma);
const popularSearchRepository = new PrismaPopularSearchRepository(prisma);

const storefrontContent = new StorefrontContent({ navigation: navigationRepository, home: homeRepository, popularSearches: popularSearchRepository, availability: contentAvailability, media: mediaLookup, clock });
const storefrontQueries = new CachedStorefrontQueries(new PrismaStorefrontQueries(prisma));

function storefrontCatalog(displayPrices: DisplayPricing): StorefrontCatalog {
  return new StorefrontCatalog({
    queries: storefrontQueries,
    // Display price: the only source of amounts for the cards, the modal and the filters.
    pricing: displayPrices,
    media: mediaLookup,
    clock,
    lowStockThreshold: readLowStockThreshold,
    featured: () => homeRepository.settings("featured"),
    wornBy,
  });
}

export const storefront = {
  content: new CachedStorefrontContent(storefrontContent),
  catalog: storefrontCatalog(pricing.display),
  // Signed previews only (decision of 17 Dec 2026): never cached, whatever the status or the period of the item.
  preview: {
    slide: (id: string) => storefrontContent.previewSlide(id),
    banner: (id: string) => storefrontContent.previewBanner(id),
    // The Store read of a campaign preview, priced by the preview's own rules (`campaigns.landingPreview`).
    catalogPricedBy: storefrontCatalog,
  },
  media: mediaLookup,
};

// Administration of menus, footer and home (docs/back-office/06 §3, 07 §4). Writes run in one transaction with their journal entry.
export const contentAdmin = {
  navigation: navigationRepository,
  home: homeRepository,
  popularSearches: popularSearchRepository,
  popularSearchWrite: <T>(work: (admin: PopularSearchAdmin) => Promise<T>): Promise<T> =>
    unitOfWork.run((client) => work(new PopularSearchAdmin(new PrismaPopularSearchRepository(client), new PrismaAuditLog(client)))),
  navigationWrite: <T>(work: (admin: NavigationAdmin) => Promise<T>): Promise<T> =>
    unitOfWork.run((client) => work(new NavigationAdmin(new PrismaNavigationRepository(client), new PrismaAuditLog(client)))),
  homeWrite: <T>(work: (admin: HomeAdmin) => Promise<T>): Promise<T> =>
    unitOfWork.run((client) => work(new HomeAdmin(new PrismaHomeRepository(client), new PrismaAuditLog(client), new PrismaMediaRepository(client)))),
};

export const audit = {
  log: auditLog,
  search: new SearchAuditLog({ queries: auditQueries, directory: auditActors }),
  exportCsv: new ExportAuditLog({ queries: auditQueries, directory: auditActors, labels: getMessages().admin.audit.csvColumns }),
};

// --- Module contact (lot 12) ----------------------------------------------------------------------
const contactNotifier = new EmailContactNotifier(mailer, async () => (await settingsReader.get("notifications")).messageEmails, appUrl);
// Messages per address and per window; the limit is configurable (the E2E tests share one address).
const CONTACT_RATE_LIMIT = { max: Number(process.env.CONTACT_RATE_LIMIT_MAX ?? 5), windowMinutes: 10 };

export const contact = {
  // Public port: number of messages the team has not processed yet (dashboard card, admin top-bar counter).
  inbox: new PrismaContactMessageRepository(prisma) as ContactInboxCounter,
  reader: new ContactMessageAdmin({ messages: new PrismaContactMessageRepository(prisma), auditLog, clock }),
  // The message and its journal entry are recorded in one transaction; the team is notified after it, never inside it.
  async submit(input: SubmitContactMessageInput): Promise<SubmitContactMessageResult> {
    const result = await unitOfWork.run((client) =>
      new SubmitContactMessage({
        messages: new PrismaContactMessageRepository(client),
        auditLog: new PrismaAuditLog(client),
        clock,
        whatsAppNumber: async () => (await settingsReader.get("whatsapp")).number,
        rateLimit: CONTACT_RATE_LIMIT,
      }).execute(input),
    );
    if (result.created && result.message) {
      await contactNotifier.notifyNewMessage(result.message).catch((error: unknown) => logger.error({ err: error }, "contact notification failed"));
    }
    return result;
  },
  admin: <T>(work: (admin: ContactMessageAdmin) => Promise<T>, options?: TransactionOptions): Promise<T> =>
    unitOfWork.run((client) => work(new ContactMessageAdmin({ messages: new PrismaContactMessageRepository(client), auditLog: new PrismaAuditLog(client), clock })), options),
};

// --- Content pages (lot 12) -----------------------------------------------------------------------
mediaUsageSources.push(new PrismaPageMediaUsage(prisma));

export const pages = {
  // Public port: published content only (storefront, menus).
  published: new PrismaPublishedPages(prisma) as PublishedPages,
  queries: new PrismaPageRepository(prisma) as PageRepository,
  // Draft or saved version of a page, for the signed preview link only (BO-03.5).
  preview: new PagePreviewReader({ pages: new PrismaPageRepository(prisma) }),
  // Names of the authors of the versions (the journal and the versions only store identifiers).
  authors: auditActors,
  // Every write runs in one transaction with its journal entry.
  admin: <T>(work: (admin: PageAdmin) => Promise<T>, options?: TransactionOptions): Promise<T> =>
    unitOfWork.run((client) => work(new PageAdmin({ pages: new PrismaPageRepository(client), auditLog: new PrismaAuditLog(client), clock, media: new PrismaMediaRepository(client), slugRedirects: slugRedirectsFor(client) })), options),
};

mediaUsageSources.push(new PrismaSettingsMediaUsage(prisma));

// --- Module seo (lot 13a) --------------------------------------------------------------------------
// Every module that owns public pages contributes its published contents to the sitemap.
const sitemapSources: SitemapSource[] = [new PrismaCatalogSitemapSource(prisma, clock), new PrismaPageSitemapSource(prisma), new CampaignSitemapSource(campaigns.showcase)];

export const seo = {
  // Photo of the generated share card: the picture cropped around its focal point (media module, public port).
  shareCardPhoto: (mediaId: string, size: { width: number; height: number }) => mediaVisuals.renderFromDerivative(mediaId, size),
  sitemap: () => buildSitemap(sitemapSources),
  robots: async () => buildRobots({ origin: new URL(appUrl).origin, allowIndexing: effectiveIndexing((await settingsReader.get("seo")).allowIndexing, process.env) }),
  // Public port: the entry point answers an old address with a 301 to the current one.
  redirects: new StoredRedirectResolver(new PrismaRedirectRepository(prisma)) as RedirectResolver,
  listRedirects: () => new PrismaRedirectRepository(prisma).list(),
  // Every redirect write runs in one transaction with its journal entry.
  redirectAdmin: <T>(work: (admin: RedirectAdmin) => Promise<T>): Promise<T> =>
    unitOfWork.run((client) => {
      const redirects = new PrismaRedirectRepository(client);
      return work(new RedirectAdmin({ redirects, book: new RedirectBook(redirects), auditLog: new PrismaAuditLog(client) }));
    }),
};

// --- Partners (lot 12) -----------------------------------------------------------------------------
mediaUsageSources.push(new PrismaPartnerMediaUsage(prisma));

export const partners = {
  // Public port: published partners inside their dates (page, home block, menus).
  published: new StoredPublishedPartners(new PrismaPartnerRepository(prisma), clock) as PublishedPartners,
  queries: new PrismaPartnerRepository(prisma) as PartnerRepository,
  admin: <T>(work: (admin: PartnerAdmin) => Promise<T>, options?: TransactionOptions): Promise<T> =>
    unitOfWork.run((client) => work(new PartnerAdmin({ partners: new PrismaPartnerRepository(client), auditLog: new PrismaAuditLog(client), media: new PrismaMediaRepository(client) })), options),
};

// --- Ambassadors (lot 12) ---------------------------------------------------------------------------
mediaUsageSources.push(new PrismaAmbassadorMediaUsage(prisma));
const productDirectory = new PrismaProductDirectory(prisma) as ProductDirectory;
const storedAmbassadors = new StoredPublishedAmbassadors(new PrismaAmbassadorRepository(prisma));

export const ambassadors = {
  // Public ports: the consent rule is applied inside (page, home block, "Porté par" slot of the product modal).
  published: storedAmbassadors as PublishedAmbassadors,
  // Dashboard alert: rights ending within N days.
  queries: new PrismaAmbassadorRepository(prisma) as AmbassadorRepository,
  products: productDirectory,
  admin: <T>(work: (admin: AmbassadorAdmin) => Promise<T>, options?: TransactionOptions): Promise<T> =>
    unitOfWork.run((client) =>
      work(new AmbassadorAdmin({ ambassadors: new PrismaAmbassadorRepository(client), products: new PrismaProductDirectory(client), auditLog: new PrismaAuditLog(client), media: new PrismaMediaRepository(client) })),
    options),
};

// --- Rewards (lot 12) -------------------------------------------------------------------------------
mediaUsageSources.push(new PrismaAwardMediaUsage(prisma));

export const rewards = {
  // Public port: published awards (page, home block).
  published: new StoredPublishedAwards(new PrismaAwardRepository(prisma)) as PublishedAwards,
  queries: new PrismaAwardRepository(prisma) as AwardRepository,
  products: productDirectory,
  admin: <T>(work: (admin: AwardAdmin) => Promise<T>, options?: TransactionOptions): Promise<T> =>
    unitOfWork.run((client) => work(new AwardAdmin({ awards: new PrismaAwardRepository(client), products: new PrismaProductDirectory(client), auditLog: new PrismaAuditLog(client), media: new PrismaMediaRepository(client) })), options),
};

// --- Social networks and sharing (lot 13b) ----------------------------------------------------------
mediaUsageSources.push(new PrismaSocialMediaUsage(prisma));
const mediaVisuals: MediaVisuals = new RenderMediaVisual({ repository: mediaRepository, storage: mediaStorage, images: new SharpImageProcessor() });
const socialStats = new SocialStatsService({ events: new PrismaSocialEventRepository(prisma), orders: { bySource: (range) => orders.queries.countBySource(range) } });

// Prefilling of a publication from a product, a campaign or a page, through the public ports of their modules.
const publishableContents = new PublicPortsContents({
  product: async (id) => (await productDirectory.byIds([id]))[0] ?? null,
  price: async (productId) => (await displayPricing.pricesFor([{ productId }]))[0] ?? null,
  campaign: async (id) => {
    const campaign = await campaignRepository.findById(id);
    if (!campaign) return null;
    const status = campaignStatus(campaign, clock.now());
    return { id: campaign.id, name: campaign.name, slug: campaign.slug, imageId: campaign.bannerId ?? campaign.seoImageId, running: status === "active" || status === "scheduled" };
  },
  page: async (id) => {
    const page = await new PrismaPageRepository(prisma).findById(id);
    return page ? { id: page.id, title: page.draft.title, slug: page.slug, imageId: page.draft.bannerId ?? page.draft.seoImageId, published: page.status === "published" } : null;
  },
});

export const social = {
  draftFromContent: new DraftFromContent({
    contents: publishableContents,
    settings: { get: () => new PrismaShareSettingsRepository(prisma).get() },
    origin: new URL(appUrl).origin,
    insteadOf: getMessages().social.storefront.share.insteadOf,
  }),
  // Public port (cached, tag "social"): accounts with an address and the share settings.
  published: new CachedPublishedSocial(new StoredPublishedSocial(new PrismaSocialAccountRepository(prisma), new PrismaShareSettingsRepository(prisma))) as PublishedSocial,
  // Uncached reads for the admin screens.
  accounts: new PrismaSocialAccountRepository(prisma),
  settings: new PrismaShareSettingsRepository(prisma),
  posts: new PrismaSocialPostRepository(prisma),
  stats: socialStats,
  products: productDirectory,
  visuals: mediaVisuals,
  admin: <T>(work: (admin: SocialAdmin) => Promise<T>): Promise<T> =>
    unitOfWork.run((client) =>
      work(
        new SocialAdmin({
          accounts: new PrismaSocialAccountRepository(client),
          settings: new PrismaShareSettingsRepository(client),
          posts: new PrismaSocialPostRepository(client),
          auditLog: new PrismaAuditLog(client),
          media: new PrismaMediaRepository(client),
        }),
      ),
    ),
};

// --- Trash of the administration (BO-03.4) ------------------------------------------------------------
// Each module exposes its own `TrashBin` (public port); this is the only place that knows them all. A kind belongs to
// one permission (docs/back-office/02): reading the trash shows the kinds the person can read, restoring one needs the
// right to manage it. `refresh` is the module's own constant, the one its actions use, so that a restored item shows
// up where a saved one does. The policy itself is `TrashRegistry`.
function trashModule(kinds: Record<string, PermissionKey>, refresh: RefreshTargets, bin: (client: TransactionClient) => TrashBin): TrashModule<PermissionKey> {
  return {
    kinds,
    refresh,
    list: () => bin(prisma).list(),
    // One transaction per restoration, with its journal entry.
    restore: (actor, kind, id) => unitOfWork.run((client) => bin(client).restore(actor, kind, id)),
  };
}

export const adminTrash = new TrashRegistry<PermissionKey>([
  trashModule({ product: "products", series: "series", brand: "series", category: "categories", categoryType: "categories" }, CATALOG_REFRESH, (client) => new CatalogTrashAdmin({ trash: new PrismaCatalogTrashBin(client), auditLog: new PrismaAuditLog(client) })),
  trashModule({ campaign: "campaigns" }, CAMPAIGNS_REFRESH, (client) =>
    campaignTrashBin({ store: new PrismaCampaignTrashStore(client), auditLog: new PrismaAuditLog(client), media: new PrismaMediaRepository(client), catalog: new PrismaCommerceCatalog(client, clock) }),
  ),
  trashModule({ deliveryZone: "delivery" }, DELIVERY_REFRESH, (client) => deliveryTrashBin({ store: new PrismaDeliveryTrashStore(client), auditLog: new PrismaAuditLog(client) })),
  trashModule({ page: "pages" }, PAGES_REFRESH, (client) => pageTrashBin({ store: new PrismaPageTrashStore(client), auditLog: new PrismaAuditLog(client) })),
  trashModule({ partner: "partners" }, PARTNERS_REFRESH, (client) => partnerTrashBin({ store: new PrismaPartnerTrashStore(client), auditLog: new PrismaAuditLog(client), media: new PrismaMediaRepository(client) })),
  trashModule({ ambassador: "ambassadors" }, AMBASSADORS_REFRESH, (client) =>
    ambassadorTrashBin({ store: new PrismaAmbassadorTrashStore(client), auditLog: new PrismaAuditLog(client), media: new PrismaMediaRepository(client), products: new PrismaProductDirectory(client) }),
  ),
  trashModule({ award: "rewards" }, REWARDS_REFRESH, (client) =>
    awardTrashBin({ store: new PrismaAwardTrashStore(client), auditLog: new PrismaAuditLog(client), media: new PrismaMediaRepository(client), products: new PrismaProductDirectory(client), awards: new PrismaAwardRepository(client) }),
  ),
]);

// --- Scheduled tasks (lot 14, docs/commun/01 §7) -----------------------------------------------------
// One service per task, each behind its own /api/cron/<task> route (secret CRON_SECRET). The retention durations
// are the `retention` group of the settings (decision D12), read at each run. Every deletion runs in its own
// transaction with its own journal entry, so a failure leaves the other tasks and their trace intact.
const retentionSettings = () => settingsReader.get("retention");
const orphanMedia = new PurgeOrphanMedia({
  transaction: mediaDependencies.transaction,
  lifecycle: new PrismaMediaLifecycle(prisma),
  storage: mediaStorage,
  usageSources: mediaUsageSources,
  clock,
  orphanMediaDays: async () => (await retentionSettings()).orphanMediaDays,
});

// A trash source and its journal entry commit together.
function journaledTrashSource(build: (client: TransactionClient) => TrashSource): TrashSource {
  const name = build(prisma).name;
  return {
    name,
    purgeDeletedBefore: (cutoff) =>
      unitOfWork.run(async (client) => {
        const result = await build(client).purgeDeletedBefore(cutoff);
        if (result.purged > 0) await new PrismaAuditLog(client).record({ userId: null, action: "trash.purged", module: name, after: { purged: result.purged, trashedBefore: cutoff.toISOString() } });
        return result;
      }),
  };
}

export const scheduledTasks = {
  purgeOrders: {
    execute: () =>
      unitOfWork.run(async (client) =>
        new PurgeOldOrders({
          retention: new PrismaOrderRetention(client),
          auditLog: new PrismaAuditLog(client),
          clock,
          retentionMonths: async () => (await retentionSettings()).ordersMonths,
        }).execute(),
      ),
  },
  purgeContactMessages: {
    execute: () =>
      unitOfWork.run((client) =>
        new PurgeOldContactMessages({
          retention: new PrismaContactMessageRetention(client),
          auditLog: new PrismaAuditLog(client),
          clock,
          retentionMonths: async () => (await retentionSettings()).contactMessagesMonths,
        }).execute(),
      ),
  },
  purgeAuditLog: {
    execute: () =>
      unitOfWork.run((client) =>
        new PurgeAuditLog({ retention: new PrismaAuditRetention(client), auditLog: new PrismaAuditLog(client), clock, retentionMonths: async () => (await retentionSettings()).auditMonths }).execute(),
      ),
  },
  purgeReadNotifications: new PurgeReadNotifications({
    notifications: new PrismaNotificationRepository(prisma),
    clock,
    readNotificationsDays: async () => (await retentionSettings()).readNotificationsDays,
  }),
  purgeExpiredCredentials: new PurgeExpiredCredentials({ retention: new PrismaCredentialRetention(prisma), clock, idleTimeoutMinutes }),
  // Trash of every module, then the media those items referenced.
  purgeTrash: new PurgeTrash({
    sources: [
      journaledTrashSource((client) => new PrismaCatalogTrash(client, campaignCatalogReferences(client))),
      journaledTrashSource((client) => new PrismaCampaignTrash(client)),
      journaledTrashSource((client) => new PrismaDeliveryTrash(client)),
      journaledTrashSource((client) => new PrismaPageTrash(client)),
      journaledTrashSource((client) => new PrismaPartnerTrash(client)),
      journaledTrashSource((client) => new PrismaAmbassadorTrash(client)),
      journaledTrashSource((client) => new PrismaAwardTrash(client)),
    ],
    orphanMedia,
    clock,
    trashDays: async () => (await retentionSettings()).trashDays,
    onError: (step, error) => logger.error({ task: "trash", step, err: error }, "trash purge step failed"),
  }),
};

// A missing or short secret leaves every scheduled task refused: say so at start-up rather than at the first 401.
const cronProblem = cronSecretProblem(process.env.CRON_SECRET);
if (cronProblem) logger.warn({ problem: cronProblem, minLength: CRON_SECRET_MIN_LENGTH }, "CRON_SECRET is missing or too short: the scheduled tasks refuse every call");

// --- Supervision (lot 14) ---------------------------------------------------------------------------
const databaseProbe = new PrismaDatabaseProbe(prisma);
export const health = { check: () => checkHealth({ database: () => databaseProbe.ping() }) };

type UseCase<I, O> = { execute(input: I): Promise<O> };
type TransactionClient = Parameters<Parameters<PrismaUnitOfWork["run"]>[0]>[0];

function transactional<I, O>(build: (client: TransactionClient) => UseCase<I, O>, options?: TransactionOptions): UseCase<I, O> {
  return { execute: (input) => unitOfWork.run((client) => build(client).execute(input), options) };
}

export async function disconnect(): Promise<void> {
  await prisma.$disconnect();
}
