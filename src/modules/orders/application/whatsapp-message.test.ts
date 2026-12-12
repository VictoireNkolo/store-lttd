import { describe, expect, it } from "vitest";
import { getMessages } from "@/shared/i18n/messages";
import { computeTotals, type OrderLine } from "./order";
import { buildWhatsAppMessage, MAX_MESSAGE_LENGTH, whatsAppUrls, type MessageInput } from "./whatsapp-message";

const labels = getMessages().commerce.whatsApp;
const settings = { introduction: "Bonjour LTDD,", closing: "(Message envoyé depuis le site)" };
// formatPrice uses a narrow no-break space between thousands and a no-break space before FCFA.
const p = (text: string) => text.replace(/(\d) (\d{3})/g, "$1 $2").replace(/ FCFA/g, " FCFA");

function aLine(overrides: Partial<OrderLine> = {}): OrderLine {
  return {
    variantId: "v1",
    productId: "p1",
    productRef: "LTDD-TS-010",
    productName: "T-shirt Bandeau",
    brandName: "LTDD",
    color: "Noir",
    size: "L",
    quantity: 1,
    unitPrice: 7_000,
    basePrice: 10_000,
    campaignId: "c1",
    campaignName: "Soldes",
    ...overrides,
  };
}

function anInput(overrides: Partial<MessageInput> = {}): MessageInput {
  const lines = overrides.lines ?? [aLine()];
  return {
    reference: "CMD-261201-0007",
    customer: { name: "Arnaud Mbarga", phone: "237677123456", email: null },
    fulfillment: { mode: "delivery", zoneId: "z1", zoneName: "Yaoundé (centre et quartiers proches)", address: "près du carrefour Tam-tam" },
    lines,
    totals: computeTotals(lines, 1_000),
    customerNote: "",
    ...overrides,
  };
}

describe("WhatsApp message (docs/front-office/06 §5)", () => {
  it("[FO-06.4] follows the format of the specification, with the frozen prices and the order reference", () => {
    expect(buildWhatsAppMessage(anInput(), labels, settings)).toBe(
      p(`Bonjour LTDD, je souhaite passer la commande suivante :

Référence : CMD-261201-0007
Client : Arnaud Mbarga
Téléphone : 677 12 34 56
Ville / quartier : Yaoundé (centre et quartiers proches), près du carrefour Tam-tam

Articles :
- T-shirt Bandeau (LTDD-TS-010) – LTDD – Taille : L – Couleur : Noir – Qté : 1 – PU : 7 000 FCFA

Sous-total : 10 000 FCFA
Remise : 3 000 FCFA
Livraison : 1 000 FCFA
TOTAL : 8 000 FCFA

Mode de réception : Livraison
Commentaire : -

Merci de me confirmer la disponibilité et les modalités de règlement.
(Message envoyé depuis le site)`),
    );
  });

  it("[BO-09.7] says « À confirmer » for a zone without fee and adds « + livraison » to the total", () => {
    const lines = [aLine()];
    const message = buildWhatsAppMessage(anInput({ totals: computeTotals(lines, null) }), labels, settings);

    expect(message).toContain("Livraison : À confirmer");
    expect(message).toContain(p("TOTAL : 7 000 FCFA + livraison"));
  });

  it("describes a pickup as free, with the comment of the customer", () => {
    const lines = [aLine()];
    const message = buildWhatsAppMessage(
      anInput({ fulfillment: { mode: "pickup", zoneId: null, zoneName: null, address: "" }, totals: computeTotals(lines, 0), customerNote: "Taille ajustée svp" }),
      labels,
      settings,
    );

    expect(message).toContain("Ville / quartier : Retrait en boutique");
    expect(message).toContain("Livraison : Retrait (gratuit)");
    expect(message).toContain("Mode de réception : Retrait");
    expect(message).toContain("Commentaire : Taille ajustée svp");
    expect(message).not.toContain("+ livraison");
  });

  it("[FO-06.4] switches to the compact version beyond 1 800 characters, keeping the reference and the total", () => {
    const lines = Array.from({ length: 30 }, (_, index) => aLine({ variantId: `v${index}`, quantity: 2 }));
    const message = buildWhatsAppMessage(anInput({ lines, totals: computeTotals(lines, 1_000) }), labels, settings);

    expect(message.length).toBeLessThanOrEqual(MAX_MESSAGE_LENGTH);
    expect(message).toContain("Référence : CMD-261201-0007");
    expect(message).toContain("Nombre d'articles : 60");
    expect(message).toContain(p("TOTAL : 421 000 FCFA"));
    expect(message).not.toContain("T-shirt Bandeau");
  });

  it("builds the wa.me and WhatsApp Web links with the encoded message", () => {
    expect(whatsAppUrls("237679175746", "Bonjour & merci")).toEqual({
      app: "https://wa.me/237679175746?text=Bonjour%20%26%20merci",
      web: "https://web.whatsapp.com/send?phone=237679175746&text=Bonjour%20%26%20merci",
    });
  });
});
