import { afterAll, describe, expect, it } from "vitest";
import { adminTrash, disconnect } from "@/composition-root";
import { PERMISSION_KEYS } from "@/modules/identity/application/permissions";
import { getMessages } from "@/shared/i18n/messages";

describe("the trash registry as wired in the composition root", () => {
  afterAll(disconnect);

  it("[BO-03.4] has a French label for every registered kind, so that no entry shows a technical name", () => {
    const labels = getMessages().adminShell.trash.kinds as Record<string, string>;

    for (const kind of adminTrash.kinds()) expect(labels[kind], `label of "${kind}"`).toBeTruthy();
  });

  it("[BO-03.4] [BO-02.1] gives every registered kind a real permission and something to refresh", () => {
    for (const kind of adminTrash.kinds()) {
      expect(PERMISSION_KEYS, `permission of "${kind}"`).toContain(adminTrash.permissionOf(kind));
      const { tags, paths } = adminTrash.refreshOf(kind);
      expect(tags.length, `tags of "${kind}"`).toBeGreaterThan(0);
      expect(paths.length, `paths of "${kind}"`).toBeGreaterThan(0);
    }
  });

  it("[BO-03.4] says which kinds come back hidden in their own words, for every module that has a control", () => {
    const hidden = getMessages().adminShell.trash.restoredHiddenBy as Record<string, string>;
    const restored = getMessages().adminShell.trash.restoredBy as Record<string, string>;
    const catalogKinds = ["product", "series", "brand", "category", "categoryType"];

    for (const kind of adminTrash.kinds().filter((candidate) => !catalogKinds.includes(candidate))) {
      expect(hidden[kind], `hidden message of "${kind}"`).toContain("{name}");
      expect(restored[kind], `restored message of "${kind}"`).toContain("{name}");
    }
  });

  it("[BO-03.4] refreshes the home page when a partner, an ambassador or an award comes back, like their own actions", () => {
    for (const kind of ["partner", "ambassador", "award"]) expect(adminTrash.refreshOf(kind).tags).toContain("home");
  });
});
