import type { NewUser, User, UserCredentials, UserWithRole } from "../application/user";

export interface UserRepository {
  findByEmail(email: string): Promise<User | null>;
  findCredentialsByEmail(email: string): Promise<UserCredentials | null>;
  findWithRoleById(userId: string): Promise<UserWithRole | null>;
  create(user: NewUser): Promise<User>;
  recordFailedAttempt(userId: string, failedAttempts: number, lockedUntil: Date | null): Promise<void>;
  recordSuccessfulLogin(userId: string, at: Date): Promise<void>;
  updatePassword(userId: string, passwordHash: string, updatedBy: string | null): Promise<void>;
}
