import { MediaPicker } from "@/modules/media/adapters/ui/media-picker";
import type { MediaSummary } from "@/modules/media/ports/media-summary";
import { getMessages } from "@/shared/i18n/messages";
import { ActionForm } from "@/shared/ui/action-form";
import { ItemPanel } from "@/shared/ui/admin-tabs";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/checkbox-field";
import { SelectField } from "@/shared/ui/select-field";
import { StatusBadge, type StatusTone } from "@/shared/ui/status-badge";
import { TextAreaField } from "@/shared/ui/text-area-field";
import { TextField } from "@/shared/ui/text-field";
import { publicationText } from "../../../application/share";
import type { PostAlert } from "../../../application/social-stats";
import { SOCIAL_NETWORKS, VISUAL_FORMATS, type PostStatus, type SocialPost, type VisualFormat } from "../../../application/social";
import { deletePostAction, markPublishedAction, savePostAction } from "../../in/next/social-actions";
import { CopyTextButton } from "./copy-text-button";

export type PostDraft = { title: string; contentType: string; contentId: string; link: string; text: string; sourceMediaId: string | null; contentName: string };

type PublicationsTabProps = {
  posts: SocialPost[];
  alerts: Record<string, PostAlert>;
  summaries: Map<string, MediaSummary>;
  products: { id: string; name: string }[];
  draft: PostDraft | null;
  canManage: boolean;
};

const STATUS_TONES: Record<PostStatus, StatusTone> = { draft: "neutral", scheduled: "primary", published: "success", failed: "danger" };
const DOUALA_OFFSET_MS = 3_600_000;

// Value of an `<input type="datetime-local">` in the shop's time zone (Africa/Douala, UTC+1 all year).
function localInput(date: Date | null): string {
  return date ? new Date(date.getTime() + DOUALA_OFFSET_MS).toISOString().slice(0, 16) : "";
}

type FieldsValues = {
  id?: string;
  title: string;
  contentType: string;
  contentId: string;
  link: string;
  networks: string[];
  texts: Record<string, string>;
  sourceMediaId: string | null;
  scheduledAt: Date | null;
};

function PostFields({ values, summaries, canManage }: { values: FieldsValues; summaries: Map<string, MediaSummary>; canManage: boolean }) {
  const text = getMessages().social;
  const t = text.admin.publications;
  const source = values.sourceMediaId ? summaries.get(values.sourceMediaId) : undefined;
  return (
    <>
      {values.id ? <input type="hidden" name="id" value={values.id} /> : null}
      <input type="hidden" name="contentType" value={values.contentType} />
      <input type="hidden" name="contentId" value={values.contentId} />
      <TextField label={t.fieldTitle} name="title" required maxLength={120} defaultValue={values.title} />
      <TextField label={t.link} name="link" type="url" inputMode="url" maxLength={500} defaultValue={values.link} hint={t.linkHint} />
      <fieldset className="flex flex-col gap-1 md:col-span-2">
        <legend className="font-heading text-caption font-bold uppercase tracking-widest text-muted">{t.networks}</legend>
        <div className="flex flex-wrap gap-x-4">
          {SOCIAL_NETWORKS.map((network) => (
            <CheckboxField key={network} name="networks" value={network} defaultChecked={values.networks.includes(network)} label={text.networks[network]} />
          ))}
        </div>
      </fieldset>
      <TextAreaField label={t.textDefault} name="text_default" required rows={5} maxLength={2200} defaultValue={values.texts.default ?? ""} hint={t.textHint} className="md:col-span-2" />
      {SOCIAL_NETWORKS.map((network) => (
        <TextAreaField key={network} label={t.textFor.replace("{network}", text.networks[network])} name={`text_${network}`} rows={3} maxLength={2200} defaultValue={values.texts[network] ?? ""} />
      ))}
      <MediaPicker name="sourceMediaId" label={t.source} initial={source ? [source] : []} folder="products" kind="image" readOnly={!canManage} />
      <TextField label={t.scheduledAt} name="scheduledAt" type="datetime-local" defaultValue={localInput(values.scheduledAt)} hint={t.scheduledHint} />
    </>
  );
}

function PostCard({ post, alert, summaries, canManage }: { post: SocialPost; alert: PostAlert | null; summaries: Map<string, MediaSummary>; canManage: boolean }) {
  const text = getMessages().social;
  const t = text.admin.publications;
  return (
    <ItemPanel
      summary={
        <>
          <span className="font-semibold">{post.title}</span>
          {post.networks.map((network) => {
            const status = post.statusByNetwork[network]?.status ?? "draft";
            return (
              <StatusBadge key={network} tone={STATUS_TONES[status]}>
                {t.statusFor.replace("{network}", text.networks[network]).replace("{status}", t.statuses[status])}
              </StatusBadge>
            );
          })}
          {alert ? <StatusBadge tone="danger">{alert === "soldOut" ? t.alertSoldOut : t.alertHidden}</StatusBadge> : null}
        </>
      }
    >
      {alert ? (
        <p role="alert" className="rounded-m border border-danger px-3 py-2 text-small">
          {alert === "soldOut" ? t.alertSoldOut : t.alertHidden}
        </p>
      ) : null}

      <section aria-label={t.textsTitle} className="flex flex-col gap-3">
        {post.networks.map((network) => {
          const body = publicationText(post.texts[network] || post.texts.default || "", post.link, network);
          const state = post.statusByNetwork[network];
          return (
            <div key={network} data-post-network={network} className="flex flex-col gap-2 rounded-m border border-border p-3">
              <p className="font-heading text-caption font-bold uppercase tracking-widest text-muted">{t.readyText.replace("{network}", text.networks[network])}</p>
              <pre className="whitespace-pre-wrap break-words font-body text-small">{body}</pre>
              <div className="flex flex-wrap items-center gap-3">
                <CopyTextButton value={body} />
                {state?.status === "published" ? (
                  <>
                    <StatusBadge tone="success">{t.published}</StatusBadge>
                    {state.publishedUrl ? (
                      <a href={state.publishedUrl} target="_blank" rel="noopener noreferrer" className="text-small underline">
                        {state.publishedUrl}
                      </a>
                    ) : null}
                  </>
                ) : null}
              </div>
              {canManage && state?.status !== "published" ? (
                <ActionForm action={markPublishedAction} submitLabel={t.markPublished.replace("{network}", text.networks[network])} fieldsClassName="grid gap-2 md:grid-cols-2">
                  <input type="hidden" name="id" value={post.id} />
                  <input type="hidden" name="network" value={network} />
                  <TextField label={t.publishedUrl} name="url" type="url" inputMode="url" maxLength={500} />
                </ActionForm>
              ) : null}
            </div>
          );
        })}
      </section>

      {post.sourceMediaId ? (
        <section aria-label={t.visuals} className="flex flex-col gap-2">
          <p className="font-heading text-caption font-bold uppercase tracking-widest text-muted">{t.visuals}</p>
          <ul className="flex flex-wrap gap-2">
            {(Object.keys(VISUAL_FORMATS) as VisualFormat[]).map((format) => (
              <li key={format}>
                <a
                  href={`/api/social/posts/${post.id}/visual?format=${format}`}
                  download
                  className="inline-flex min-h-11 items-center rounded-m border border-border px-3 font-heading text-caption font-bold uppercase tracking-wider hover:bg-surface-2"
                >
                  {t.formats[format]}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {canManage ? (
        <>
          <ActionForm action={savePostAction} submitLabel={t.save}>
            <PostFields
              values={{ id: post.id, title: post.title, contentType: post.contentType ?? "", contentId: post.contentId ?? "", link: post.link ?? "", networks: post.networks, texts: post.texts, sourceMediaId: post.sourceMediaId, scheduledAt: post.scheduledAt }}
              summaries={summaries}
              canManage
            />
          </ActionForm>
          <ActionForm
            action={deletePostAction}
            submitLabel={t.delete}
            variant="danger"
            fieldsClassName="contents"
            confirm={{ title: t.deleteTitle.replace("{name}", post.title), message: t.deleteMessage, confirmLabel: t.delete }}
          >
            <input type="hidden" name="id" value={post.id} />
          </ActionForm>
        </>
      ) : null}
    </ItemPanel>
  );
}

// BO-08 §3, manual mode: draft, copy the ready text, download the three visuals, mark "published".
export function PublicationsTab({ posts, alerts, summaries, products, draft, canManage }: PublicationsTabProps) {
  const t = getMessages().social.admin.publications;
  const empty: FieldsValues = { title: draft?.title ?? "", contentType: draft?.contentType ?? "", contentId: draft?.contentId ?? "", link: draft?.link ?? "", networks: [], texts: { default: draft?.text ?? "" }, sourceMediaId: draft?.sourceMediaId ?? null, scheduledAt: null };

  return (
    <div className="flex flex-col gap-4">
      <p className="max-w-prose text-small text-muted">{t.intro}</p>

      {canManage ? (
        <form method="get" className="flex flex-wrap items-end gap-3" aria-label={t.fromProductTitle}>
          <input type="hidden" name="onglet" value="publications" />
          <SelectField label={t.pickProduct} name="produit" placeholder={t.pickProductPlaceholder} options={products.map((product) => ({ value: product.id, label: product.name }))} className="min-w-64" />
          <Button type="submit" variant="outline">
            {t.prepare}
          </Button>
        </form>
      ) : null}

      {canManage ? (
        <ItemPanel open={draft !== null} summary={<span className="font-semibold">{t.new}</span>}>
          {draft ? <p className="text-small text-muted">{t.prefilled.replace("{name}", draft.contentName)}</p> : null}
          <ActionForm action={savePostAction} submitLabel={t.create} resetOnSuccess>
            <PostFields values={empty} summaries={summaries} canManage />
          </ActionForm>
        </ItemPanel>
      ) : null}

      {posts.length === 0 ? (
        <p className="text-small text-muted">{t.empty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {posts.map((post) => (
            <li key={post.id} data-post={post.id}>
              <PostCard post={post} alert={alerts[post.id] ?? null} summaries={summaries} canManage={canManage} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
