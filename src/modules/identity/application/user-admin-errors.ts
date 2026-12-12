import { DomainError } from "@/shared/kernel/errors";

// Users and roles are managed by the Super administrator only (docs/back-office/10 §2).
export class SuperAdminOnly extends DomainError {
  constructor() {
    super("SUPER_ADMIN_ONLY", "Only a Super administrator can manage users and roles.");
  }
}

export class UserNotFound extends DomainError {
  constructor() {
    super("USER_NOT_FOUND", "User not found.");
  }
}

export class RoleNotFound extends DomainError {
  constructor() {
    super("ROLE_NOT_FOUND", "Role not found.");
  }
}

// BO-10.3
export class CannotChangeOwnRole extends DomainError {
  constructor() {
    super("CANNOT_CHANGE_OWN_ROLE", "A user cannot change their own role.");
  }
}

export class CannotDisableSelf extends DomainError {
  constructor() {
    super("CANNOT_DISABLE_SELF", "A user cannot deactivate their own account.");
  }
}

// BO-10.3
export class LastSuperAdmin extends DomainError {
  constructor() {
    super("LAST_SUPER_ADMIN", "At least one active Super administrator must remain.");
  }
}

export class UserDisabled extends DomainError {
  constructor() {
    super("USER_DISABLED", "The account is deactivated.");
  }
}

export class RoleLocked extends DomainError {
  constructor() {
    super("ROLE_LOCKED", "The Super administrator role cannot be edited.");
  }
}

export class RoleNameTaken extends DomainError {
  constructor() {
    super("ROLE_NAME_TAKEN", "A role with this name already exists.");
  }
}

export class InvalidRoleName extends DomainError {
  constructor() {
    super("INVALID_ROLE_NAME", "The role name is invalid.");
  }
}

export class InvalidUserName extends DomainError {
  constructor() {
    super("INVALID_USER_NAME", "The user name is invalid.");
  }
}
