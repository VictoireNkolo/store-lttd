import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { orders, settings } from "@/composition-root";
import { formatCameroonPhone } from "@/modules/orders/application/phone";
import { ORDER_DATE_TIME } from "@/modules/orders/adapters/ui/order-format";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { getMessages } from "@/shared/i18n/messages";
import { fcfa, formatPrice } from "@/shared/kernel/money";
import Image from "next/image";
import { TricolorBand } from "@/shared/ui/tricolor-band";

type Params = Promise<{ id: string }>;

const price = (amount: number) => formatPrice(fcfa(amount));

export const metadata: Metadata = { title: getMessages().commerce.admin.orders.printTitle };

// Printable A4 order form in the LTDD colors (BO-09.8): the stored values only, nothing recomputed.
export default async function OrderPrintPage({ params }: { params: Params }) {
  await requireAdminPermission("orders", "read");
  const order = await orders.queries.detail((await params).id);
  if (!order) notFound();
  const [identity, contact] = await Promise.all([settings.reader.get("identity"), settings.reader.get("contactDetails")]);
  const text = getMessages().commerce.admin.orders;

  return (
    <article className="flex flex-col gap-5 text-small">
      <TricolorBand />
      <header className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <Image src={identity.logoLightUrl} alt={identity.shopName} width={136} height={90} className="h-auto w-24" unoptimized />
          <p>{identity.shopName}</p>
          <p>{contact.address}</p>
          <p>{contact.phone}</p>
        </div>
        <div className="text-right">
          <h1 className="font-display text-h2 uppercase">{text.printTitle}</h1>
          <p className="font-heading font-bold">{order.reference}</p>
          <p>{text.printDate.replace("{date}", ORDER_DATE_TIME.format(order.createdAt))}</p>
          <p>{text.status[order.status]}</p>
        </div>
      </header>
      <section className="grid grid-cols-2 gap-4">
        <div>
          <h2 className="font-heading font-bold uppercase">{text.customer}</h2>
          <p>{order.customer.name}</p>
          <p>{formatCameroonPhone(order.customer.phone)}</p>
          {order.customer.email ? <p>{order.customer.email}</p> : null}
        </div>
        <div>
          <h2 className="font-heading font-bold uppercase">{text.reception}</h2>
          {order.fulfillment.mode === "pickup" ? (
            <p>{text.pickup}</p>
          ) : (
            <>
              <p>{order.fulfillment.zoneName}</p>
              <p>{order.fulfillment.address}</p>
            </>
          )}
        </div>
      </section>
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b-2 border-ltdd-noir">
            <th scope="col" className="py-1 pr-2">{text.lineColumns.product}</th>
            <th scope="col" className="py-1 pr-2">{text.lineColumns.variant}</th>
            <th scope="col" className="py-1 pr-2 text-right">{text.lineColumns.quantity}</th>
            <th scope="col" className="py-1 pr-2 text-right">{text.lineColumns.unitPrice}</th>
            <th scope="col" className="py-1 text-right">{text.lineColumns.lineTotal}</th>
          </tr>
        </thead>
        <tbody>
          {order.lines.map((line) => (
            <tr key={line.id} className="border-b border-ltdd-acier">
              <td className="py-1 pr-2">
                {line.productName} ({line.productRef})
              </td>
              <td className="py-1 pr-2">
                {line.color} · {line.size}
              </td>
              <td className="py-1 pr-2 text-right">{line.quantity}</td>
              <td className="whitespace-nowrap py-1 pr-2 text-right">{price(line.unitPrice)}</td>
              <td className="whitespace-nowrap py-1 text-right">{price(line.unitPrice * line.quantity)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="ml-auto flex w-64 flex-col gap-1">
        <div className="flex justify-between">
          <dt>{text.subtotal}</dt>
          <dd>{price(order.subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>{text.discount}</dt>
          <dd>−{price(order.discount)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>{text.deliveryFee}</dt>
          <dd>{order.deliveryFee === null ? text.toConfirm : price(order.deliveryFee)}</dd>
        </div>
        <div className="flex justify-between border-t-2 border-ltdd-noir pt-1 font-heading font-black">
          <dt>{text.total}</dt>
          <dd>{price(order.total)}</dd>
        </div>
      </dl>
      {order.customerNote ? (
        <p>
          <span className="font-bold">{text.customerNote} : </span>
          {order.customerNote}
        </p>
      ) : null}
      <p className="text-center italic">{identity.brandMotto}</p>
    </article>
  );
}
