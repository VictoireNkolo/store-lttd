export interface PasswordResetNotifier {
  sendResetLink(recipient: { email: string; name: string }, link: string): Promise<void>;
}
