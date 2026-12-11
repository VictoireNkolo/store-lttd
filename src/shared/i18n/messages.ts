import fr from "@messages/fr.json";

export type Messages = typeof fr;

// French only in V1; English will be added as messages/en.json (docs/commun/05 §6).
export function getMessages(): Messages {
  return fr;
}
