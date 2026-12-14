"use client";

import { ChevronDown, Menu, MessageCircle, Search, ShoppingBag, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { SearchPanel } from "@/modules/catalog/adapters/ui/search-panel";
import type { MenuCatalog } from "@/modules/catalog/ports/storefront-views";
import { MediaImage } from "@/modules/media/adapters/ui/media-image";
import { SocialLinks } from "@/modules/social/adapters/ui/social-links";
import type { PublicSocialAccount } from "@/modules/social/ports/published-social";
import { useCart } from "@/shared/contexts/cart-context";
import { getMessages } from "@/shared/i18n/messages";
import { BrandLogo } from "@/shared/ui/brand-logo";
import { cn } from "@/shared/ui/cn";
import { useDialog } from "@/shared/ui/use-dialog";
import type { BannerView } from "../../../application/storefront-content";
import type { MenuNode } from "../../../application/navigation";

type SiteHeaderProps = {
  mainMenu: MenuNode[];
  menuCatalog: MenuCatalog;
  menuBanners: BannerView[];
  whatsappHref: string | null;
  popularSearches: string[];
  socialAccounts: PublicSocialAccount[];
};

const SELECTION_LINKS = [
  { key: "news", href: "/store?selection=nouveautes" },
  { key: "bestSellers", href: "/store?selection=best-sellers" },
  { key: "staffPicks", href: "/store?selection=coups-de-coeur" },
] as const;

function EntryLink({ node, className, onNavigate }: { node: MenuNode; className?: string; onNavigate?: () => void }) {
  const text = getMessages().shell.header;
  if (node.external) {
    return (
      <a href={node.href} target="_blank" rel="noopener noreferrer" className={className} onClick={onNavigate}>
        {node.label}
        <span className="sr-only"> {text.newTab}</span>
      </a>
    );
  }
  return (
    <Link href={node.href} prefetch={false} className={className} onClick={onNavigate}>
      {node.label}
    </Link>
  );
}

// Content of the mega menus: generated from the data (types of categories with "menu", series) and completed by the
// entries the team added under the menu entry (FO-01 §2).
function MegaPanel({ node, menuCatalog, menuBanners, onNavigate }: { node: MenuNode; menuCatalog: MenuCatalog; menuBanners: BannerView[]; onNavigate: () => void }) {
  const text = getMessages().shell.mega;
  const linkClass = "inline-flex min-h-11 items-center hover:underline";

  if (node.targetKind === "series") {
    return (
      <div className="mx-auto grid w-full max-w-container gap-4 px-4 py-5 sm:grid-cols-3 md:px-5 lg:grid-cols-5">
        {menuCatalog.series.map((series) => (
          <Link key={series.slug} href={`/series/${series.slug}`} prefetch={false} onClick={onNavigate} className="flex flex-col gap-2">
            <span className={cn("relative block aspect-4-5 w-full overflow-hidden", series.background === "light" ? "bg-ltdd-blanc" : "bg-ltdd-noir")}>
              {series.visual ? (
                <span className="absolute inset-3 block">
                  <MediaImage media={series.visual} sizes="(min-width: 1024px) 15vw, 30vw" fit="contain" />
                </span>
              ) : null}
            </span>
            <strong className="font-heading text-small uppercase">{series.name}</strong>
          </Link>
        ))}
        <Link href={node.href} prefetch={false} onClick={onNavigate} className={cn(linkClass, "font-bold sm:col-span-3 lg:col-span-5")}>
          {text.allSeries}
        </Link>
      </div>
    );
  }

  if (node.targetKind === "store") {
    return (
      <div className="mx-auto grid w-full max-w-container gap-5 px-4 py-5 md:px-5 lg:grid-cols-4">
        {menuCatalog.columns.map((column) => (
          <div key={column.typeSlug}>
            <p className="font-heading text-caption font-bold uppercase tracking-widest text-muted">{column.typeName}</p>
            <ul>
              {column.categories.map((category) => (
                <li key={category.slug}>
                  <Link href={category.href} prefetch={false} onClick={onNavigate} className={linkClass}>
                    {category.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div className="flex flex-col gap-3">
          <p className="font-heading text-caption font-bold uppercase tracking-widest text-muted">{text.selections}</p>
          <ul>
            {SELECTION_LINKS.map((selection) => (
              <li key={selection.key}>
                <Link href={selection.href} prefetch={false} onClick={onNavigate} className={linkClass}>
                  {text[selection.key]}
                </Link>
              </li>
            ))}
            {node.children.map((child) => (
              <li key={child.id}>
                <EntryLink node={child} className={linkClass} onNavigate={onNavigate} />
              </li>
            ))}
          </ul>
          <Link href={node.href} prefetch={false} onClick={onNavigate} className={cn(linkClass, "font-bold")}>
            {text.allStore}
          </Link>
        </div>
        {menuBanners.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-4 lg:grid-cols-4">
            {menuBanners.map((banner) => (
              <Link key={banner.id} href={banner.link || "/store"} prefetch={false} onClick={onNavigate} className="relative block aspect-16-9 overflow-hidden rounded-s bg-surface-2">
                {banner.image ? <MediaImage media={banner.image} sizes="(min-width: 1024px) 25vw, 50vw" /> : null}
                <span className="absolute inset-x-0 bottom-0 bg-bg p-2 font-heading text-small font-bold uppercase">{banner.title}</span>
              </Link>
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <ul className="mx-auto w-full max-w-container px-4 py-3 md:px-5">
      {node.children.map((child) => (
        <li key={child.id}>
          <EntryLink node={child} className={linkClass} onNavigate={onNavigate} />
        </li>
      ))}
    </ul>
  );
}

const hasPanel = (node: MenuNode) => node.targetKind === "store" || node.targetKind === "series" || node.children.length > 0;

function MobileDrawer({ mainMenu, menuCatalog, socialAccounts, onClose }: { mainMenu: MenuNode[]; menuCatalog: MenuCatalog; socialAccounts: PublicSocialAccount[]; onClose: () => void }) {
  const text = getMessages().shell;
  const container = useRef<HTMLDivElement>(null);
  useDialog(container, onClose);
  const link = "flex min-h-11 items-center text-body";

  return (
    <div className="fixed inset-0 z-50 flex lg:hidden">
      <div ref={container} role="dialog" aria-modal="true" aria-label={text.header.mobileMenu} className="flex size-full max-w-sm flex-col gap-2 overflow-y-auto bg-surface p-4">
        <div className="flex items-center justify-between">
          <p className="font-display text-h3 uppercase">LTDD</p>
          <button type="button" onClick={onClose} aria-label={text.header.closeMenu} className="grid size-11 place-items-center">
            <X size={24} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
        <nav aria-label={text.header.mainNavigation}>
          <ul className="flex flex-col">
            {mainMenu.map((node) => (
              <li key={node.id} className="border-b border-border">
                {hasPanel(node) ? (
                  <details>
                    <summary className="flex min-h-11 cursor-pointer items-center justify-between font-heading font-bold uppercase">{node.label}</summary>
                    <div className="flex flex-col gap-2 pb-3 pl-4">
                      {node.targetKind === "store"
                        ? menuCatalog.columns.map((column) => (
                            <div key={column.typeSlug}>
                              <p className="font-heading text-caption font-bold uppercase tracking-widest text-muted">{column.typeName}</p>
                              {column.categories.map((category) => (
                                <Link key={category.slug} href={category.href} prefetch={false} onClick={onClose} className={link}>
                                  {category.name}
                                </Link>
                              ))}
                            </div>
                          ))
                        : null}
                      {node.targetKind === "series"
                        ? menuCatalog.series.map((series) => (
                            <Link key={series.slug} href={`/series/${series.slug}`} prefetch={false} onClick={onClose} className={link}>
                              {series.name}
                            </Link>
                          ))
                        : null}
                      {node.children.map((child) => (
                        <EntryLink key={child.id} node={child} className={link} onNavigate={onClose} />
                      ))}
                      {node.targetKind === "store" ? (
                        <>
                          {SELECTION_LINKS.map((selection) => (
                            <Link key={selection.key} href={selection.href} prefetch={false} onClick={onClose} className={link}>
                              {text.mega[selection.key]}
                            </Link>
                          ))}
                          <Link href={node.href} prefetch={false} onClick={onClose} className={cn(link, "font-bold")}>
                            {text.mega.allStore}
                          </Link>
                        </>
                      ) : null}
                      {node.targetKind === "series" ? (
                        <Link href={node.href} prefetch={false} onClick={onClose} className={cn(link, "font-bold")}>
                          {text.mega.allSeries}
                        </Link>
                      ) : null}
                    </div>
                  </details>
                ) : (
                  <EntryLink node={node} onNavigate={onClose} className={cn(link, "font-heading font-bold uppercase")} />
                )}
              </li>
            ))}
          </ul>
        </nav>
        <SocialLinks accounts={socialAccounts} className="pt-2" />
      </div>
      <button type="button" className="flex-1 bg-bg opacity-80" onClick={onClose} aria-label={text.header.closeMenu} tabIndex={-1} />
    </div>
  );
}

// Sticky header (FO-01 §2): logo, main menu with mega menus, search, WhatsApp and the cart with its item count.
export function SiteHeader({ mainMenu, menuCatalog, menuBanners, whatsappHref, popularSearches, socialAccounts }: SiteHeaderProps) {
  const text = getMessages().shell.header;
  const cart = useCart();
  const [openId, setOpenId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const triggers = useRef(new Map<string, HTMLButtonElement>());
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Moving the pointer from the entry to its panel must not close it: closing waits a moment.
  const keepOpen = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  };
  const closeSoon = () => {
    keepOpen();
    closeTimer.current = setTimeout(() => setOpenId(null), 150);
  };

  useEffect(() => {
    if (!openId) return;
    const onPointerDown = (event: PointerEvent) => {
      if (header.current && !header.current.contains(event.target as Node)) setOpenId(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [openId]);

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key !== "Escape" || !openId) return;
    event.preventDefault();
    triggers.current.get(openId)?.focus();
    setOpenId(null);
  }

  function closeSearch() {
    setSearchOpen(false);
    searchButton.current?.focus();
  }

  const iconButton = "relative grid size-11 place-items-center rounded-s hover:bg-surface-2";
  const count = cart.ready ? cart.itemCount : 0;
  const opened = mainMenu.find((node) => node.id === openId);

  const nav: ReactNode = (
    <nav aria-label={text.mainNavigation} className="hidden lg:block">
      <ul className="flex items-center gap-2">
        {mainMenu.map((node) =>
          hasPanel(node) ? (
            <li
              key={node.id}
              onPointerEnter={(event) => {
                if (event.pointerType !== "mouse") return;
                keepOpen();
                setOpenId(node.id);
              }}
              onPointerLeave={(event) => event.pointerType === "mouse" && closeSoon()}
            >
              <button
                ref={(element) => {
                  if (element) triggers.current.set(node.id, element);
                }}
                type="button"
                aria-expanded={openId === node.id}
                aria-controls={`mega-${node.id}`}
                onClick={() => setOpenId((current) => (current === node.id ? null : node.id))}
                className="inline-flex min-h-11 items-center gap-1 px-3 font-heading text-small font-bold uppercase tracking-wider"
              >
                {node.label}
                <ChevronDown size={16} strokeWidth={2} aria-hidden="true" className={cn("transition-transform", openId === node.id && "rotate-180")} />
              </button>
            </li>
          ) : (
            <li key={node.id}>
              <EntryLink node={node} className="inline-flex min-h-11 items-center px-3 font-heading text-small font-bold uppercase tracking-wider" />
            </li>
          ),
        )}
      </ul>
    </nav>
  );

  return (
    <header ref={header} className="sticky top-0 z-40 border-b border-border bg-surface" onKeyDown={onKeyDown}>
      <div className="mx-auto flex h-16 w-full max-w-container items-center gap-2 px-4 md:px-5 lg:h-24 lg:gap-6">
        <button type="button" onClick={() => setDrawerOpen(true)} aria-label={text.openMenu} className={cn(iconButton, "lg:hidden")}>
          <Menu size={24} strokeWidth={2} aria-hidden="true" />
        </button>

        <Link href="/" aria-label={text.home} className="flex items-center">
          <span className="hidden lg:block">
            <BrandLogo alt="" className="w-36" priority />
          </span>
          <span className="flex flex-col font-display text-h3 uppercase leading-none lg:hidden" aria-hidden="true">
            LTDD
            <span className="mt-1 block h-1 w-full bg-tricolore" />
          </span>
        </Link>

        <div className="flex-1">{nav}</div>

        <div className="flex items-center gap-1">
          <button ref={searchButton} type="button" onClick={() => setSearchOpen((value) => !value)} aria-label={text.search} aria-expanded={searchOpen} className={iconButton}>
            <Search size={24} strokeWidth={2} aria-hidden="true" />
          </button>
          {whatsappHref ? (
            <a href={whatsappHref} target="_blank" rel="noopener noreferrer" aria-label={text.whatsapp} className={cn(iconButton, "hidden text-success lg:grid")}>
              <MessageCircle size={24} strokeWidth={2} aria-hidden="true" />
            </a>
          ) : null}
          <button type="button" onClick={cart.openDrawer} aria-label={count > 0 ? text.cartWithCount.replace("{count}", String(count)) : text.cart} className={iconButton}>
            <ShoppingBag size={24} strokeWidth={2} aria-hidden="true" />
            {count > 0 ? (
              <span aria-hidden="true" data-testid="cart-count" className="absolute right-0 top-0 grid min-h-5 min-w-5 place-items-center rounded-pill bg-primary px-1 font-heading text-caption font-black text-on-primary">
                {count}
              </span>
            ) : null}
          </button>
        </div>
      </div>

      {opened && hasPanel(opened) ? (
        <div
          id={`mega-${opened.id}`}
          onPointerEnter={(event) => event.pointerType === "mouse" && keepOpen()}
          onPointerLeave={(event) => event.pointerType === "mouse" && closeSoon()}
          className="absolute inset-x-0 top-full hidden border-b border-border bg-surface shadow-2 lg:block"
        >
          <MegaPanel node={opened} menuCatalog={menuCatalog} menuBanners={menuBanners} onNavigate={() => setOpenId(null)} />
        </div>
      ) : null}
      {searchOpen ? <SearchPanel onClose={closeSearch} popularSearches={popularSearches} /> : null}
      {drawerOpen ? <MobileDrawer mainMenu={mainMenu} menuCatalog={menuCatalog} socialAccounts={socialAccounts} onClose={() => setDrawerOpen(false)} /> : null}
    </header>
  );
}
