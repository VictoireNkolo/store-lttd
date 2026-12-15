import { beforeEach, describe, expect, it } from "vitest";
import { InMemoryAuditLog } from "@/modules/audit/testing/in-memory-audit-log";
import { InMemoryHomeRepository } from "../testing/in-memory-home";
import { InvalidHomeContent } from "./content-errors";
import { DEFAULT_HOME_SETTINGS, type AnnouncementInput, type HeroSlideInput } from "./home-content";
import { HomeAdmin } from "./home-admin";
import type { MediaUsability, ReferencedMediaKind } from "@/shared/kernel/media-references";

const actor = { userId: "user-1" };
// Identifiers tell the double what the media is: "missing", "no-alt", "*.svg", "*.pdf", otherwise a raster image.
const kindOf = (id: string): ReferencedMediaKind => (id.endsWith(".svg") ? "svg" : id.endsWith(".pdf") ? "pdf" : "image");
const MEDIA: MediaUsability = { usabilityOf: async (ids) => ids.filter((id) => id !== "missing").map((id) => ({ id, hasAlt: id !== "no-alt", kind: kindOf(id) })) };
const slide = (overrides: Partial<HeroSlideInput> = {}): HeroSlideInput => ({
  imageId: "media-1",
  mobileImageId: null,
  title: "Titre",
  text: "",
  buttonLabel: "",
  link: "/store",
  startsAt: null,
  endsAt: null,
  status: "published",
  ...overrides,
});
const announcement = (overrides: Partial<AnnouncementInput> = {}): AnnouncementInput => ({
  text: "Livraison partout",
  link: "",
  color: "standard",
  startsAt: null,
  endsAt: null,
  status: "published",
  ...overrides,
});

describe("HomeAdmin", () => {
  let repository: InMemoryHomeRepository;
  let auditLog: InMemoryAuditLog;
  let admin: HomeAdmin;

  beforeEach(() => {
    repository = new InMemoryHomeRepository();
    auditLog = new InMemoryAuditLog();
    admin = new HomeAdmin(repository, auditLog, MEDIA);
  });

  it("[BO-06.2] a slide needs an image, a safe link and a coherent period", async () => {
    await expect(admin.saveSlide(actor, null, slide({ imageId: null }))).rejects.toBeInstanceOf(InvalidHomeContent);
    await expect(admin.saveSlide(actor, null, slide({ link: "javascript:alert(1)" }))).rejects.toBeInstanceOf(InvalidHomeContent);
    await expect(admin.saveSlide(actor, null, slide({ startsAt: new Date("2026-12-31"), endsAt: new Date("2026-12-01") }))).rejects.toBeInstanceOf(InvalidHomeContent);
    await expect(admin.saveSlide(actor, null, slide())).resolves.toBeDefined();
  });

  it("[BO-07 §5] slides and banners take photos only, with their alternative text; the intro logo may be an SVG", async () => {
    await expect(admin.saveSlide(actor, null, slide({ imageId: "slide.pdf" }))).rejects.toMatchObject({ reason: "wrongKind" });
    await expect(admin.saveSlide(actor, null, slide({ mobileImageId: "mobile.svg" }))).rejects.toMatchObject({ reason: "wrongKind" });
    await expect(admin.saveSlide(actor, null, slide({ imageId: "no-alt" }))).rejects.toMatchObject({ reason: "missingAlt" });
    await expect(admin.saveSlide(actor, null, slide({ imageId: "missing" }))).rejects.toMatchObject({ reason: "missing" });
    const banner = { title: "Bannière", imageId: "banner.svg", mobileImageId: null, text: "", buttonLabel: "", link: "", startsAt: null, endsAt: null, status: "published" } as const;
    await expect(admin.saveBanner(actor, null, banner as never)).rejects.toMatchObject({ reason: "wrongKind" });
    const animations = DEFAULT_HOME_SETTINGS.animations;
    await expect(admin.saveSettings(actor, "animations", { ...animations, introLogoMediaId: "logo.pdf" })).rejects.toMatchObject({ reason: "wrongKind" });
    await expect(admin.saveSettings(actor, "animations", { ...animations, introLogoMediaId: "logo.svg" })).resolves.toBeUndefined();
  });

  it("[BO-06.2] changes the title, the activation and the order of a section, with the journal", async () => {
    await admin.saveSection(actor, "selection", { title: "La sélection", subtitle: "", enabled: false });
    await admin.moveSection(actor, "selection", "up");

    const sections = await repository.sections.list();
    expect(sections.find((section) => section.key === "selection")).toMatchObject({ title: "La sélection", enabled: false });
    expect(sections[3]?.key).toBe("selection");
    expect(auditLog.actions()).toEqual(["homeSection.updated", "homeSection.reordered"]);
  });

  it("[BO-06.3] creates an announcement with its period", async () => {
    const id = await admin.saveAnnouncement(actor, null, announcement({ startsAt: new Date("2026-12-01"), endsAt: new Date("2026-12-31") }));

    expect(await repository.announcements.find(id)).toMatchObject({ text: "Livraison partout" });
    await expect(admin.saveAnnouncement(actor, null, announcement({ link: "//evil.example" }))).rejects.toBeInstanceOf(InvalidHomeContent);
  });

  it("[BO-06.2] saves the slider duration and records before and after", async () => {
    await admin.saveSettings(actor, "slider", { ...DEFAULT_HOME_SETTINGS.slider, durationSeconds: 8 });

    expect((await repository.settings("slider")).durationSeconds).toBe(8);
    expect(auditLog.entries[0]).toMatchObject({ module: "home", before: { durationSeconds: 5 }, after: { durationSeconds: 8 } });
  });

  it("requires at least two featured items per block, under the featured right", async () => {
    await expect(admin.saveSettings(actor, "featured", { ...DEFAULT_HOME_SETTINGS.featured, itemCount: 1 })).rejects.toBeInstanceOf(InvalidHomeContent);

    await admin.saveSettings(actor, "featured", { ...DEFAULT_HOME_SETTINGS.featured, itemCount: 6 });
    expect(auditLog.entries[0]?.module).toBe("featured");
  });
});
