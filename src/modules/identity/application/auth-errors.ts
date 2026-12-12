import { DomainError } from "@/shared/kernel/errors";

// Same error whether the e-mail is unknown, the password wrong, the account disabled or locked (BO-01.2).
export class InvalidCredentials extends DomainError {
  constructor() {
    super("INVALID_CREDENTIALS", "Invalid credentials.");
  }
}

export class TooManyAttempts extends DomainError {
  constructor() {
    super("TOO_MANY_ATTEMPTS", "Too many failed attempts from this address.");
  }
}

export class InvalidResetToken extends DomainError {
  constructor() {
    super("INVALID_RESET_TOKEN", "The reset link is invalid, expired or already used.");
  }
}

export class WrongCurrentPassword extends DomainError {
  constructor() {
    super("WRONG_CURRENT_PASSWORD", "The current password is wrong.");
  }
}

export class SamePassword extends DomainError {
  constructor() {
    super("SAME_PASSWORD", "The new password must differ from the current one.");
  }
}

export class AccessDenied extends DomainError {
  constructor() {
    super("ACCESS_DENIED", "Access denied.");
  }
}
