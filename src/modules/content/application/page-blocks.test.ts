import { describe, expect, it } from "vitest";
import { blocksSchema, mediaIdsOfBlocks, tableOfContents, type Block } from "./page-blocks";

const text = (title: string): Block => ({ id: title, type: "text", title, body: { type: "doc", content: [] } });

describe("page blocks", () => {
  it("[FO-07.6] builds a table of contents from three titled text blocks, with stable anchors", () => {
    const toc = tableOfContents([text("1. Objet"), text("2. Commande"), text("3. Livraison et retours")]).map(({ id, title }) => ({ id, title }));
    expect(toc).toEqual([
      { id: "1-objet", title: "1. Objet" },
      { id: "2-commande", title: "2. Commande" },
      { id: "3-livraison-et-retours", title: "3. Livraison et retours" },
    ]);
  });

  it("[FO-07.6] builds none under three titled text blocks, and keeps anchors unique", () => {
    expect(tableOfContents([text("A"), text("B")])).toEqual([]);
    expect(tableOfContents([text("Même titre"), text("Même titre"), text("Autre")]).map((entry) => entry.id)).toEqual(["meme-titre", "meme-titre-2", "autre"]);
  });

  it("accepts every block type with defaults for the missing texts", () => {
    const blocks = blocksSchema.parse([
      { id: "1", type: "section", title: "T" },
      { id: "2", type: "timeline", items: [{ year: "2020", title: "SGBC" }] },
      { id: "3", type: "values", items: [{ icon: "gem", title: "Design" }] },
      { id: "4", type: "quote", text: "Le Temps De Dieu" },
      { id: "5", type: "button", buttons: [{ label: "Store", href: "/store", style: "primary" }] },
      { id: "6", type: "faq", items: [{ question: "Q ?", answer: { type: "doc", content: [] } }] },
      { id: "7", type: "gallery", imageIds: ["m1"] },
      { id: "8", type: "video", url: "https://www.youtube.com/watch?v=abc" },
    ]);
    expect(blocks).toHaveLength(8);
  });

  it("refuses an unknown block type, an unsafe link and a video host that is not allowed", () => {
    expect(blocksSchema.safeParse([{ id: "1", type: "script" }]).success).toBe(false);
    expect(blocksSchema.safeParse([{ id: "1", type: "button", buttons: [{ label: "x", href: "javascript:alert(1)" }] }]).success).toBe(false);
    expect(blocksSchema.safeParse([{ id: "1", type: "video", url: "https://evil.example/video" }]).success).toBe(false);
  });

  it("lists the media a page refers to", () => {
    const blocks = blocksSchema.parse([
      { id: "1", type: "section", imageId: "a" },
      { id: "2", type: "timeline", items: [{ imageId: "b" }, {}] },
      { id: "3", type: "gallery", imageIds: ["c", "d"] },
    ]);
    expect(mediaIdsOfBlocks(blocks)).toEqual(["a", "b", "c", "d"]);
  });
});
