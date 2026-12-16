"use client";

import { useActionState, useEffect, useState } from "react";
import type { MediaSummary } from "@/modules/media/ports/media-summary";
import { useLeaveGuard } from "@/shared/contexts/leave-guard-context";
import { getMessages } from "@/shared/i18n/messages";
import { EMPTY_RICH_DOC } from "@/shared/kernel/rich-text";
import { slugify } from "@/shared/kernel/slug";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/checkbox-field";
import { FormMessage } from "@/shared/ui/form-message";
import { SelectField } from "@/shared/ui/select-field";
import { SeoFields } from "@/shared/ui/seo-fields";
import { RichTextField } from "@/shared/ui/rich-text-field";
import { TextField } from "@/shared/ui/text-field";
import type { EditorOptions, ProductEditorData } from "../../ports/catalog-admin-queries";
import { saveProductAction, type ActionResult } from "../in/next/product-actions";
import { LiveDisplayPrice } from "./live-display-price";

type ProductEditorFormProps = {
  product: ProductEditorData | null;
  options: EditorOptions;
  seoImage: MediaSummary | null;
  // Card generated for the product when it has no share image of its own (preview in the SEO block).
  generatedCardUrl?: string | null;
  // Commerce setting, used when the product has no threshold of its own.
  defaultLowStockThreshold: number;
  readOnly: boolean;
};

function toLocalInput(date: Date | null): string {
  if (!date) return "";
  const douala = new Date(date.getTime() + 60 * 60_000);
  return douala.toISOString().slice(0, 16);
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4 rounded-m border border-border bg-surface p-4 md:p-5">
      <legend className="px-1 font-heading text-h4 font-extrabold">{title}</legend>
      {children}
    </fieldset>
  );
}

export function ProductEditorForm({ product, options, seoImage, defaultLowStockThreshold, readOnly, generatedCardUrl = null }: ProductEditorFormProps) {
  const messages = getMessages().admin;
  const text = messages.products;
  const [state, formAction, pending] = useActionState<ActionResult, FormData>(saveProductAction, {});
  const [brandId, setBrandId] = useState(product?.brandId ?? options.brands[0]?.id ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [basePrice, setBasePrice] = useState(product ? String(product.basePrice) : "");
  const [slugTouched, setSlugTouched] = useState(Boolean(product));
  const [dirty, setDirty] = useState(false);

  // Leaving a modified form asks for confirmation: tab closing and navigation inside the admin (BO-03.3).
  useLeaveGuard(dirty);

  useEffect(() => {
    if (state.ok) setDirty(false);
  }, [state]);

  const error = (field: string) => state.fieldErrors?.[field];
  const seriesOptions = options.series.filter((series) => series.brandId === brandId);

  return (
    <form action={formAction} onChange={() => setDirty(true)} className="flex flex-col gap-5" noValidate>
      {product ? <input type="hidden" name="productId" value={product.id} /> : null}
      <fieldset disabled={readOnly || pending} className="flex flex-col gap-5">
        <Section title={text.sections.general}>
          <TextField
            label={text.fields.name}
            name="name"
            required
            defaultValue={product?.name}
            error={error("name")}
            onChange={(event) => {
              if (!slugTouched) setSlug(slugify(event.currentTarget.value));
            }}
          />
          <div className="grid gap-4 md:grid-cols-2">
            <TextField label={text.fields.ref} name="ref" required defaultValue={product?.ref} hint={text.fields.refHint} error={error("ref")} />
            <TextField
              label={text.fields.slug}
              name="slug"
              required
              value={slug}
              hint={text.fields.slugHint}
              error={error("slug")}
              onChange={(event) => {
                setSlugTouched(true);
                setSlug(event.currentTarget.value);
              }}
            />
          </div>
          <TextField label={text.fields.shortDescription} name="shortDescription" defaultValue={product?.shortDescription} maxLength={240} error={error("shortDescription")} />
          <RichTextField name="description" label={text.fields.description} initial={product?.description ?? EMPTY_RICH_DOC} onEdit={() => setDirty(true)} />
          <p className="-mt-2 text-small text-muted">{text.fields.descriptionHint}</p>
          <div className="grid gap-4 md:grid-cols-2">
            {options.attributes.map((attribute) => (
              <TextField key={attribute.key} label={attribute.label} name={`attr.${attribute.key}`} defaultValue={product?.attributes[attribute.key]} />
            ))}
          </div>
        </Section>

        <Section title={text.sections.classification}>
          <div className="grid gap-4 md:grid-cols-3">
            <SelectField
              label={text.fields.brand}
              name="brandId"
              required
              value={brandId}
              onChange={(event) => setBrandId(event.currentTarget.value)}
              options={options.brands.map((brand) => ({ value: brand.id, label: brand.name }))}
            />
            <SelectField
              key={brandId}
              label={text.fields.series}
              name="seriesId"
              defaultValue={product?.brandId === brandId ? (product?.seriesId ?? "") : ""}
              placeholder={text.fields.noSeries}
              options={seriesOptions.map((series) => ({ value: series.id, label: series.name }))}
              error={error("seriesId")}
            />
            <SelectField
              label={text.fields.sizeChart}
              name="sizeChartId"
              required
              defaultValue={product?.sizeChartId ?? options.sizeCharts[0]?.id}
              options={options.sizeCharts.map((chart) => ({ value: chart.id, label: `${chart.name} (${chart.sizes.join(", ")})` }))}
            />
          </div>
          {options.categoryTypes.map((type) => (
            <fieldset key={type.id} className="flex flex-col gap-1">
              <legend className="font-heading text-caption font-bold uppercase tracking-widest text-muted">
                {type.name} ({type.assignment === "single" ? text.fields.single : text.fields.multiple}
                {type.required ? `, ${text.fields.requiredType}` : ""})
              </legend>
              <div className="flex flex-wrap gap-x-5">
                {type.categories.map((category) => (
                  <CheckboxField
                    key={category.id}
                    type={type.assignment === "single" ? "radio" : "checkbox"}
                    name="categoryIds"
                    value={category.id}
                    defaultChecked={product?.categoryIds.includes(category.id)}
                    label={category.name}
                  />
                ))}
              </div>
            </fieldset>
          ))}
        </Section>

        <Section title={text.sections.price}>
          <div className="grid gap-4 md:grid-cols-2">
            <TextField
              label={text.fields.basePrice}
              name="basePrice"
              type="number"
              inputMode="numeric"
              min={1}
              required
              value={basePrice}
              onChange={(event) => setBasePrice(event.currentTarget.value)}
              error={error("basePrice")}
            />
            <LiveDisplayPrice productId={product?.id ?? null} basePrice={basePrice} />
          </div>
          <TextField
            label={text.fields.lowStockThreshold}
            name="lowStockThreshold"
            type="number"
            inputMode="numeric"
            min={0}
            defaultValue={product?.lowStockThreshold ?? ""}
            hint={text.fields.lowStockThresholdHint.replace("{count}", String(defaultLowStockThreshold))}
            error={error("lowStockThreshold")}
            className="max-w-xs"
          />
        </Section>

        <Section title={text.sections.highlights}>
          <div className="grid gap-4 md:grid-cols-2">
            <SelectField
              label={text.fields.newOverride}
              name="newOverride"
              defaultValue={product?.newOverride ?? "auto"}
              options={(["auto", "yes", "no"] as const).map((value) => ({ value, label: text.newOverride[value] }))}
            />
            <SelectField
              label={text.fields.availability}
              name="availability"
              defaultValue={product?.availability ?? "available"}
              options={(["available", "comingSoon", "unavailable"] as const).map((value) => ({ value, label: text.availability[value] }))}
            />
          </div>
          <div className="flex flex-wrap gap-x-6">
            <CheckboxField name="bestSeller" defaultChecked={product?.bestSeller} label={text.fields.bestSeller} />
            <CheckboxField name="staffPick" defaultChecked={product?.staffPick} label={text.fields.staffPick} />
          </div>
        </Section>

        <Section title={text.sections.seo}>
          <SeoFields
            title={product?.seoTitle ?? ""}
            description={product?.seoDescription ?? ""}
            image={seoImage}
            defaultTitle={`${product?.name ?? ""} | LTDD`}
            defaultDescription={product?.shortDescription ?? ""}
            readOnly={readOnly}
            generatedCardUrl={generatedCardUrl}
          />
          <TextField label={text.fields.publishAt} name="publishAt" type="datetime-local" defaultValue={toLocalInput(product?.publishAt ?? null)} className="max-w-xs" />
        </Section>
      </fieldset>

      <div aria-live="polite">
        {state.error ? <FormMessage tone="error">{state.error}</FormMessage> : null}
        {state.ok ? <FormMessage tone="success">{state.ok}</FormMessage> : null}
      </div>
      {readOnly ? null : (
        <div className="sticky bottom-0 flex justify-end gap-2 border-t border-border bg-bg py-3">
          <Button type="submit" variant="outline" disabled={pending}>
            {messages.common.save}
          </Button>
        </div>
      )}
    </form>
  );
}
