import { describe, expect, it } from "vitest";
import type { ContentSnapshot, PublishableContents } from "../ports/publishable-contents";
import { DraftFromContent } from "./draft-from-content";
import { DEFAULT_SHARE_SETTINGS } from "./share";
import type { PublishableContent } from "./publish-link";

class FakeContents implements PublishableContents {
  readonly reads: string[] = [];
  constructor(private readonly snapshots: Record<string, ContentSnapshot>) {}
  async find(type: PublishableContent, id: string) {
    this.reads.push(`${type}:${id}`);
    return this.snapshots[`${type}:${id}`] ?? null;
  }
}

const snapshot = (overrides: Partial<ContentSnapshot> = {}): ContentSnapshot => ({ id: "p1", name: "Hoodie Les Horloges", brand: "LTDD", path: "/store/produit/hoodie", imageId: "media-1", referencePrice: 20000, displayedPrice: 15000, live: true, ...overrides });

function setup(snapshots: Record<string, ContentSnapshot>) {
  const contents = new FakeContents(snapshots);
  const draft = new DraftFromContent({ contents, settings: { get: async () => DEFAULT_SHARE_SETTINGS }, origin: "https://ltdd.test", insteadOf: "au lieu de" });
  return { contents, draft };
}

const everything = () => true;

describe("DraftFromContent [BO-08.3]", () => {
  it("prefills the title, the link, the visual and a text with the displayed price", async () => {
    const { draft } = setup({ "product:p1": snapshot() });

    const result = await draft.execute({ type: "product", id: "p1", canRead: everything });

    expect(result).toMatchObject({ title: "Hoodie Les Horloges", contentType: "product", contentId: "p1", link: "https://ltdd.test/store/produit/hoodie", sourceMediaId: "media-1" });
    expect(result?.text).toContain("Hoodie Les Horloges");
    expect(result?.text).toContain("{lien}");
    expect(result?.text).toContain("#LTDD #LeTempsDeDieu");
  });

  it("prefills a campaign and a page without prices", async () => {
    const { draft } = setup({ "campaign:c1": snapshot({ id: "c1", name: "Soldes de fin d'année", path: "/soldes/fin-d-annee", referencePrice: null, displayedPrice: null }), "page:g1": snapshot({ id: "g1", name: "À propos", path: "/a-propos" }) });

    expect((await draft.execute({ type: "campaign", id: "c1", canRead: everything }))?.link).toBe("https://ltdd.test/soldes/fin-d-annee");
    expect((await draft.execute({ type: "page", id: "g1", canRead: everything }))?.contentType).toBe("page");
  });

  it("does not even read a module that the actor may not read", async () => {
    const { contents, draft } = setup({ "campaign:c1": snapshot({ id: "c1" }) });

    expect(await draft.execute({ type: "campaign", id: "c1", canRead: (permission) => permission !== "campaigns" })).toBeNull();
    expect(contents.reads).toEqual([]);
  });

  it("has nothing to announce for an unknown content or one that is not live", async () => {
    const { draft } = setup({ "product:hidden": snapshot({ id: "hidden", live: false }) });

    expect(await draft.execute({ type: "product", id: "hidden", canRead: everything })).toBeNull();
    expect(await draft.execute({ type: "product", id: "ghost", canRead: everything })).toBeNull();
  });
});
