import type { ReactNode } from "react";
import { getMessages } from "@/shared/i18n/messages";

type Usage = { entityType: string; entityName: string; field: string; href: string | null };

type UsageListProps = {
  usages: Usage[];
  // How a usage with an address is linked (a client or a server link, depending on the caller).
  renderLink: (href: string, label: string) => ReactNode;
};

// "Produit : T-shirt Main du Temps (photos par couleur)": the words come from the messages, the names from the contents.
export function UsageList({ usages, renderLink }: UsageListProps) {
  const text = getMessages().admin.media.usages;
  const entityLabel = (type: string) => text.entities[type as keyof typeof text.entities] ?? type;
  const fieldLabel = (field: string) => text.fields[field as keyof typeof text.fields] ?? field;

  return (
    <ul className="flex flex-col gap-1 text-small">
      {usages.map((usage, index) => {
        const label = `${entityLabel(usage.entityType)} : ${usage.entityName}`;
        return (
          <li key={`${usage.entityType}-${usage.entityName}-${usage.field}-${index}`}>
            {usage.href ? renderLink(usage.href, label) : label} <span className="text-muted">({fieldLabel(usage.field)})</span>
          </li>
        );
      })}
    </ul>
  );
}
