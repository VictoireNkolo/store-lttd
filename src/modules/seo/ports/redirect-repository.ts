export type RedirectOrigin = "automatic" | "manual";

export type StoredRedirect = {
  id: string;
  fromPath: string;
  toPath: string;
  origin: RedirectOrigin;
  createdAt: Date;
};

export interface RedirectRepository {
  findByFromPath(fromPath: string): Promise<StoredRedirect | null>;
  findById(id: string): Promise<StoredRedirect | null>;
  list(): Promise<StoredRedirect[]>;
  upsert(redirect: { fromPath: string; toPath: string; origin: RedirectOrigin; createdBy: string | null }): Promise<void>;
  // Every redirect that pointed to `fromTarget` now points to `toTarget` (no chains).
  retarget(fromTarget: string, toTarget: string): Promise<void>;
  deleteByFromPath(fromPath: string): Promise<void>;
  deleteById(id: string): Promise<void>;
}
