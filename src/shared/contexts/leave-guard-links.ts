type Click = {
  href: string;
  target: string;
  download: boolean;
  modifiers: boolean;
  button: number;
  origin: string;
  current: string;
};

// The address an in-app click navigates to, or null when the click must not be intercepted (new tab, download,
// another site, same page, modified click). Pure so that the rules are tested without a browser.
export function internalNavigationTarget(click: Click): string | null {
  if (click.button !== 0 || click.modifiers || click.download) return null;
  if (click.target !== "" && click.target !== "_self") return null;
  let destination: URL;
  let current: URL;
  try {
    destination = new URL(click.href);
    current = new URL(click.current);
  } catch {
    return null;
  }
  if (destination.origin !== click.origin) return null;
  // A link to an anchor of the same page keeps the form in place.
  if (destination.pathname === current.pathname && destination.search === current.search) return null;
  return `${destination.pathname}${destination.search}${destination.hash}`;
}
