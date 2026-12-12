import type { Prisma } from "@prisma/client";
import type { TransactionClient } from "@/shared/persistence/prisma-client";
import type { SettingsRepository } from "../../ports/settings-repository";

export class PrismaSettingsRepository implements SettingsRepository {
  constructor(private readonly client: TransactionClient) {}

  async find(key: string): Promise<unknown | null> {
    const row = await this.client.setting.findUnique({ where: { key } });
    return row?.value ?? null;
  }

  async save(key: string, value: unknown, updatedBy: string | null): Promise<void> {
    const json = value as Prisma.InputJsonValue;
    await this.client.setting.upsert({
      where: { key },
      create: { key, value: json, updatedBy },
      update: { value: json, updatedBy },
    });
  }
}
