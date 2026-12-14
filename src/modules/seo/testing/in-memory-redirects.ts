import type { RedirectOrigin, RedirectRepository, StoredRedirect } from "../ports/redirect-repository";

export class InMemoryRedirectRepository implements RedirectRepository {
  private readonly rows = new Map<string, StoredRedirect>();
  private sequence = 0;

  async findByFromPath(fromPath: string): Promise<StoredRedirect | null> {
    return this.rows.get(fromPath) ?? null;
  }

  async findById(id: string): Promise<StoredRedirect | null> {
    return [...this.rows.values()].find((row) => row.id === id) ?? null;
  }

  async list(): Promise<StoredRedirect[]> {
    return [...this.rows.values()];
  }

  async upsert(redirect: { fromPath: string; toPath: string; origin: RedirectOrigin }): Promise<void> {
    const existing = this.rows.get(redirect.fromPath);
    this.sequence += 1;
    this.rows.set(redirect.fromPath, {
      id: existing?.id ?? `redirect-${this.sequence}`,
      fromPath: redirect.fromPath,
      toPath: redirect.toPath,
      origin: redirect.origin,
      createdAt: existing?.createdAt ?? new Date("2026-12-14T10:00:00Z"),
    });
  }

  async retarget(fromTarget: string, toTarget: string): Promise<void> {
    for (const [key, row] of this.rows) if (row.toPath === fromTarget) this.rows.set(key, { ...row, toPath: toTarget });
  }

  async deleteByFromPath(fromPath: string): Promise<void> {
    this.rows.delete(fromPath);
  }

  async deleteById(id: string): Promise<void> {
    for (const [key, row] of this.rows) if (row.id === id) this.rows.delete(key);
  }

  snapshot(): Record<string, string> {
    return Object.fromEntries([...this.rows.values()].map((row) => [row.fromPath, row.toPath]));
  }
}
