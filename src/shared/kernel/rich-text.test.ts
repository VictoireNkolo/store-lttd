import { describe, expect, it } from "vitest";
import { richDocToHtml, richDocToText, safeHref, sanitizeRichDoc } from "./rich-text";

const paragraph = (...content: unknown[]) => ({ type: "paragraph", content });
const text = (value: string, marks?: unknown[]) => ({ type: "text", text: value, marks });

describe("page rich text", () => {
  it("[BO-07.1] renders the allowed nodes and marks as HTML", () => {
    const doc = sanitizeRichDoc({
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [text("Titre")] },
        paragraph(text("Gras", [{ type: "bold" }]), text(" et "), text("italique", [{ type: "italic" }])),
        { type: "bulletList", content: [{ type: "listItem", content: [paragraph(text("Un"))] }] },
      ],
    });

    expect(richDocToHtml(doc)).toBe("<h2>Titre</h2><p><strong>Gras</strong> et <em>italique</em></p><ul><li><p>Un</p></li></ul>");
  });

  it("escapes the text so that no markup can be injected", () => {
    const doc = sanitizeRichDoc({ type: "doc", content: [paragraph(text('<script>alert("x")</script> & "q"'))] });
    expect(richDocToHtml(doc)).toBe("<p>&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &quot;q&quot;</p>");
  });

  it("drops the nodes and marks that are not allowed but keeps their text", () => {
    const doc = sanitizeRichDoc({
      type: "doc",
      content: [
        { type: "iframe", attrs: { src: "https://evil.example" } },
        { type: "codeBlock", content: [text("kept")] },
        paragraph(text("styled", [{ type: "textStyle", attrs: { color: "red" } }])),
      ],
    });
    expect(richDocToHtml(doc)).toBe("<p>kept</p><p>styled</p>");
  });

  it("keeps only safe link targets", () => {
    const link = (href: string) => sanitizeRichDoc({ type: "doc", content: [paragraph(text("lien", [{ type: "link", attrs: { href } }]))] });

    expect(richDocToHtml(link("https://ltdd.cm/a?b=1&c=2"))).toBe('<p><a href="https://ltdd.cm/a?b=1&amp;c=2" target="_blank" rel="noopener noreferrer">lien</a></p>');
    expect(richDocToHtml(link("/store"))).toBe('<p><a href="/store">lien</a></p>');
    expect(richDocToHtml(link("mailto:contact@ltdd.cm"))).toContain('href="mailto:contact@ltdd.cm"');
    expect(richDocToHtml(link("javascript:alert(1)"))).toBe("<p>lien</p>");
    expect(richDocToHtml(link("data:text/html,x"))).toBe("<p>lien</p>");
  });

  it("[BO-07.1] refuses a site path that leaves the site once resolved (open redirect)", () => {
    for (const href of ["/\\evil.example", "/\\/evil.example", "//evil.example", "/%5C%5Cevil.example/", "https://ltdd.cm\\@evil.example", "/x\\y"]) {
      expect(safeHref(href), href).toBeNull();
    }
    expect(safeHref("/store?promo=1#haut")).toBe("/store?promo=1#haut");
    expect(safeHref("https://www.facebook.com/ltdd")).toBe("https://www.facebook.com/ltdd");
    expect(safeHref("mailto:contact@ltdd.cm")).toBe("mailto:contact@ltdd.cm");
  });

  it("only allows h2 and h3 headings", () => {
    const doc = sanitizeRichDoc({ type: "doc", content: [{ type: "heading", attrs: { level: 1 }, content: [text("A")] }, { type: "heading", attrs: { level: 3 }, content: [text("B")] }] });
    expect(richDocToHtml(doc)).toBe("<h2>A</h2><h3>B</h3>");
  });

  it("turns anything that is not a document into an empty one", () => {
    expect(richDocToHtml(sanitizeRichDoc(null))).toBe("");
    expect(richDocToHtml(sanitizeRichDoc("<p>raw</p>"))).toBe("");
  });

  it("extracts the plain text", () => {
    const doc = sanitizeRichDoc({ type: "doc", content: [paragraph(text("Un")), paragraph(text("Deux"))] });
    expect(richDocToText(doc)).toBe("Un\n\nDeux");
  });
});
