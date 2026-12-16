import fr from "@messages/fr.json";
import seo from "@messages/seo.fr.json";
import social from "@messages/social.fr.json";
import shell from "@messages/shell.fr.json";
import tools from "@messages/tools.fr.json";
import storefront from "@messages/storefront.fr.json";
import storefrontContent from "@messages/storefront-content.fr.json";

// Storefront messages (shell, store, product modal, home and their admin screens) live in their own file so
// that parallel work on other screens does not collide in fr.json. `shell` holds the common components of the
// administration (toasts, drawer, lists, trash, dashboard additions).
const messages = { ...fr, ...storefront, ...seo, ...social, ...shell, ...tools, ...storefrontContent };

export type Messages = typeof messages;

// French only in V1; English will be added as messages/en.json (docs/commun/05 §6).
export function getMessages(): Messages {
  return messages;
}
