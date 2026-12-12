import type { ContactMessage } from "../application/contact-message";

// Tells the team that a message arrived (internal e-mail only: the visitor never receives one).
export interface ContactNotifier {
  notifyNewMessage(message: ContactMessage): Promise<void>;
}
