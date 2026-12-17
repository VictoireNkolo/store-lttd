"use client";

import { ExternalLink, LogOut, Menu, Moon, Sun, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useTheme } from "@/shared/contexts/theme-context";
import { LeaveGuardProvider } from "@/shared/contexts/leave-guard-context";
import { ToastProvider } from "@/shared/contexts/toast-context";
import { getMessages } from "@/shared/i18n/messages";
import { BrandLogo } from "@/shared/ui/brand-logo";
import { cn } from "@/shared/ui/cn";
import { logOutAction } from "../in/next/auth-actions";
import { AdminIcon } from "./admin-icons";
import { SessionTimeoutWarning } from "./session-timeout-warning";

export type FrameNavItem = { id: string; href: string; icon: string; label: string; count?: number };
export type FrameNavGroup = { id: string; label: string; items: FrameNavItem[] };

type AdminFrameProps = {
  groups: FrameNavGroup[];
  user: { name: string; roleName: string };
  idleTimeoutMinutes: number;
  // Notification centre of the top bar, rendered by the server (another module).
  notifications?: ReactNode;
  children: ReactNode;
};

function isActive(pathname: string, href: string): boolean {
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function AdminFrameContent({ groups, user, idleTimeoutMinutes, notifications, children }: AdminFrameProps) {
  const text = getMessages().admin;
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Orders to confirm, shown in the top bar (docs/back-office/03 §2).
  const ordersCounter = groups.flatMap((group) => group.items).find((item) => item.id === "orders");
  const messagesCounter = groups.flatMap((group) => group.items).find((item) => item.id === "messages");
  const current = groups.flatMap((group) => group.items.map((item) => ({ group, item }))).find(({ item }) => isActive(pathname, item.href));

  useEffect(() => setDrawerOpen(false), [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setDrawerOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  return (
    <div className="min-h-screen bg-bg lg:grid lg:grid-cols-admin">
      {drawerOpen ? (
        <button type="button" aria-label={text.shell.closeMenu} className="fixed inset-0 z-40 bg-ltdd-noir/70 lg:hidden" onClick={() => setDrawerOpen(false)} />
      ) : null}

      <aside
        id="admin-sidebar"
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-border bg-surface transition-transform duration-200 lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:w-auto lg:translate-x-0",
          drawerOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between gap-2 border-b border-border p-4">
          <Link href="/admin" className="flex items-center gap-3">
            <BrandLogo alt="LTDD" className="w-16" />
            <span className="font-heading text-caption font-extrabold uppercase tracking-widest text-muted">{text.shell.brand}</span>
          </Link>
          <button type="button" className="grid size-11 place-items-center rounded-m text-muted hover:bg-surface-2 lg:hidden" aria-label={text.shell.closeMenu} onClick={() => setDrawerOpen(false)}>
            <X size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
        <nav aria-label={text.shell.mainNavigation} className="flex-1 overflow-y-auto px-2 py-3">
          {groups.map((group) => (
            <div key={group.id} className="mb-3">
              {group.label ? (
                <p className="px-3 pb-1 pt-2 font-heading text-caption font-extrabold uppercase tracking-widest text-disabled">{group.label}</p>
              ) : null}
              <ul>
                {group.items.map((item) => {
                  const active = isActive(pathname, item.href);
                  return (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex min-h-11 items-center gap-3 rounded-m px-3 text-small font-medium text-muted transition-colors hover:bg-surface-2 hover:text-text",
                          active && "bg-surface-2 font-semibold text-text shadow-nav-active",
                        )}
                      >
                        <AdminIcon name={item.icon} />
                        {item.label}
                        {item.count ? (
                          <span className="ml-auto rounded-pill bg-primary px-2 font-heading text-caption font-bold text-on-primary">
                            {item.count}
                            <span className="sr-only"> {getMessages().commerce.admin.toHandle}</span>
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className="border-t border-border p-4">
          <span aria-hidden="true" className="block h-1 w-12 bg-tricolore" />
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex min-h-16 items-center gap-1 border-b border-border bg-bg px-4 sm:gap-3 md:px-6">
          <button
            type="button"
            className="grid size-11 place-items-center rounded-m text-muted hover:bg-surface-2 lg:hidden"
            aria-label={text.shell.openMenu}
            aria-expanded={drawerOpen}
            aria-controls="admin-sidebar"
            onClick={() => setDrawerOpen(true)}
          >
            <Menu size={24} strokeWidth={2} aria-hidden="true" />
          </button>
          <div className="min-w-0 flex-1">
            {current?.group.label ? <p className="font-heading text-caption font-bold uppercase tracking-widest text-muted">{current.group.label}</p> : null}
            <p className="truncate font-heading text-body font-extrabold">{current?.item.label ?? text.shell.brand}</p>
          </div>
          {ordersCounter?.count ? (
            <Link href={ordersCounter.href} className="inline-flex min-h-11 items-center gap-2 rounded-m px-2 text-small font-semibold hover:bg-surface-2 md:px-3" data-testid="orders-counter">
              <AdminIcon name={ordersCounter.icon} />
              <span className="rounded-pill bg-primary px-2 font-heading text-caption font-bold text-on-primary">{ordersCounter.count}</span>
              <span className="sr-only">{getMessages().commerce.admin.topBarOrders.replace("{count}", String(ordersCounter.count))}</span>
            </Link>
          ) : null}
          {messagesCounter?.count ? (
            <Link href={messagesCounter.href} className="inline-flex min-h-11 items-center gap-2 rounded-m px-2 text-small font-semibold hover:bg-surface-2 md:px-3" data-testid="messages-counter">
              <AdminIcon name={messagesCounter.icon} />
              <span className="rounded-pill bg-primary px-2 font-heading text-caption font-bold text-on-primary">{messagesCounter.count}</span>
              <span className="sr-only">{getMessages().adminShell.messagesCounter.replace("{count}", String(messagesCounter.count))}</span>
            </Link>
          ) : null}
          <a href="/" target="_blank" rel="noopener" className="hidden min-h-11 items-center gap-2 rounded-m px-3 text-small text-muted hover:bg-surface-2 hover:text-text md:inline-flex">
            <ExternalLink size={20} strokeWidth={2} aria-hidden="true" />
            {text.shell.viewStore}
            <span className="sr-only">{text.shell.newTab}</span>
          </a>
          {notifications}
          <button
            type="button"
            onClick={toggleTheme}
            className="grid size-11 place-items-center rounded-m text-muted hover:bg-surface-2 hover:text-text"
            aria-label={theme === "dark" ? text.shell.lightTheme : text.shell.darkTheme}
          >
            {theme === "dark" ? <Sun size={20} strokeWidth={2} aria-hidden="true" /> : <Moon size={20} strokeWidth={2} aria-hidden="true" />}
          </button>
          <div className="hidden items-center gap-2 sm:flex">
            <span aria-hidden="true" className="grid size-11 place-items-center rounded-pill bg-surface-2 font-heading text-caption font-bold">
              {initials(user.name)}
            </span>
            <span className="flex flex-col leading-tight">
              <span className="text-small font-semibold">{user.name}</span>
              <span className="text-caption text-muted">{user.roleName}</span>
            </span>
          </div>
          <form action={logOutAction}>
            <button type="submit" className="inline-flex min-h-11 items-center gap-2 rounded-m px-3 text-small text-muted hover:bg-surface-2 hover:text-text">
              <LogOut size={20} strokeWidth={2} aria-hidden="true" />
              <span className="hidden md:inline">{text.auth.logout}</span>
              <span className="sr-only md:hidden">{text.auth.logout}</span>
            </button>
          </form>
        </header>
        <main id="contenu" className="min-w-0 flex-1 px-4 py-5 md:px-6">
          {children}
        </main>
      </div>

      <SessionTimeoutWarning idleTimeoutMinutes={idleTimeoutMinutes} />
    </div>
  );
}

export function AdminFrame(props: AdminFrameProps) {
  return (
    <ToastProvider>
      <LeaveGuardProvider>
        <AdminFrameContent {...props} />
      </LeaveGuardProvider>
    </ToastProvider>
  );
}
