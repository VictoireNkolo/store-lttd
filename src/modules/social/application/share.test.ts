import { describe, expect, it } from "vitest";
import { buildShare, validateShareSettings, withUtm, type ShareSettings, type ShareSubject } from "./share";
import { ShareSettingsInvalid } from "./social-errors";

const settings: ShareSettings = {
  channels: ["native", "whatsapp", "facebook", "copy"],
  templates: {
    product: "{nom} – {prix_promo} {lien}",
    category: "{nom} {lien}",
    brand: "{nom} {lien}",
    series: "{nom} {lien}",
    campaign: "{nom} {lien}",
    page: "{nom} {lien}",
    ambassador: "{nom} {lien}",
    reward: "{nom} {lien}",
  },
  hashtags: "#LTDD #LeTempsDeDieu",
  defaultImageId: null,
  galleryIds: [],
};

const subject: ShareSubject = {
  contentType: "product",
  contentId: "p1",
  name: "Hoodie Les Horloges",
  brand: "LTDD",
  referencePrice: "20 000 FCFA",
  displayedPrice: "15 000 FCFA",
  path: "/store/produit/hoodie-les-horloges",
};
const context = { origin: "https://ltdd.example", insteadOf: "au lieu de" };

describe("buildShare", () => {
  it("[FO-08.1] lists the enabled channels in the configured order with ready links", () => {
    const share = buildShare(settings, subject, context);
    expect(share.channels.map((channel) => channel.channel)).toEqual(["native", "whatsapp", "facebook", "copy"]);
    const whatsapp = share.channels.find((channel) => channel.channel === "whatsapp");
    expect(whatsapp?.href).toMatch(/^https:\/\/wa\.me\/\?text=/);
    const facebook = share.channels.find((channel) => channel.channel === "facebook");
    expect(facebook?.href).toContain("https://www.facebook.com/sharer/sharer.php?u=");
  });

  it("[FO-08.2] a disabled channel disappears and a new order is followed", () => {
    const share = buildShare({ ...settings, channels: ["copy", "facebook"] }, subject, context);
    expect(share.channels.map((channel) => channel.channel)).toEqual(["copy", "facebook"]);
  });

  it("[FO-08.4] every shared link carries the utm of its channel and of the content type", () => {
    const share = buildShare(settings, subject, context);
    const byChannel = Object.fromEntries(share.channels.map((channel) => [channel.channel, channel.url]));
    expect(byChannel.whatsapp).toBe("https://ltdd.example/store/produit/hoodie-les-horloges?utm_source=whatsapp&utm_medium=partage&utm_campaign=produit");
    expect(byChannel.native).toContain("utm_source=natif");
    expect(byChannel.copy).toContain("utm_source=copie");
  });

  it("puts the displayed price, the reference price when discounted, and the hashtags in the text", () => {
    const whatsapp = buildShare(settings, subject, context).channels.find((channel) => channel.channel === "whatsapp");
    expect(whatsapp?.text).toBe(
      "Hoodie Les Horloges – 15 000 FCFA (au lieu de 20 000 FCFA) https://ltdd.example/store/produit/hoodie-les-horloges?utm_source=whatsapp&utm_medium=partage&utm_campaign=produit #LTDD #LeTempsDeDieu",
    );
  });

  it("shows the plain price when there is no discount", () => {
    const share = buildShare(settings, { ...subject, displayedPrice: "20 000 FCFA" }, context);
    expect(share.channels[1]?.text).toContain("– 20 000 FCFA https://");
  });

  it("keeps the link out of the native text, which has its own url", () => {
    const native = buildShare(settings, subject, context).channels[0];
    expect(native?.text).toBe("Hoodie Les Horloges – 15 000 FCFA (au lieu de 20 000 FCFA) #LTDD #LeTempsDeDieu");
    expect(native?.url).toContain("utm_source=natif");
  });

  it("[FO-08.6] never writes the former hashtag", () => {
    const share = buildShare(settings, subject, context);
    for (const channel of share.channels) expect(channel.text.toLowerCase()).not.toContain("toujoursbientravailleretattendre");
  });
});

describe("withUtm", () => {
  it("keeps an existing query string", () => {
    expect(withUtm("https://a.cm/store?page=2", "facebook", "serie")).toBe("https://a.cm/store?page=2&utm_source=facebook&utm_medium=partage&utm_campaign=serie");
  });
});

describe("validateShareSettings", () => {
  it("[BO-08.4] refuses the former hashtag in the hashtags and in a template", () => {
    expect(() => validateShareSettings({ ...settings, hashtags: "#LTDD #ToujoursBienTravaillerEtAttendre" })).toThrow(ShareSettingsInvalid);
    expect(() => validateShareSettings({ ...settings, templates: { ...settings.templates, page: "{nom} {lien} #toujoursbientravaillertetattendre #ToujoursBienTravaillerEtAttendre" } })).toThrow(ShareSettingsInvalid);
  });

  it("refuses an unknown or duplicated channel and a template without link", () => {
    expect(() => validateShareSettings({ ...settings, channels: ["facebook", "facebook"] })).toThrow(ShareSettingsInvalid);
    expect(() => validateShareSettings({ ...settings, channels: ["myspace" as never] })).toThrow(ShareSettingsInvalid);
    expect(() => validateShareSettings({ ...settings, templates: { ...settings.templates, product: "{nom}" } })).toThrow(ShareSettingsInvalid);
  });

  it("refuses hashtags that are not words starting with #", () => {
    expect(() => validateShareSettings({ ...settings, hashtags: "LTDD <b>" })).toThrow(ShareSettingsInvalid);
  });

  it("accepts the defaults", () => {
    expect(validateShareSettings(settings).hashtags).toBe("#LTDD #LeTempsDeDieu");
  });
});
