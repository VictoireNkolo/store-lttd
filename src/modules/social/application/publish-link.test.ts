import { describe, expect, it } from "vitest";
import { PUBLISH_PARAM, PUBLISHABLE_CONTENT, publishOnSocialHref } from "./publish-link";

describe("publishOnSocialHref [BO-08.3]", () => {
  it("opens the publications tab prefilled with the content of the sheet", () => {
    expect(publishOnSocialHref("product", "p-1")).toBe("/admin/reseaux?onglet=publications&produit=p-1");
    expect(publishOnSocialHref("campaign", "c-1")).toBe("/admin/reseaux?onglet=publications&campagne=c-1");
    expect(publishOnSocialHref("page", "pg-1")).toBe("/admin/reseaux?onglet=publications&page=pg-1");
  });

  it("encodes the identifier and knows a parameter for every content", () => {
    expect(publishOnSocialHref("page", "a b&c")).toBe("/admin/reseaux?onglet=publications&page=a%20b%26c");
    expect(PUBLISHABLE_CONTENT.every((type) => PUBLISH_PARAM[type] !== "")).toBe(true);
  });
});
