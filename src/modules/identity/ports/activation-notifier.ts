export interface ActivationNotifier {
  sendActivationLink(recipient: { email: string; name: string }, link: string): Promise<void>;
}
