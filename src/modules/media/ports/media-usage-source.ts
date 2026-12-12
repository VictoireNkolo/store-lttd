// A place where a media is used. Public port of the media module: every module that references
// media identifiers (catalog, then pages, partners, campaigns…) implements it, and the composition
// root hands the implementations to the media module, which never imports those modules.
export type MediaUsage = {
  mediaId: string;
  module: string;
  entityType: string;
  entityId: string;
  entityName: string;
  field: string;
  href: string | null;
};

export interface MediaUsageSource {
  usagesOf(mediaIds: string[]): Promise<MediaUsage[]>;
}
