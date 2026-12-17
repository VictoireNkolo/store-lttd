import { MessageCircle, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { campaigns, commerceDashboard, contact, dashboardShell, orders, settings } from "@/composition-root";
import { StockQuickEdit } from "@/modules/catalog/adapters/ui/stock-quick-edit";
import { ORDER_STATUS_TONES, relativeTime } from "@/modules/orders/adapters/ui/order-format";
import { ORDER_STATUSES } from "@/modules/orders/application/order";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can, isSuperAdminRole } from "@/modules/identity/application/permissions";
import { StorefrontSwitch } from "@/modules/settings/adapters/ui/storefront-switch";
import { getMessages } from "@/shared/i18n/messages";
import type { WatchCode } from "@/shared/kernel/dashboard-watch";
import { BUSINESS_TIME_ZONE } from "@/shared/kernel/clock";
import { fcfa, formatPrice } from "@/shared/kernel/money";
import { buttonClasses } from "@/shared/ui/button";
import { cn } from "@/shared/ui/cn";
import { CountUp } from "@/shared/ui/count-up";
import { StatusBadge } from "@/shared/ui/status-badge";

export const metadata: Metadata = { title: getMessages().admin.dashboard.title };

const DAY_MS = 86_400_000;
const EVENING_HOUR = 18;
const STOCK_ALERTS = 8;
const MESSAGES_SHOWN = 4;

// Screen each "À surveiller" item leads to (BO-04 §3).
const WATCH_LINKS: Record<WatchCode | "expiringOrders", string> = {
  draftProducts: "/admin/produits?statut=draft",
  scheduledProducts: "/admin/produits",
  draftPages: "/admin/pages",
  scheduledPosts: "/admin/reseaux",
  failedPosts: "/admin/reseaux",
  consentsToRegularize: "/admin/ambassadeurs",
  soldOutPosts: "/admin/reseaux",
  partnersIncomplete: "/admin/partenaires",
  expiringOrders: "/admin/commandes",
};
const PERIODS = { today: 0, "7d": 7, "30d": 30 } as const;
type Period = keyof typeof PERIODS;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// Midnight of the current day in Africa/Douala (UTC+1 all year).
function doualaDayStart(now: Date): Date {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: BUSINESS_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return new Date(`${day}T00:00:00+01:00`);
}

function Card({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-3 rounded-m border border-border bg-surface p-4", className)}>
      <h2 className="font-heading text-small font-bold uppercase tracking-widest">{title}</h2>
      {children}
    </section>
  );
}

function Kpi({ label, value, kind, sub, href, highlighted }: { label: string; value: number; kind?: "number" | "price"; sub?: string; href?: string; highlighted?: boolean }) {
  const body = (
    <>
      <span className="text-caption font-bold uppercase text-muted">{label}</span>
      <span className="whitespace-nowrap font-heading text-h3 font-black tabular-nums">
        <CountUp value={value} kind={kind} />
      </span>
      {sub ? <span className="text-caption text-muted">{sub}</span> : null}
    </>
  );
  const classes = cn("flex min-w-0 flex-col gap-1 rounded-m border bg-surface p-4", highlighted ? "border-primary" : "border-border", href && "hover:bg-surface-2");
  return href ? (
    <Link href={href} className={classes}>
      {body}
    </Link>
  ) : (
    <div className={classes}>{body}</div>
  );
}

// Dashboard (docs/back-office/04): each block only if the role reads its source module (BO-04.4).
export default async function DashboardPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requireAdminPermission("dashboard", "read");
  const params = await searchParams;
  const messages = getMessages();
  const text = messages.commerce.admin.dashboard;
  const orderText = messages.commerce.admin.orders;
  const period: Period = typeof params.periode === "string" && params.periode in PERIODS ? (params.periode as Period) : "7d";
  const sees = {
    orders: can(actor.permissions, "orders", "read"),
    products: can(actor.permissions, "products", "read"),
    campaigns: can(actor.permissions, "campaigns", "read"),
    editStock: can(actor.permissions, "stock", "manage"),
    messages: can(actor.permissions, "messages", "read"),
    home: can(actor.permissions, "home", "read"),
    storefrontSwitch: isSuperAdminRole(actor.roleCode) && can(actor.permissions, "settings", "manage"),
  };

  const now = new Date();
  const dayStart = doualaDayStart(now);
  const { expirationDays } = await orders.settings.get();
  const [orderFigures, catalogFigures, campaignList] = await Promise.all([
    sees.orders
      ? orders.queries.dashboard({
          dayStart,
          weekStart: new Date(dayStart.getTime() - 6 * DAY_MS),
          periodStart: new Date(dayStart.getTime() - Math.max(0, PERIODS[period] - 1) * DAY_MS),
          topProductsSince: new Date(now.getTime() - 30 * DAY_MS),
          expiringBefore: new Date(now.getTime() - (expirationDays - 1) * DAY_MS),
        })
      : null,
    sees.products ? commerceDashboard.lowStockThreshold().then((threshold) => commerceDashboard.catalog.summary(threshold, STOCK_ALERTS)) : null,
    sees.campaigns ? campaigns.showcase.activeAndUpcoming() : null,
  ]);
  // Contact messages to process come from the module `contact` through its public ports.
  const [messagesToProcess, recentMessages] = sees.messages ? await Promise.all([contact.inbox.toProcessCount(), dashboardShell.inboxPreview.recentToProcess(MESSAGES_SHOWN)]) : [null, []];
  const shellText = getMessages().adminShell.dashboard;
  const glance = sees.home ? await dashboardShell.storefront.glance(now) : null;
  const maintenance = glance || sees.storefrontSwitch ? (await settings.reader.get("maintenance")).active : false;
  const watched: { code: WatchCode | "expiringOrders"; count: number }[] = (
    await Promise.all(dashboardShell.watch.filter((entry) => can(actor.permissions, entry.permission, "read")).map((entry) => entry.source.watch(now)))
  ).flat();
  if (orderFigures && orderFigures.expiringSoon > 0) watched.push({ code: "expiringOrders", count: orderFigures.expiringSoon });
  const dateTime = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: BUSINESS_TIME_ZONE });
  const contactMessagesCard: ReactNode =
    messagesToProcess === null ? null : (
      <Card title={text.messagesTitle}>
        <p className="text-small" data-testid="messages-to-process">
          {messagesToProcess === 0 ? text.messagesNone : text.messagesCount.replace("{count}", String(messagesToProcess))}
        </p>
        {recentMessages.length > 0 ? (
          <ul className="flex flex-col gap-2" data-testid="dashboard-messages">
            {recentMessages.map((message) => (
              <li key={message.id} className="flex flex-col gap-1 border-b border-border pb-2 text-small">
                <span className="flex flex-wrap items-center gap-2">
                  <Link href={`/admin/messages`} className="font-semibold hover:underline">
                    {message.name}
                  </Link>
                  <StatusBadge tone="outline">{message.subject}</StatusBadge>
                </span>
                <span className="truncate text-muted">{message.excerpt}</span>
                <span className="text-caption text-muted">{dateTime.format(message.createdAt)}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <Link href="/admin/messages" className="inline-flex min-h-11 items-center text-small font-semibold underline">
          {text.messagesLink}
        </Link>
      </Card>
    );

  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: BUSINESS_TIME_ZONE, hour: "2-digit", hourCycle: "h23" }).format(now));
  const greeting = (hour >= EVENING_HOUR ? text.greetingEvening : text.greetingMorning).replace("{name}", actor.name.split(" ")[0] ?? actor.name);
  const today = new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeZone: BUSINESS_TIME_ZONE }).format(now);
  const price = (amount: number) => formatPrice(fcfa(amount));

  return (
    <section className="flex flex-col gap-5">
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-h1 uppercase leading-tight">{messages.admin.dashboard.title}</h1>
          <p className="font-heading font-bold">{greeting}</p>
          <p className="text-small text-muted first-letter:uppercase">{today}</p>
        </div>
        <nav aria-label={text.shortcuts} className="flex flex-wrap gap-2">
          {can(actor.permissions, "products", "manage") ? (
            <Link href="/admin/produits/nouveau" className={buttonClasses("outline", "sm")}>
              <Plus size={20} strokeWidth={2} aria-hidden="true" />
              {text.addProduct}
            </Link>
          ) : null}
          {can(actor.permissions, "campaigns", "manage") ? (
            <Link href="/admin/soldes/nouveau" className={buttonClasses("outline", "sm")}>
              <Plus size={20} strokeWidth={2} aria-hidden="true" />
              {text.createCampaign}
            </Link>
          ) : null}
          {can(actor.permissions, "home", "manage") ? (
            <Link href="/admin/accueil?onglet=slides" className={buttonClasses("outline", "sm")}>
              <Plus size={20} strokeWidth={2} aria-hidden="true" />
              {shellText.publishBanner}
            </Link>
          ) : null}
        </nav>
      </header>

      {sees.orders ? (
        <nav aria-label={text.period} className="flex flex-wrap gap-2">
          {(Object.keys(PERIODS) as Period[]).map((key) => (
            <Link key={key} href={`/admin?periode=${key}`} aria-current={key === period ? "true" : undefined} className={cn(buttonClasses(key === period ? "outline" : "ghost", "sm"))}>
              {text.periods[key]}
            </Link>
          ))}
        </nav>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5" data-testid="dashboard-kpis">
        {orderFigures ? (
          <>
            <Kpi label={text.kpis.ordersToday} value={orderFigures.createdToday} sub={text.kpis.ordersWeek.replace("{count}", String(orderFigures.createdLast7Days))} href="/admin/commandes?etat=tous" />
            <Kpi label={text.kpis.toConfirm} value={orderFigures.toConfirm} sub={text.kpis.toConfirmSub} href="/admin/commandes" highlighted={orderFigures.toConfirm > 0} />
            <Kpi label={text.kpis.revenue} value={orderFigures.confirmedRevenue} kind="price" sub={text.kpis.revenueSub} />
          </>
        ) : null}
        {catalogFigures ? (
          <>
            <Kpi label={text.kpis.soldOut} value={catalogFigures.soldOutVariants} sub={text.kpis.lowStock.replace("{count}", String(catalogFigures.lowStockVariants))} href="/admin/produits?stock=faible" />
            <Kpi
              label={text.kpis.published}
              value={catalogFigures.publishedProducts}
              sub={text.kpis.publishedSub.replace("{series}", String(catalogFigures.seriesCount)).replace("{categories}", String(catalogFigures.categoryCount))}
              href="/admin/produits"
            />
          </>
        ) : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {orderFigures ? (
          <Card title={text.toConfirmTitle} className="lg:col-span-2">
            {orderFigures.oldestToConfirm.length === 0 ? (
              <p className="text-small text-muted">{text.toConfirmNone}</p>
            ) : (
              <ol className="flex flex-col gap-2" data-testid="orders-to-confirm">
                {orderFigures.oldestToConfirm.map((order) => (
                  <li key={order.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border pb-2 text-small">
                    <Link href={`/admin/commandes/${order.id}`} className="font-heading font-bold hover:underline">
                      {order.reference}
                    </Link>
                    <span className="min-w-0 flex-1 truncate">{order.customerName}</span>
                    <span>{orderText.itemCount.replace("{count}", String(order.itemCount))}</span>
                    <span className="whitespace-nowrap font-bold tabular-nums">{price(order.total)}</span>
                    <span className="text-muted">{relativeTime(order.createdAt, now)}</span>
                    <a href={`https://wa.me/${order.customerPhone}`} target="_blank" rel="noopener noreferrer" className={buttonClasses("whatsapp", "sm")}>
                      <MessageCircle size={20} strokeWidth={2} aria-hidden="true" />
                      <span className="sr-only md:not-sr-only">{orderText.openWhatsApp}</span>
                    </a>
                  </li>
                ))}
              </ol>
            )}
            <div className="flex flex-col gap-2">
              <h3 className="text-caption font-bold uppercase text-muted">{text.statusSummary}</h3>
              <ul className="flex flex-wrap gap-2">
                {ORDER_STATUSES.map((status) => (
                  <li key={status} className="flex items-center gap-1 text-small">
                    <StatusBadge tone={ORDER_STATUS_TONES[status]}>{orderText.status[status]}</StatusBadge>
                    <span className="tabular-nums">{orderFigures.statusCounts[status]}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Link href="/admin/commandes" className="self-start text-small underline">
              {text.seeAll}
            </Link>
          </Card>
        ) : null}

        {contactMessagesCard}

        {catalogFigures ? (
          <Card title={text.stockTitle}>
            {catalogFigures.alerts.length === 0 ? (
              <p className="text-small text-muted">{text.stockNone}</p>
            ) : (
              <ul className="flex flex-col gap-2" data-testid="stock-alerts">
                {catalogFigures.alerts.map((alert) => (
                  <li key={alert.variantId} className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2 text-small">
                    <Link href={`/admin/produits/${alert.productId}`} className="min-w-0 hover:underline">
                      {alert.productName} <span className="text-muted">· {alert.colorName} · {alert.size}</span>
                    </Link>
                    {sees.editStock ? (
                      <StockQuickEdit
                        productId={alert.productId}
                        variantId={alert.variantId}
                        stock={alert.stock}
                        label={text.stockOf.replace("{name}", alert.productName).replace("{color}", alert.colorName).replace("{size}", alert.size)}
                      />
                    ) : (
                      <span className="font-bold tabular-nums">{alert.stock}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        ) : null}

        {campaignList ? (
          <Card title={text.campaignsTitle}>
            {campaignList.length === 0 ? (
              <p className="text-small text-muted">{text.campaignsNone}</p>
            ) : (
              <ul className="flex flex-col gap-2" data-testid="dashboard-campaigns">
                {campaignList.map((campaign) => (
                  <li key={campaign.id} className="flex flex-col gap-1 border-b border-border pb-2 text-small">
                    <Link href={`/admin/soldes/${campaign.id}`} className="font-semibold hover:underline">
                      {campaign.name}
                    </Link>
                    <span className="flex flex-wrap items-center gap-2 text-muted">
                      <StatusBadge tone={campaign.status === "active" ? "success" : "outline"}>{messages.commerce.admin.campaigns.status[campaign.status]}</StatusBadge>
                      {campaign.status === "active"
                        ? text.endsIn.replace("{relative}", relativeTime(campaign.endsAt, now))
                        : text.startsIn.replace("{relative}", relativeTime(campaign.startsAt, now))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        ) : null}

        {orderFigures ? (
          <Card title={text.topTitle}>
            {orderFigures.topProducts.length === 0 ? (
              <p className="text-small text-muted">{text.topNone}</p>
            ) : (
              <ol className="flex flex-col gap-2">
                {orderFigures.topProducts.map((product) => (
                  <li key={product.productId} className="flex justify-between gap-2 text-small">
                    <span className="min-w-0 truncate">
                      {product.productName} <span className="text-muted">{product.productRef}</span>
                    </span>
                    <span className="whitespace-nowrap tabular-nums">{text.topQuantity.replace("{count}", String(product.quantity))}</span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        ) : null}

        {glance ? (
          <Card title={shellText.storefrontTitle}>
            <ul className="flex flex-col gap-1 text-small" data-testid="storefront-glance">
              <li>{shellText.homeSections.replace("{active}", String(glance.activeSections)).replace("{total}", String(glance.totalSections))}</li>
              <li>{shellText.slides.replace("{count}", String(glance.publishedSlides))}</li>
              <li>{shellText.announcement.replace("{state}", glance.announcementShown ? shellText.announcementOn : shellText.announcementOff)}</li>
              <li>{shellText.maintenance.replace("{state}", maintenance ? shellText.maintenanceOn : shellText.maintenanceOff)}</li>
            </ul>
            <a href="/" target="_blank" rel="noopener" className="inline-flex min-h-11 items-center text-small font-semibold underline">
              {shellText.storefrontOpen}
              <span className="sr-only"> {getMessages().admin.shell.newTab}</span>
            </a>
            {sees.storefrontSwitch ? <StorefrontSwitch offline={maintenance} /> : null}
          </Card>
        ) : null}

        {watched.length > 0 || sees.orders || sees.products ? (
          <Card title={shellText.watchTitle}>
            {watched.length === 0 ? (
              <p className="text-small text-muted">{shellText.watchNothing}</p>
            ) : (
              <ul className="flex flex-col gap-1" data-testid="dashboard-watch">
                {watched.map((item) => (
                  <li key={item.code}>
                    <Link href={WATCH_LINKS[item.code]} className="inline-flex min-h-11 items-center text-small underline">
                      {shellText.watch[item.code].replace("{count}", String(item.count))}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        ) : null}
      </div>
    </section>
  );
}
