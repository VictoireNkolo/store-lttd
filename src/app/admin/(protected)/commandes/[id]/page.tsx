import { ChevronLeft, MessageCircle, Printer } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { orders } from "@/composition-root";
import { adjustOrderAction, saveInternalNoteAction } from "@/modules/orders/adapters/in/next/order-actions";
import { CopyTextButton } from "@/modules/orders/adapters/ui/copy-text-button";
import { ORDER_DATE_TIME, ORDER_STATUS_TONES } from "@/modules/orders/adapters/ui/order-format";
import { OrderStatusActions } from "@/modules/orders/adapters/ui/order-status-actions";
import { manualTransitions } from "@/modules/orders/application/order";
import { formatCameroonPhone } from "@/modules/orders/application/phone";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { getMessages } from "@/shared/i18n/messages";
import { fcfa, formatPrice } from "@/shared/kernel/money";
import { ActionForm } from "@/shared/ui/action-form";
import { buttonClasses } from "@/shared/ui/button";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { StatusBadge } from "@/shared/ui/status-badge";
import { TextAreaField } from "@/shared/ui/text-area-field";
import { TextField } from "@/shared/ui/text-field";

type Params = Promise<{ id: string }>;

const price = (amount: number) => formatPrice(fcfa(amount));

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const order = await orders.queries.detail((await params).id);
  return { title: order?.reference ?? getMessages().commerce.admin.orders.title };
}

function Panel({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`flex flex-col gap-3 rounded-m border border-border bg-surface p-4 ${className ?? ""}`}>
      <h2 className="font-heading text-small font-bold uppercase tracking-widest">{title}</h2>
      {children}
    </section>
  );
}

// Detail of an order (docs/back-office/09 §1): frozen lines, amounts, the exact WhatsApp message, history, actions.
export default async function OrderDetailPage({ params }: { params: Params }) {
  const actor = await requireAdminPermission("orders", "read");
  const order = await orders.queries.detail((await params).id);
  if (!order) notFound();
  const messages = getMessages();
  const text = messages.commerce.admin.orders;
  const canManage = can(actor.permissions, "orders", "manage");
  const transitions = manualTransitions(order.status).filter((status): status is "confirmed" | "preparing" | "delivered" | "cancelled" => status !== "submitted" && status !== "expired");
  const origin = order.utmSource ? Object.values(order.utmSource).join(" · ") : text.direct;

  return (
    <section className="flex flex-col gap-5">
      <Link href="/admin/commandes" className="inline-flex min-h-11 items-center gap-1 self-start text-small text-muted hover:text-text">
        <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
        {text.back}
      </Link>
      <header className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className="font-display text-h1 uppercase leading-tight">{order.reference}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-small text-muted">
            <StatusBadge tone={ORDER_STATUS_TONES[order.status]}>{text.status[order.status]}</StatusBadge>
            {ORDER_DATE_TIME.format(order.createdAt)} · {text.origin} : {origin}
          </p>
        </div>
        <Link href={`/admin/commandes/${order.id}/bon`} className={buttonClasses("outline")} target="_blank">
          <Printer size={20} strokeWidth={2} aria-hidden="true" />
          {text.print}
        </Link>
      </header>
      {canManage ? null : <ReadOnlyBanner>{messages.admin.common.readOnly}</ReadOnlyBanner>}

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title={text.customer}>
          <p className="font-semibold">{order.customer.name}</p>
          <p className="tabular-nums">{formatCameroonPhone(order.customer.phone)}</p>
          <p className="text-small text-muted">{order.customer.email ?? text.noEmail}</p>
          <a href={`https://wa.me/${order.customer.phone}`} target="_blank" rel="noopener noreferrer" className={buttonClasses("whatsapp", "sm", "self-start")}>
            <MessageCircle size={20} strokeWidth={2} aria-hidden="true" />
            {text.openWhatsApp}
          </a>
        </Panel>
        <Panel title={text.reception}>
          {order.fulfillment.mode === "pickup" ? (
            <p>{text.pickup}</p>
          ) : (
            <>
              <p>
                {text.zone} : {order.fulfillment.zoneName ?? "-"}
              </p>
              <p className="text-small">
                {text.address} : {order.fulfillment.address || "-"}
              </p>
            </>
          )}
        </Panel>
        <Panel title={text.amounts}>
          <dl className="flex flex-col gap-1 text-small" data-testid="order-amounts">
            <div className="flex justify-between gap-3">
              <dt>{text.subtotal}</dt>
              <dd className="tabular-nums">{price(order.subtotal)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>{text.discount}</dt>
              <dd className="tabular-nums">−{price(order.discount)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>{text.deliveryFee}</dt>
              <dd className="tabular-nums">{order.deliveryFee === null ? text.toConfirm : price(order.deliveryFee)}</dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-border pt-2 font-heading font-black">
              <dt>{text.total}</dt>
              <dd className="tabular-nums">{price(order.total)}</dd>
            </div>
          </dl>
        </Panel>
      </div>

      <Panel title={text.items}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-small">
            <thead className="text-caption uppercase text-muted">
              <tr>
                <th scope="col" className="py-2 pr-3">{text.lineColumns.product}</th>
                <th scope="col" className="py-2 pr-3">{text.lineColumns.variant}</th>
                <th scope="col" className="py-2 pr-3 text-right">{text.lineColumns.quantity}</th>
                <th scope="col" className="py-2 pr-3 text-right">{text.lineColumns.unitPrice}</th>
                <th scope="col" className="py-2 pr-3 text-right">{text.lineColumns.basePrice}</th>
                <th scope="col" className="py-2 pr-3">{text.lineColumns.campaign}</th>
                <th scope="col" className="py-2 text-right">{text.lineColumns.lineTotal}</th>
              </tr>
            </thead>
            <tbody>
              {order.lines.map((line) => (
                <tr key={line.id} className="border-t border-border">
                  <td className="py-2 pr-3">
                    {line.productName} <span className="block text-caption text-muted">{line.productRef}</span>
                  </td>
                  <td className="py-2 pr-3">
                    {line.color} · {line.size}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">{line.quantity}</td>
                  <td className="whitespace-nowrap py-2 pr-3 text-right font-bold tabular-nums">{price(line.unitPrice)}</td>
                  <td className="whitespace-nowrap py-2 pr-3 text-right tabular-nums">{price(line.basePrice)}</td>
                  <td className="py-2 pr-3">{line.campaignName ?? "-"}</td>
                  <td className="whitespace-nowrap py-2 text-right tabular-nums">{price(line.unitPrice * line.quantity)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={text.actions}>
          {canManage ? <OrderStatusActions orderId={order.id} transitions={transitions} /> : <p className="text-small text-muted">{text.status[order.status]}</p>}
        </Panel>
        <Panel title={text.history}>
          <ol className="flex flex-col gap-2 text-small" data-testid="order-history">
            {order.history.map((entry, index) => (
              <li key={`${entry.status}-${index}`} className="flex flex-wrap items-center gap-2">
                <StatusBadge tone={ORDER_STATUS_TONES[entry.status]}>{text.status[entry.status]}</StatusBadge>
                <span className="text-muted">{ORDER_DATE_TIME.format(entry.changedAt)}</span>
                <span>{entry.authorName ? text.byAuthor.replace("{name}", entry.authorName) : entry.status === "submitted" ? text.byCustomer : text.bySystem}</span>
                {entry.note ? <span className="w-full text-caption text-muted">{entry.note}</span> : null}
              </li>
            ))}
          </ol>
        </Panel>
      </div>

      {canManage && order.status === "submitted" ? (
        <Panel title={text.adjust}>
          <p className="text-small text-muted">{text.adjustText}</p>
          <ActionForm action={adjustOrderAction} submitLabel={text.adjustSave}>
            <input type="hidden" name="orderId" value={order.id} />
            {order.fulfillment.mode === "delivery" ? (
              <TextField label={text.deliveryFeeField} name="deliveryFee" type="number" min={0} inputMode="numeric" defaultValue={order.deliveryFee ?? ""} />
            ) : null}
            {order.lines.map((line) => (
              <TextField
                key={line.id}
                label={text.quantityOf.replace("{name}", line.productName).replace("{color}", line.color).replace("{size}", line.size)}
                name={`quantity_${line.id}`}
                type="number"
                min={0}
                max={99}
                inputMode="numeric"
                defaultValue={line.quantity}
              />
            ))}
          </ActionForm>
        </Panel>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={text.message}>
          <pre className="whitespace-pre-wrap break-words rounded-m bg-surface-2 p-3 font-body text-small" data-testid="order-message">
            {order.whatsAppMessage}
          </pre>
          <CopyTextButton value={order.whatsAppMessage} label={text.copy} copiedLabel={text.copied} />
        </Panel>
        <Panel title={text.customerNote}>
          <p className="whitespace-pre-line text-small">{order.customerNote || text.noNote}</p>
          {canManage ? (
            <ActionForm action={saveInternalNoteAction} submitLabel={text.saveNote} fieldsClassName="flex flex-col gap-2">
              <input type="hidden" name="orderId" value={order.id} />
              <TextAreaField label={text.internalNote} name="internalNote" defaultValue={order.internalNote} maxLength={2000} />
            </ActionForm>
          ) : (
            <p className="whitespace-pre-line text-small text-muted">{order.internalNote}</p>
          )}
        </Panel>
      </div>
    </section>
  );
}
