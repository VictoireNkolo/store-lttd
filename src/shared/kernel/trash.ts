// What the trash of a module hands to the purge (BO-03.4: logical deletion with `deletedAt`, then a purge after the
// trash duration). The orchestration lives in the media module (`PurgeTrash`), which owns the cleaning of the files.
export type TrashPurge = {
  purged: number;
  // Media the purged items referenced, read before the deletion: the candidates of the media clean-up.
  mediaIds: string[];
  // Counters of what the purge also cleaned in other modules, by report key (`campaignsCleaned`: campaigns whose
  // targets named a purged item). Added to the report of the task.
  cleaned?: Record<string, number>;
};

export interface TrashSource {
  readonly name: string;
  // Deletes for good, with their dependants, the items trashed before the cutoff.
  // An item that something still depends on is kept and retried at the next run.
  purgeDeletedBefore(cutoff: Date): Promise<TrashPurge>;
}

export function uniqueIds(...groups: (readonly (string | null | undefined)[] | string | null | undefined)[]): string[] {
  const ids = groups.flatMap((group) => (Array.isArray(group) ? group : [group])).filter((id): id is string => typeof id === "string" && id !== "");
  return [...new Set(ids)];
}
