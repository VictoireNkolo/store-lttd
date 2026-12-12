import { describe, expect, it } from "vitest";
import { createProductFetcher, createSuggestionFetcher } from "./product-client";

const answer = (status: number, body: unknown) => async () => ({ ok: status >= 200 && status < 300, status, json: async () => body });

describe("storefront read client", () => {
  it("[FO-04.4] asks the server for the product of an address and encodes the slug", async () => {
    const seen: string[] = [];
    const fetcher = createProductFetcher(async (input) => {
      seen.push(input);
      return { ok: true, status: 200, json: async () => ({ slug: "a b" }) };
    });

    expect(await fetcher("a b")).toMatchObject({ slug: "a b" });
    expect(seen).toEqual(["/api/products/a%20b"]);
  });

  it("returns null for an unknown product and throws on a server error", async () => {
    expect(await createProductFetcher(answer(404, null))("missing")).toBeNull();
    await expect(createProductFetcher(answer(500, null))("x")).rejects.toThrow();
  });

  it("[FO-01.2] reads the suggestions of a term", async () => {
    const fetcher = createSuggestionFetcher(answer(200, { suggestions: [{ slug: "hoodie" }] }));

    expect(await fetcher("hood")).toEqual([{ slug: "hoodie" }]);
  });
});
