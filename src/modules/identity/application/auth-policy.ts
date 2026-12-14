// docs/back-office/01 §2. Values are configurable through the composition root.
// The inactivity delay is not here: an administrator edits it in the settings (security group).
export type AuthPolicy = {
  maxFailedAttempts: number;
  lockMinutes: number;
  absoluteSessionHours: number;
  passwordResetMinutes: number;
  activationHours: number;
  ipFailureLimit: number;
  ipFailureWindowMinutes: number;
};

export const DEFAULT_AUTH_POLICY: AuthPolicy = {
  maxFailedAttempts: 5,
  lockMinutes: 15,
  absoluteSessionHours: 12,
  passwordResetMinutes: 60,
  activationHours: 72,
  ipFailureLimit: 20,
  ipFailureWindowMinutes: 15,
};

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}
