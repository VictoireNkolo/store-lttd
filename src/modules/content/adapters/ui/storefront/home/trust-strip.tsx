import { Clock, CreditCard, Heart, MapPin, MessageCircle, Package, ShieldCheck, Star, Store, Truck, type LucideIcon } from "lucide-react";
import { getMessages } from "@/shared/i18n/messages";
import type { TrustView } from "../../../../application/storefront-content";

// Lucide icons the administrator can choose for the reassurance blocks.
const ICONS: Record<string, LucideIcon> = {
  "message-circle": MessageCircle,
  truck: Truck,
  store: Store,
  "shield-check": ShieldCheck,
  package: Package,
  "credit-card": CreditCard,
  heart: Heart,
  star: Star,
  "map-pin": MapPin,
  clock: Clock,
};

// Reassurance strip (FO-02): four blocks with an icon, a title and a text, all from the admin.
export function TrustStrip({ items }: { items: TrustView[] }) {
  return (
    <section aria-label={getMessages().homePage.trust} className="py-6">
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((item) => {
          const Icon = ICONS[item.icon] ?? Star;
          return (
            <li key={item.id} className="flex items-start gap-3 rounded-s border border-border bg-surface p-4">
              <Icon size={24} strokeWidth={2} aria-hidden="true" className="mt-1 shrink-0 text-primary" />
              <div>
                <h2 className="font-heading text-small font-extrabold uppercase">{item.title}</h2>
                {item.text ? <p className="text-small text-muted">{item.text}</p> : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
