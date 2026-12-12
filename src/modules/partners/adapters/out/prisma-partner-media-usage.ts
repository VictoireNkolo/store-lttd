import type { MediaUsage, MediaUsageSource } from "@/modules/media/ports/media-usage-source";
import type { TransactionClient } from "@/shared/persistence/prisma-client";

// Where the partners reference a media (BO-07 §5, "Utilisé par"): the dark and the light logo.
export class PrismaPartnerMediaUsage implements MediaUsageSource {
  constructor(private readonly client: TransactionClient) {}

  async usagesOf(mediaIds: string[]): Promise<MediaUsage[]> {
    if (mediaIds.length === 0) return [];
    const wanted = new Set(mediaIds);
    const partners = await this.client.partner.findMany({
      where: { OR: [{ logoDarkId: { in: mediaIds } }, { logoLightId: { in: mediaIds } }] },
      select: { id: true, name: true, logoDarkId: true, logoLightId: true },
    });
    const usage = (mediaId: string, partner: { id: string; name: string }, field: string): MediaUsage => ({
      mediaId,
      module: "partners",
      entityType: "partner",
      entityId: partner.id,
      entityName: partner.name,
      field,
      href: "/admin/partenaires",
    });
    return partners.flatMap((partner) => [
      ...(partner.logoDarkId && wanted.has(partner.logoDarkId) ? [usage(partner.logoDarkId, partner, "logoDark")] : []),
      ...(partner.logoLightId && wanted.has(partner.logoLightId) ? [usage(partner.logoLightId, partner, "logoLight")] : []),
    ]);
  }
}
