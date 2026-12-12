// What the orders module reads from Settings (decisions D3 and D6): plugged on the public SettingsReader port
// by the composition root. An empty number means "numéro non configuré" (docs/front-office/06 §6).
export type OrderingSettings = {
  whatsAppNumber: string;
  introduction: string;
  closing: string;
  referencePrefix: string;
  expirationDays: number;
};

export interface OrderSettings {
  get(): Promise<OrderingSettings>;
}
