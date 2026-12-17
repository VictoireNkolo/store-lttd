"use client";

import { startTransition, useActionState, useState, type FormEvent, type ReactNode } from "react";
import { MediaPicker } from "@/modules/media/adapters/ui/media-picker";
import type { MediaSummary } from "@/modules/media/ports/media-summary";
import { getMessages } from "@/shared/i18n/messages";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/checkbox-field";
import { FormMessage } from "@/shared/ui/form-message";
import { SelectField } from "@/shared/ui/select-field";
import { TextAreaField } from "@/shared/ui/text-area-field";
import { SeoFields } from "@/shared/ui/seo-fields";
import { TextField } from "@/shared/ui/text-field";
import { CAMPAIGN_KINDS, CAMPAIGN_SCOPES, DISCOUNT_TYPES, type CampaignScope, type DiscountType } from "../../application/campaign";
import { FIXED_PRICE_PREFIX } from "../in/campaign-schemas";
import { saveCampaignAction, type CampaignActionResult } from "../in/next/campaign-actions";

type Option = { id: string; name: string };

export type CampaignTargetOptions = {
  categoryTypes: (Option & { categories: Option[] })[];
  brands: Option[];
  series: Option[];
  products: { id: string; ref: string; name: string }[];
  variants: { id: string; productId: string; sku: string; label: string }[];
};

// Plain data of the form (dates already written in Douala time for <input type="datetime-local">).
export type CampaignFormValues = {
  id: string | null;
  name: string;
  slug: string;
  kind: string;
  discountType: DiscountType;
  value: number;
  scope: CampaignScope;
  targetIds: string[];
  excludedProductIds: string[];
  fixedPrices: Record<string, number>;
  startsAt: string;
  endsAt: string;
  priority: number;
  enabled: boolean;
  badgeLabel: string;
  intro: string;
  showInMenu: boolean;
  showCountdown: boolean;
  showInAnnouncementBar: boolean;
  announcementText: string;
  seoTitle: string;
  seoDescription: string;
};

type CampaignFormProps = {
  values: CampaignFormValues;
  options: CampaignTargetOptions;
  banners: { desktop: MediaSummary[]; mobile: MediaSummary[] };
  seoImage: MediaSummary | null;
  // Card shared by the running campaign when it has no share image (decision of 17 Dec 2026); null otherwise.
  generatedCardUrl?: string | null;
  readOnly: boolean;
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-m border border-border bg-surface p-4">
      <h2 className="font-heading text-small font-bold uppercase tracking-widest">{title}</h2>
      {children}
    </section>
  );
}

function CheckList({ name, items, selected }: { name: string; items: { id: string; label: string }[]; selected: string[] }) {
  return (
    <div className="grid max-h-80 gap-1 overflow-y-auto rounded-m border border-border p-3 md:grid-cols-2">
      {items.map((item) => (
        <CheckboxField key={item.id} name={name} value={item.id} defaultChecked={selected.includes(item.id)} label={item.label} />
      ))}
    </div>
  );
}

export function CampaignForm({ values, options, banners, seoImage, generatedCardUrl = null, readOnly }: CampaignFormProps) {
  const messages = getMessages();
  const text = messages.commerce.admin.campaigns;
  const [state, dispatch, pending] = useActionState<CampaignActionResult, FormData>(saveCampaignAction, {});
  const [scope, setScope] = useState<CampaignScope>(values.scope);
  const [discountType, setDiscountType] = useState<DiscountType>(values.discountType);

  const targetItems: Record<Exclude<CampaignScope, "all">, { id: string; label: string }[]> = {
    categories: options.categoryTypes.flatMap((type) => type.categories.map((category) => ({ id: category.id, label: `${type.name} · ${category.name}` }))),
    brands: options.brands.map((brand) => ({ id: brand.id, label: brand.name })),
    series: options.series.map((series) => ({ id: series.id, label: series.name })),
    products: options.products.map((product) => ({ id: product.id, label: `${product.name} (${product.ref})` })),
    variants: options.variants.map((variant) => ({ id: variant.id, label: `${variant.label} (${variant.sku})` })),
  };

  const variantsByProduct = new Map<string, CampaignTargetOptions["variants"]>();
  for (const variant of options.variants) variantsByProduct.set(variant.productId, [...(variantsByProduct.get(variant.productId) ?? []), variant]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => dispatch(data));
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
      {values.id ? <input type="hidden" name="campaignId" value={values.id} /> : null}
      <fieldset disabled={readOnly || pending} className="flex flex-col gap-5">
        <Section title={text.sections.identity}>
          <div className="grid gap-4 md:grid-cols-3">
            <TextField label={text.fields.name} name="name" required defaultValue={values.name} />
            <TextField label={text.fields.slug} name="slug" defaultValue={values.slug} />
            <SelectField label={text.fields.kind} name="kind" defaultValue={values.kind} options={CAMPAIGN_KINDS.map((kind) => ({ value: kind, label: text.kinds[kind] }))} />
          </div>
        </Section>

        <Section title={text.sections.discount}>
          <div className="grid gap-4 md:grid-cols-2">
            <SelectField
              label={text.fields.discountType}
              name="discountType"
              value={discountType}
              onChange={(event) => setDiscountType(event.currentTarget.value as DiscountType)}
              options={DISCOUNT_TYPES.map((type) => ({ value: type, label: text.discountTypes[type] }))}
            />
            {discountType === "fixedPrice" ? null : <TextField label={text.fields.value} name="value" type="number" min={0} inputMode="numeric" defaultValue={values.value} hint={text.fields.valueHint} />}
          </div>
          {discountType === "fixedPrice" ? (
            <div className="flex flex-col gap-2">
              <p className="font-heading text-caption font-bold uppercase tracking-widest text-muted">{text.fields.fixedPrices}</p>
              <p className="text-small text-muted">{text.fields.fixedPricesHint}</p>
              <div className="grid max-h-96 gap-3 overflow-y-auto rounded-m border border-border p-3 md:grid-cols-2">
                {options.products.map((product) => {
                  const variants = variantsByProduct.get(product.id) ?? [];
                  return (
                    <div key={product.id} className="flex flex-col gap-2">
                      <TextField
                        label={`${product.name} (${product.ref})`}
                        name={`${FIXED_PRICE_PREFIX}${product.id}`}
                        type="number"
                        min={1}
                        inputMode="numeric"
                        defaultValue={values.fixedPrices[product.id] ?? ""}
                      />
                      {variants.length > 0 ? (
                        // A variant price wins over the product price (docs/commun/02 §6).
                        <details open={variants.some((variant) => values.fixedPrices[variant.id] !== undefined)} className="rounded-m border border-border">
                          <summary className="flex min-h-11 cursor-pointer items-center px-3 text-small font-semibold">
                            {text.fields.variantPrices.replace("{name}", product.name)}
                          </summary>
                          <div className="grid gap-2 border-t border-border p-3">
                            {variants.map((variant) => (
                              <TextField
                                key={variant.id}
                                label={`${variant.label} (${variant.sku})`}
                                name={`${FIXED_PRICE_PREFIX}${variant.id}`}
                                type="number"
                                min={1}
                                inputMode="numeric"
                                defaultValue={values.fixedPrices[variant.id] ?? ""}
                              />
                            ))}
                          </div>
                        </details>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </Section>

        <Section title={text.sections.scope}>
          <SelectField
            label={text.fields.scope}
            name="scope"
            value={scope}
            onChange={(event) => setScope(event.currentTarget.value as CampaignScope)}
            options={CAMPAIGN_SCOPES.map((item) => ({ value: item, label: text.scopes[item] }))}
          />
          {scope === "all" ? null : (
            <div className="flex flex-col gap-2">
              <p className="font-heading text-caption font-bold uppercase tracking-widest text-muted">{text.fields.targets}</p>
              <CheckList key={scope} name="targetIds" items={targetItems[scope]} selected={values.scope === scope ? values.targetIds : []} />
            </div>
          )}
          <details className="flex flex-col gap-2">
            <summary className="flex min-h-11 cursor-pointer items-center text-small font-semibold">{text.fields.exclusions}</summary>
            <CheckList name="excludedProductIds" items={targetItems.products} selected={values.excludedProductIds} />
          </details>
        </Section>

        <Section title={text.sections.period}>
          <div className="grid gap-4 md:grid-cols-3">
            <TextField label={text.fields.startsAt} name="startsAt" type="datetime-local" required defaultValue={values.startsAt} />
            <TextField label={text.fields.endsAt} name="endsAt" type="datetime-local" required defaultValue={values.endsAt} />
            <TextField label={text.fields.priority} name="priority" type="number" inputMode="numeric" defaultValue={values.priority} hint={text.fields.priorityHint} />
          </div>
          <CheckboxField name="enabled" defaultChecked={values.enabled} label={text.fields.enabled} />
        </Section>

        <Section title={text.sections.display}>
          <div className="grid gap-4 md:grid-cols-2">
            <TextField label={text.fields.badgeLabel} name="badgeLabel" maxLength={20} defaultValue={values.badgeLabel} />
            <TextField label={text.fields.announcementText} name="announcementText" maxLength={110} defaultValue={values.announcementText} />
          </div>
          <TextAreaField label={text.fields.intro} name="intro" maxLength={600} defaultValue={values.intro} />
          <div className="grid gap-4 md:grid-cols-2">
            <MediaPicker name="bannerId" label={text.fields.banner} initial={banners.desktop} folder="pages" kind="image" readOnly={readOnly} />
            <MediaPicker name="mobileBannerId" label={text.fields.mobileBanner} initial={banners.mobile} folder="pages" kind="image" readOnly={readOnly} />
          </div>
          <div className="flex flex-wrap gap-x-6">
            <CheckboxField name="showInMenu" defaultChecked={values.showInMenu} label={text.fields.showInMenu} />
            <CheckboxField name="showCountdown" defaultChecked={values.showCountdown} label={text.fields.showCountdown} />
            <CheckboxField name="showInAnnouncementBar" defaultChecked={values.showInAnnouncementBar} label={text.fields.showInAnnouncementBar} />
          </div>
        </Section>

        <Section title={text.sections.seo}>
          <SeoFields
            title={values.seoTitle}
            description={values.seoDescription}
            image={seoImage}
            defaultTitle={`${values.name} | LTDD`}
            defaultDescription={values.intro}
            readOnly={readOnly}
            generatedCardUrl={generatedCardUrl}
            generatedFrom="content"
          />
        </Section>
      </fieldset>

      <div aria-live="polite">
        {state.error ? <FormMessage tone="error">{state.error}</FormMessage> : null}
        {state.ok ? <FormMessage tone="success">{state.ok}</FormMessage> : null}
      </div>
      {readOnly ? null : (
        <div className="sticky bottom-0 flex justify-end gap-2 border-t border-border bg-bg py-3">
          <Button type="submit" variant="primary" disabled={pending}>
            {text.save}
          </Button>
        </div>
      )}
    </form>
  );
}
