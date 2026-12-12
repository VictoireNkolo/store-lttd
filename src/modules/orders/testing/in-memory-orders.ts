import type { Order, OrderHistoryEntry } from "../application/order";
import type { NewOrder, OrderReceipt, OrderRepository, OrderUpdate } from "../ports/order-repository";
import type { OrderingSettings, OrderSettings } from "../ports/order-settings";

export class InMemoryOrderRepository implements OrderRepository {
  readonly orders = new Map<string, Order & { idempotencyKey: string | null }>();
  private readonly counters = new Map<string, number>();
  private sequence = 0;

  async nextReferenceNumber(day: string): Promise<number> {
    const next = (this.counters.get(day) ?? 0) + 1;
    this.counters.set(day, next);
    return next;
  }

  async findReceiptByIdempotencyKey(key: string): Promise<OrderReceipt | null> {
    const order = [...this.orders.values()].find((candidate) => candidate.idempotencyKey === key);
    return order ? { reference: order.reference, whatsAppMessage: order.whatsAppMessage } : null;
  }

  async create(order: NewOrder): Promise<string> {
    const id = `o${++this.sequence}`;
    const { history, ...rest } = order;
    this.orders.set(id, {
      ...rest,
      id,
      lines: order.lines.map((line, index) => ({ ...line, id: `${id}-l${index + 1}` })),
      internalNote: "",
      status: "submitted",
      history: [history],
    });
    return id;
  }

  async findById(id: string): Promise<Order | null> {
    return this.orders.get(id) ?? null;
  }

  async update(id: string, changes: OrderUpdate, _actorId: string | null, history?: OrderHistoryEntry): Promise<void> {
    const order = this.orders.get(id);
    if (!order) return;
    this.orders.set(id, {
      ...order,
      ...(changes.status ? { status: changes.status } : {}),
      ...(changes.stockReserved !== undefined ? { stockReserved: changes.stockReserved } : {}),
      ...(changes.internalNote !== undefined ? { internalNote: changes.internalNote } : {}),
      ...(changes.lines ? { lines: changes.lines } : {}),
      ...(changes.totals ?? {}),
      history: history ? [...order.history, history] : order.history,
    });
  }

  async findSubmittedBefore(date: Date): Promise<Order[]> {
    return [...this.orders.values()].filter((order) => order.status === "submitted" && order.createdAt < date);
  }

  byReference(reference: string): Order | undefined {
    return [...this.orders.values()].find((order) => order.reference === reference);
  }
}

export class FakeOrderSettings implements OrderSettings {
  values: OrderingSettings = {
    whatsAppNumber: "237679175746",
    introduction: "Bonjour LTDD,",
    closing: "(Message envoyé depuis le site)",
    referencePrefix: "CMD",
    expirationDays: 7,
  };

  async get(): Promise<OrderingSettings> {
    return { ...this.values };
  }
}
