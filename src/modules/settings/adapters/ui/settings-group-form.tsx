import { getMessages } from "@/shared/i18n/messages";
import { ActionForm } from "@/shared/ui/action-form";
import { buttonClasses } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/checkbox-field";
import { SelectField } from "@/shared/ui/select-field";
import { TextAreaField } from "@/shared/ui/text-area-field";
import { ORDER_RETENTION_MONTHS } from "@/shared/kernel/retention";
import { TextField } from "@/shared/ui/text-field";
import { whatsappLink } from "../../application/setting-rules";
import { ACCENT_COLORS, RETENTION_LIMITS, SESSION_IDLE_MINUTES_RANGE, type SettingsGroup, type SettingsValues } from "../../application/settings-groups";
import { saveSettingsAction } from "../in/next/settings-actions";

// The seo group has its own form, owned by the seo module (it needs the media picker and another permission).
type GenericGroup = Exclude<SettingsGroup, "seo">;

function Fields<G extends GenericGroup>({ group, values }: { group: G; values: SettingsValues[G] }) {
  const messages = getMessages().admin.settings;
  const fieldLabels = messages.fields[group] as Record<string, string>;
  const label = (field: string): string => fieldLabels[field] ?? field;

  switch (group) {
    case "identity": {
      const v = values as SettingsValues["identity"];
      return (
        <>
          <TextField label={label("shopName")} name="shopName" defaultValue={v.shopName} required maxLength={120} />
          <TextField label={label("brandMotto")} name="brandMotto" defaultValue={v.brandMotto} maxLength={200} />
          <TextField label={label("logoDarkUrl")} name="logoDarkUrl" defaultValue={v.logoDarkUrl} hint={messages.hints.logos} />
          <TextField label={label("logoLightUrl")} name="logoLightUrl" defaultValue={v.logoLightUrl} />
          <TextField label={label("faviconUrl")} name="faviconUrl" defaultValue={v.faviconUrl} />
        </>
      );
    }
    case "contactDetails": {
      const v = values as SettingsValues["contactDetails"];
      return (
        <>
          <TextField label={label("phone")} name="phone" defaultValue={v.phone} type="tel" />
          <TextField label={label("whatsappDisplay")} name="whatsappDisplay" defaultValue={v.whatsappDisplay} />
          <TextField label={label("email")} name="email" defaultValue={v.email} type="email" />
          <TextField label={label("mapUrl")} name="mapUrl" defaultValue={v.mapUrl} type="url" />
          <TextField label={label("address")} name="address" defaultValue={v.address} />
          <TextField label={label("hours")} name="hours" defaultValue={v.hours} />
        </>
      );
    }
    case "whatsapp": {
      const v = values as SettingsValues["whatsapp"];
      return (
        <>
          <TextField label={label("number")} name="number" defaultValue={v.number} required inputMode="numeric" hint={messages.hints.whatsappNumber} />
          <TextAreaField label={label("introduction")} name="introduction" defaultValue={v.introduction} />
          <TextAreaField label={label("closing")} name="closing" defaultValue={v.closing} />
        </>
      );
    }
    case "commerce": {
      const v = values as SettingsValues["commerce"];
      return (
        <>
          <TextField label={label("currency")} name="currency" defaultValue={v.currency} required maxLength={8} hint={messages.hints.priceFormat} />
          <TextField label={label("referencePrefix")} name="referencePrefix" defaultValue={v.referencePrefix} required maxLength={6} hint={messages.hints.referencePrefix} />
          <TextField label={label("requestExpirationDays")} name="requestExpirationDays" defaultValue={v.requestExpirationDays} required type="number" min={1} max={60} />
          <TextField
            label={label("lowStockThreshold")}
            name="lowStockThreshold"
            defaultValue={v.lowStockThreshold}
            required
            type="number"
            min={0}
            max={1000}
            hint={messages.hints.lowStockThreshold}
          />
        </>
      );
    }
    case "appearance": {
      const v = values as SettingsValues["appearance"];
      return (
        <>
          <SelectField
            label={label("defaultTheme")}
            name="defaultTheme"
            defaultValue={v.defaultTheme}
            options={(["dark", "light"] as const).map((theme) => ({ value: theme, label: messages.theme[theme] }))}
          />
          <SelectField
            label={label("accentColor")}
            name="accentColor"
            defaultValue={v.accentColor}
            options={ACCENT_COLORS.map((color) => ({ value: color, label: `${messages.accent[color]} (${color})` }))}
          />
          <CheckboxField name="animationsEnabled" defaultChecked={v.animationsEnabled} label={label("animationsEnabled")} className="md:col-span-2" />
        </>
      );
    }
    case "notifications": {
      const v = values as SettingsValues["notifications"];
      return (
        <>
          <TextAreaField label={label("orderEmails")} name="orderEmails" defaultValue={v.orderEmails.join("\n")} hint={messages.hints.emails} />
          <TextAreaField label={label("messageEmails")} name="messageEmails" defaultValue={v.messageEmails.join("\n")} hint={messages.hints.emails} />
          <TextAreaField label={label("lowStockEmails")} name="lowStockEmails" defaultValue={v.lowStockEmails.join("\n")} hint={messages.hints.emails} />
        </>
      );
    }
    case "maintenance": {
      const v = values as SettingsValues["maintenance"];
      return (
        <>
          <CheckboxField name="active" defaultChecked={v.active} label={label("active")} className="md:col-span-2" />
          <TextAreaField label={label("message")} name="message" defaultValue={v.message} className="md:col-span-2" />
        </>
      );
    }
    case "retention": {
      const v = values as SettingsValues["retention"];
      const months = RETENTION_LIMITS.months;
      const days = RETENTION_LIMITS.days;
      return (
        <>
          <TextField label={label("ordersMonths")} name="ordersMonths" defaultValue={v.ordersMonths} required type="number" min={ORDER_RETENTION_MONTHS.min} max={ORDER_RETENTION_MONTHS.max} hint={messages.hints.ordersMonths} />
          <TextField label={label("contactMessagesMonths")} name="contactMessagesMonths" defaultValue={v.contactMessagesMonths} required type="number" min={months.min} max={months.max} />
          <TextField label={label("auditMonths")} name="auditMonths" defaultValue={v.auditMonths} required type="number" min={months.min} max={months.max} hint={messages.hints.auditMonths} />
          <TextField label={label("trashDays")} name="trashDays" defaultValue={v.trashDays} required type="number" min={days.min} max={days.max} />
          <TextField label={label("orphanMediaDays")} name="orphanMediaDays" defaultValue={v.orphanMediaDays} required type="number" min={days.min} max={days.max} hint={messages.hints.orphanMediaDays} />
          <TextField label={label("readNotificationsDays")} name="readNotificationsDays" defaultValue={v.readNotificationsDays} required type="number" min={days.min} max={days.max} hint={messages.hints.readNotificationsDays} />
        </>
      );
    }
    case "security": {
      const v = values as SettingsValues["security"];
      return (
        <TextField
          label={label("sessionIdleMinutes")}
          name="sessionIdleMinutes"
          defaultValue={v.sessionIdleMinutes}
          required
          type="number"
          min={SESSION_IDLE_MINUTES_RANGE.min}
          max={SESSION_IDLE_MINUTES_RANGE.max}
          hint={messages.hints.sessionIdleMinutes}
        />
      );
    }
  }
}

type SettingsGroupFormProps<G extends GenericGroup> = { group: G; values: SettingsValues[G]; canManage: boolean };

// A group of settings: an editable form, or the same fields frozen for a read-only role (BO-02.4).
export function SettingsGroupForm<G extends GenericGroup>({ group, values, canManage }: SettingsGroupFormProps<G>) {
  const messages = getMessages().admin.settings;

  if (!canManage) {
    return (
      <fieldset disabled className="grid gap-4 md:grid-cols-2">
        <Fields group={group} values={values} />
      </fieldset>
    );
  }

  const whatsapp = values as unknown as SettingsValues["whatsapp"];
  const whatsappTest =
    group === "whatsapp" ? (
      <a
        href={whatsappLink(whatsapp.number, `${whatsapp.introduction} ${messages.whatsappTest.message} ${whatsapp.closing}`.trim())}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonClasses("whatsapp")}
      >
        {messages.whatsappTest.button}
        <span className="sr-only">{messages.whatsappTest.newTab}</span>
      </a>
    ) : undefined;

  return (
    <ActionForm
      action={saveSettingsAction}
      submitLabel={messages.save}
      variant="primary"
      extraActions={whatsappTest}
      confirm={
        group === "maintenance"
          ? {
              title: messages.maintenanceConfirm.title,
              message: messages.maintenanceConfirm.message,
              confirmLabel: messages.maintenanceConfirm.confirm,
              whenField: "active",
              whenValue: "on",
            }
          : undefined
      }
    >
      <input type="hidden" name="group" value={group} />
      <Fields group={group} values={values} />
    </ActionForm>
  );
}
