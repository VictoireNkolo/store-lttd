import { describe, expect, it } from "vitest";
import { breadcrumbSchema, organizationSchema } from "./structured-data";

const facts = {
  origin: "https://www.ltdd.cm",
  name: "Le Temps De Dieu (LTDD)",
  motto: "Le Temps De Dieu n'est pas celui des Hommes.",
  logoUrl: "/brand/ltdd-logo-white.svg",
  telephone: "+237 679 175 746",
  email: "",
  address: "Nouvelle route Tam-tam, Yaoundé, Cameroun",
  sameAs: ["https://www.facebook.com/ltdd"],
};

describe("organization markup [commun/05 §2]", () => {
  it("describes the brand with absolute addresses", () => {
    expect(organizationSchema(facts)).toMatchObject({
      "@type": "Organization",
      name: "Le Temps De Dieu (LTDD)",
      url: "https://www.ltdd.cm/",
      logo: "https://www.ltdd.cm/brand/ltdd-logo-white.svg",
      contactPoint: { telephone: "+237 679 175 746" },
      sameAs: ["https://www.facebook.com/ltdd"],
    });
  });

  it("leaves out what the administration did not fill in", () => {
    const schema = organizationSchema({ ...facts, telephone: "", address: "", motto: "", sameAs: [] });
    expect(schema).not.toHaveProperty("contactPoint");
    expect(schema).not.toHaveProperty("address");
    expect(schema).not.toHaveProperty("slogan");
    expect(schema).not.toHaveProperty("sameAs");
  });
});

describe("breadcrumb markup", () => {
  it("numbers the crumbs and gives no address to the current page", () => {
    const schema = breadcrumbSchema("https://www.ltdd.cm", [{ label: "Accueil", path: "/" }, { label: "Store", path: "/store" }, { label: "T-shirts" }]);
    expect(schema.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Accueil", item: "https://www.ltdd.cm/" },
      { "@type": "ListItem", position: 2, name: "Store", item: "https://www.ltdd.cm/store" },
      { "@type": "ListItem", position: 3, name: "T-shirts" },
    ]);
  });
});
