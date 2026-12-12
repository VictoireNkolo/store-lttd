import type { NewUser, User, UserCredentials, UserStatus, UserWithRole } from "../application/user";

export interface UserRepository {
  findByEmail(email: string): Promise<User | null>;
  findCredentialsByEmail(email: string): Promise<UserCredentials | null>;
  findWithRoleById(userId: string): Promise<UserWithRole | null>;
  create(user: NewUser): Promise<User>;
  recordFailedAttempt(userId: string, failedAttempts: number, lockedUntil: Date | null): Promise<void>;
  recordSuccessfulLogin(userId: string, at: Date): Promise<void>;
  updatePassword(userId: string, passwordHash: string, updatedBy: string | null): Promise<void>;
  updateProfile(userId: string, profile: { name: string; roleId: string }, updatedBy: string): Promise<void>;
  setStatus(userId: string, status: UserStatus, updatedBy: string): Promise<void>;
  // Locks the rows of the active Super administrators until the end of the transaction, so that two
  // simultaneous demotions cannot both pass the "at least one active SA" check (BO-10.3).
  lockActiveSuperAdminIds(): Promise<string[]>;
}
