import type { Metadata } from "next";
import { delivery } from "@/composition-root";
import { deleteZoneAction, saveDeliveryOptionsAction, saveZoneAction } from "@/modules/delivery/adapters/in/next/delivery-actions";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { getMessages } from "@/shared/i18n/messages";
import { fcfa, formatPrice } from "@/shared/kernel/money";
import { ActionForm } from "@/shared/ui/action-form";
import { ItemPanel } from "@/shared/ui/admin-tabs";
import { CheckboxField } from "@/shared/ui/checkbox-field";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { SelectField } from "@/shared/ui/select-field";
import { PUBLICATION_TONES, StatusBadge } from "@/shared/ui/status-badge";
import { TextAreaField } from "@/shared/ui/text-area-field";
import { TextField } from "@/shared/ui/text-field";

export const metadata: Metadata = { title: getMessages().commerce.admin.delivery.title };

const STATUSES = ["published", "hidden", "draft"] as const;

type Zone = Awaited<ReturnType<typeof delivery.zones>>[number];

function ZoneFields({ zone }: { zone?: Zone }) {
  const messages = getMessages();
  const text = messages.commerce.admin.delivery;
  return (
    <>
      {zone ? <input type="hidden" name="zoneId" value={zone.id} /> : null}
      <TextField label={text.zoneName} name="name" required defaultValue={zone?.name} />
      <TextField label={text.zoneFee} name="fee" type="number" min={0} inputMode="numeric" defaultValue={zone?.fee ?? ""} />
      <TextField label={text.zoneLeadTime} name="leadTime" defaultValue={zone?.leadTime} />
      <TextField label={text.zonePosition} name="position" type="number" min={0} inputMode="numeric" defaultValue={zone?.position ?? 0} />
      <SelectField label={text.zoneStatus} name="status" defaultValue={zone?.status ?? "published"} options={STATUSES.map((status) => ({ value: status, label: messages.admin.status[status] }))} />
    </>
  );
}

// /admin/livraison (docs/back-office/09 §3): reception modes, form rules and delivery zones.
export default async function DeliveryPage() {
  const actor = await requireAdminPermission("delivery", "read");
  const messages = getMessages();
  const text = messages.commerce.admin.delivery;
  const canManage = can(actor.permissions, "delivery", "manage");
  const [options, zones] = await Promise.all([delivery.options(), delivery.zones()]);

  const optionFields = (
    <>
      <CheckboxField name="deliveryEnabled" defaultChecked={options.deliveryEnabled} label={text.deliveryEnabled} />
      <CheckboxField name="pickupEnabled" defaultChecked={options.pickupEnabled} label={text.pickupEnabled} />
      <TextField label={text.pickupAddress} name="pickupAddress" defaultValue={options.pickupAddress} className="md:col-span-2" />
      <CheckboxField name="emailRequired" defaultChecked={options.emailRequired} label={text.emailRequired} />
      <CheckboxField name="addressRequired" defaultChecked={options.addressRequired} label={text.addressRequired} />
      <TextAreaField label={text.checkoutNotice} name="checkoutNotice" defaultValue={options.checkoutNotice} className="md:col-span-2" />
      <TextAreaField label={text.cartReassurance} name="cartReassurance" maxLength={400} defaultValue={options.cartReassurance} hint={text.cartReassuranceHint} className="md:col-span-2" />
      <TextField label={text.confirmationTitle} name="confirmationTitle" required maxLength={80} defaultValue={options.confirmationTitle} />
      <TextField label={text.confirmationLabel} name="confirmationLabel" required maxLength={120} defaultValue={options.confirmationLabel} />
      <TextAreaField label={text.confirmationText} name="confirmationText" required maxLength={400} defaultValue={options.confirmationText} className="md:col-span-2" />
    </>
  );

  return (
    <section className="flex flex-col gap-5">
      <header className="max-w-prose">
        <h1 className="font-display text-h1 uppercase leading-tight">{text.title}</h1>
        <p className="mt-2 text-small text-muted">{text.intro}</p>
      </header>
      {canManage ? null : <ReadOnlyBanner>{messages.admin.common.readOnly}</ReadOnlyBanner>}

      <section className="flex flex-col gap-4 rounded-m border border-border bg-surface p-4" aria-labelledby="delivery-modes">
        <h2 id="delivery-modes" className="font-heading text-small font-bold uppercase tracking-widest">
          {text.modesTitle}
        </h2>
        {canManage ? (
          <ActionForm action={saveDeliveryOptionsAction} submitLabel={messages.admin.common.save}>
            {optionFields}
          </ActionForm>
        ) : (
          <fieldset disabled className="grid gap-4 md:grid-cols-2">
            {optionFields}
          </fieldset>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="delivery-zones">
        <h2 id="delivery-zones" className="font-heading text-small font-bold uppercase tracking-widest">
          {text.zonesTitle}
        </h2>
        <ul className="flex flex-col gap-3">
          {zones.map((zone) => (
            <li key={zone.id}>
              <ItemPanel
                summary={
                  <>
                    <span className="font-semibold">{zone.name}</span>
                    <span className="text-small tabular-nums">{zone.fee === null ? text.toConfirm : formatPrice(fcfa(zone.fee))}</span>
                    <span className="text-small text-muted">{zone.leadTime}</span>
                    <StatusBadge tone={PUBLICATION_TONES[zone.status]}>{messages.admin.status[zone.status]}</StatusBadge>
                  </>
                }
              >
                {canManage ? (
                  <>
                    <ActionForm action={saveZoneAction} submitLabel={messages.admin.common.save}>
                      <ZoneFields zone={zone} />
                    </ActionForm>
                    <ActionForm
                      action={deleteZoneAction}
                      submitLabel={text.deleteZone}
                      variant="danger"
                      fieldsClassName="contents"
                      confirm={{ title: text.deleteZoneTitle, message: text.deleteZoneText, confirmLabel: text.deleteZone }}
                    >
                      <input type="hidden" name="zoneId" value={zone.id} />
                    </ActionForm>
                  </>
                ) : (
                  <fieldset disabled className="grid gap-4 md:grid-cols-2">
                    <ZoneFields zone={zone} />
                  </fieldset>
                )}
              </ItemPanel>
            </li>
          ))}
        </ul>
        {canManage ? (
          <ItemPanel summary={<span className="font-semibold">{text.addZone}</span>}>
            <ActionForm action={saveZoneAction} submitLabel={text.addZone} resetOnSuccess>
              <ZoneFields />
            </ActionForm>
          </ItemPanel>
        ) : null}
      </section>
    </section>
  );
}
