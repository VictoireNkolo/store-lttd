import { MediaPicker } from "@/modules/media/adapters/ui/media-picker";
import type { MediaSummary } from "@/modules/media/ports/media-summary";
import { getMessages } from "@/shared/i18n/messages";
import { ActionForm } from "@/shared/ui/action-form";
import { CheckboxField } from "@/shared/ui/checkbox-field";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { TextAreaField } from "@/shared/ui/text-area-field";
import { TextField } from "@/shared/ui/text-field";
import { GALLERY_MAX, SHARE_CHANNELS, SHARE_CONTENT_TYPES, type ShareSettings } from "../../../application/share";
import { saveShareSettingsAction } from "../../in/next/social-actions";
import { SharePreview } from "./share-preview";

type ShareTabProps = { settings: ShareSettings; defaultImage: MediaSummary[]; gallery: MediaSummary[]; canManage: boolean; origin: string };

// BO-08 §2: channels and their order, text per content type, hashtags, default share image, home gallery.
export function ShareTab({ settings, defaultImage, gallery, canManage, origin }: ShareTabProps) {
  const text = getMessages().social;
  const t = text.admin.share;
  const orderOf = (channel: (typeof SHARE_CHANNELS)[number], fallback: number) => {
    const index = settings.channels.indexOf(channel);
    return index >= 0 ? index + 1 : settings.channels.length + fallback + 1;
  };

  const fields = (
    <>
      <fieldset className="flex flex-col gap-2 md:col-span-2">
        <legend className="font-heading text-small font-bold uppercase tracking-widest">{t.channelsTitle}</legend>
        <p className="text-small text-muted">{t.channelsHint}</p>
        <ul className="grid gap-2 md:grid-cols-2">
          {SHARE_CHANNELS.map((channel, index) => (
            <li key={channel} className="flex flex-wrap items-center gap-3 rounded-m border border-border p-2">
              <CheckboxField name={`channel_${channel}`} defaultChecked={settings.channels.includes(channel)} label={`${t.channelEnabled} : ${text.storefront.share.channels[channel]}`} />
              <TextField label={t.channelPosition} name={`position_${channel}`} type="number" min={1} max={99} inputMode="numeric" defaultValue={orderOf(channel, index)} className="w-24" />
            </li>
          ))}
        </ul>
      </fieldset>

      <fieldset className="flex flex-col gap-3 md:col-span-2">
        <legend className="font-heading text-small font-bold uppercase tracking-widest">{t.templatesTitle}</legend>
        <p className="text-small text-muted">{t.templateHint}</p>
        {SHARE_CONTENT_TYPES.map((type) => (
          <TextAreaField key={type} label={t.contentTypes[type]} name={`template_${type}`} rows={2} maxLength={280} defaultValue={settings.templates[type]} required />
        ))}
      </fieldset>

      <TextField label={t.hashtags} name="hashtags" maxLength={120} defaultValue={settings.hashtags} hint={t.hashtagsHint} className="md:col-span-2" />
      <MediaPicker name="defaultImageId" label={t.defaultImage} initial={defaultImage} folder="brand" kind="image" readOnly={!canManage} />
      <MediaPicker name="galleryIds" label={`${t.gallery} (${GALLERY_MAX})`} initial={gallery} multiple folder="other" kind="image" readOnly={!canManage} />
    </>
  );

  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-prose text-small text-muted">{t.intro}</p>
      {canManage ? (
        <>
          <ActionForm action={saveShareSettingsAction} submitLabel={t.save} variant="primary">
            {fields}
          </ActionForm>
          <SharePreview origin={origin} />
        </>
      ) : (
        <>
          <ReadOnlyBanner>{getMessages().admin.common.readOnly}</ReadOnlyBanner>
          <fieldset disabled className="grid gap-4 md:grid-cols-2">
            {fields}
          </fieldset>
        </>
      )}
    </div>
  );
}
