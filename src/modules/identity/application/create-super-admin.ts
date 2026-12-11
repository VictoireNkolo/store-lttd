import type { AuditLog } from "@/modules/audit/ports/audit-log";
import { DomainError } from "@/shared/kernel/errors";
import type { PasswordHasher } from "../ports/password-hasher";
import type { RoleRepository } from "../ports/role-repository";
import type { UserRepository } from "../ports/user-repository";
import { checkPasswordPolicy, type PasswordPolicyViolation } from "./password-policy";
import { normalizeEmail } from "./user";

export class WeakPassword extends DomainError {
  constructor(readonly violations: PasswordPolicyViolation[]) {
    super("WEAK_PASSWORD", `Password does not meet the policy: ${violations.join(", ")}.`);
  }
}

export class EmailAlreadyUsed extends DomainError {
  constructor() {
    super("EMAIL_ALREADY_USED", "A user already exists with this e-mail.");
  }
}

export class SuperAdminRoleMissing extends DomainError {
  constructor() {
    super("SUPER_ADMIN_ROLE_MISSING", "Role SUPER_ADMIN not found: run the seed first.");
  }
}

type Dependencies = {
  users: UserRepository;
  roles: RoleRepository;
  hasher: PasswordHasher;
  auditLog: AuditLog;
};

type Input = { name: string; email: string; password: string };

export class CreateSuperAdmin {
  constructor(private readonly deps: Dependencies) {}

  async execute(input: Input): Promise<{ userId: string }> {
    const violations = checkPasswordPolicy(input.password);
    if (violations.length > 0) throw new WeakPassword(violations);

    const email = normalizeEmail(input.email);
    if (await this.deps.users.findByEmail(email)) throw new EmailAlreadyUsed();

    const role = await this.deps.roles.findByCode("SUPER_ADMIN");
    if (!role) throw new SuperAdminRoleMissing();

    const user = await this.deps.users.create({
      name: input.name.trim(),
      email,
      roleId: role.id,
      status: "active",
      mustChangePassword: false,
      passwordHash: await this.deps.hasher.hash(input.password),
      createdBy: null,
    });

    await this.deps.auditLog.record({
      userId: null,
      action: "user.created",
      module: "users",
      entityType: "User",
      entityId: user.id,
      after: { name: user.name, email: user.email, role: role.code, origin: "cli" },
    });

    return { userId: user.id };
  }
}
