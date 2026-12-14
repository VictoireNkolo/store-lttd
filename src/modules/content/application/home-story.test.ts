import { describe, expect, it } from "vitest";
import type { Block } from "./page-blocks";
import { storyFromPage } from "./home-story";

const paragraph = (text: string) => ({ type: "doc" as const, content: [{ type: "paragraph", content: [{ type: "text", text }] }] });
const section = (overrides: Partial<Extract<Block, { type: "section" }>> = {}): Block => ({
  id: "s1",
  type: "section",
  eyebrow: "",
  name: "Tchatcho Mballa",
  title: "",
  body: paragraph("Le Temps De Dieu est une marque de streetwear camerounaise installée à Yaoundé."),
  imageId: "img-promoter",
  caption: "Promoteur de la marque",
  imagePosition: "auto",
  ...overrides,
});

describe("storyFromPage", () => {
  it("[FO-02.1] takes the photo, its caption and the text of the first section of the About page", () => {
    const story = storyFromPage([{ id: "q", type: "quote", text: "x", author: "" }, section()], 280);

    expect(story).toEqual({ imageId: "img-promoter", caption: "Promoteur de la marque", excerpt: "Le Temps De Dieu est une marque de streetwear camerounaise installée à Yaoundé." });
  });

  it("[FO-02.1] cuts a long text at a word, with an ellipsis", () => {
    const story = storyFromPage([section({ body: paragraph("un deux trois quatre cinq six sept huit") })], 15);

    expect(story?.excerpt).toBe("un deux trois…");
  });

  it("[FO-02.1] has no story without a section, or with a section that has neither text nor photo", () => {
    expect(storyFromPage([], 280)).toBeNull();
    expect(storyFromPage([section({ body: paragraph(""), imageId: null })], 280)).toBeNull();
  });
});
