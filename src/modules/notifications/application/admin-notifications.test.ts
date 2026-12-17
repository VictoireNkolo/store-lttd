import { beforeEach, describe, expect, it } from "vitest";
import { FakeTeamDirectory, InMemoryNotificationRepository } from "../testing/in-memory-notifications";
import { AdminInbox, NotifyAdmins, PurgeReadNotifications } from "./admin-notifications";

const NOW = new Date("2026-12-17T10:00:00Z");
const DAY_MS = 86_400_000;
const lowStock = (subjectKey = "variant-1") => ({ kind: "stock.lowStock", permission: "stock" as const, subjectKey, data: { product: "Chemise", sku: "LTDD-001-NOIR-M", stock: 1 }, href: "/admin/produits/p1" });

describe("admin notification centre (decision of 17 Dec 2026)", () => {
  let repository: InMemoryNotificationRepository;
  let notify: NotifyAdmins;
  let inbox: AdminInbox;

  beforeEach(() => {
    repository = new InMemoryNotificationRepository(() => NOW);
    notify = new NotifyAdmins({ notifications: repository, team: new FakeTeamDirectory({ stock: ["sa", "gc"], orders: ["gc"] }) });
    inbox = new AdminInbox({ notifications: repository, clock: { now: () => NOW } });
  });

  it("[BO-09.9] notifies every user whose role reads the module concerned, and no one else", async () => {
    await notify.notify(lowStock());

    expect(repository.rows.map((row) => row.userId).sort()).toEqual(["gc", "sa"]);
    expect(await inbox.unreadCount("sa", ["stock"])).toBe(1);
    expect(await inbox.unreadCount("ed", ["stock"])).toBe(0);
  });

  it("[BO-09.9] keeps one unread notification per subject and kind, and notifies again once it was read", async () => {
    await notify.notify(lowStock());
    await notify.notify(lowStock());
    await notify.notify({ ...lowStock(), kind: "stock.soldOut" });
    expect(await inbox.unreadCount("sa", ["stock"])).toBe(2);

    await inbox.markAllRead("sa", ["stock"]);
    await notify.notify(lowStock());
    expect(await inbox.unreadCount("sa", ["stock"])).toBe(1);
  });

  it("[BO-09.9] lists the latest notifications of the user, the newest first, only for the modules the role still reads", async () => {
    await notify.notify(lowStock("variant-1"));
    await notify.notify({ ...lowStock("order-1"), kind: "orders.other", permission: "orders" });

    expect((await inbox.latest("gc", ["stock"])).map((item) => item.subjectKey)).toEqual(["variant-1"]);
    expect((await inbox.latest("gc", ["stock", "orders"])).length).toBe(2);
  });

  it("[BO-09.9] marks one notification as read for its owner only, and returns where it leads", async () => {
    await notify.notify(lowStock());
    const [mine] = await inbox.latest("sa", ["stock"]);

    expect(await inbox.markRead("gc", ["stock"], mine!.id)).toBeNull();
    expect(await inbox.unreadCount("sa", ["stock"])).toBe(1);

    expect(await inbox.markRead("sa", ["stock"], mine!.id)).toBe("/admin/produits/p1");
    expect(await inbox.unreadCount("sa", ["stock"])).toBe(0);
    expect(await inbox.unreadCount("gc", ["stock"])).toBe(1);
  });

  it("[BO-09.9] never marks a notification of a module the role no longer reads", async () => {
    await notify.notify({ ...lowStock("order-1"), kind: "orders.other", permission: "orders" });
    const [orderNotification] = await inbox.latest("gc", ["orders"]);

    expect(await inbox.markRead("gc", ["stock"], orderNotification!.id)).toBeNull();
    expect(await inbox.markAllRead("gc", ["stock"])).toBe(0);
    expect(await inbox.unreadCount("gc", ["orders"])).toBe(1);
  });

  it("[BO-09.9] marks all the notifications of a user as read", async () => {
    await notify.notify(lowStock("variant-1"));
    await notify.notify(lowStock("variant-2"));

    expect(await inbox.markAllRead("sa", ["stock"])).toBe(2);
    expect(await inbox.unreadCount("sa", ["stock"])).toBe(0);
    expect(await inbox.unreadCount("gc", ["stock"])).toBe(2);
  });

  it("deletes the read notifications older than the retention delay, never the unread ones", async () => {
    await notify.notify(lowStock("variant-1"));
    await notify.notify(lowStock("variant-2"));
    await new AdminInbox({ notifications: repository, clock: { now: () => new Date(NOW.getTime() - 40 * DAY_MS) } }).markRead("sa", ["stock"], repository.rows[0]!.id);
    await inbox.markRead("sa", ["stock"], repository.rows[2]!.id);

    const purge = new PurgeReadNotifications({ notifications: repository, clock: { now: () => NOW }, readNotificationsDays: async () => 30 });

    expect(await purge.execute()).toEqual({ deleted: 1 });
    expect(repository.rows).toHaveLength(3);
    expect(repository.rows.filter((row) => row.readAt === null)).toHaveLength(2);
  });
});
