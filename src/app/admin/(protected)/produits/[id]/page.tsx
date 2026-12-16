import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { catalog, media, pricing, storefront } from "@/composition-root";
import { ProductMediaEditor } from "@/modules/catalog/adapters/ui/product-media-editor";
import { ProductEditorForm } from "@/modules/catalog/adapters/ui/product-editor-form";
import { ProductSuggestionsEditor } from "@/modules/catalog/adapters/ui/product-suggestions-editor";
import { ProductShellActions } from "@/modules/catalog/adapters/ui/product-shell-actions";
import { ProductStatusActions } from "@/modules/catalog/adapters/ui/product-status-actions";
import { StockGridEditor } from "@/modules/catalog/adapters/ui/stock-grid-editor";
import { VariantDetailsList } from "@/modules/catalog/adapters/ui/variant-details-list";
import { VariantGenerator } from "@/modules/catalog/adapters/ui/variant-generator";
import { requireAdminPermission } from "@/modules/identity/adapters/in/next/admin-guard";
import { can } from "@/modules/identity/application/permissions";
import { productShareCardPath } from "@/modules/seo/application/share-card";
import { PublishOnSocialLink } from "@/modules/social/adapters/ui/publish-on-social-link";
import { getMessages } from "@/shared/i18n/messages";
import { ReadOnlyBanner } from "@/shared/ui/read-only-banner";
import { PUBLICATION_TONES, StatusBadge } from "@/shared/ui/status-badge";

type Params = Promise<{ id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  const text = getMessages().admin.products;
  if (id === "nouveau") return { title: text.newTitle };
  return { title: (await catalog.queries.productForEditor(id))?.name ?? text.title };
}

export default async function ProductEditorPage({ params }: { params: Params }) {
  const actor = await requireAdminPermission("products", "read");
  const { id } = await params;
  const messages = getMessages().admin;
  const text = messages.products;
  const isNew = id === "nouveau";
  const canManage = can(actor.permissions, "products", "manage");
  const canPublishOnSocial = can(actor.permissions, "socialPosts", "manage");
  if (isNew && !canManage) await requireAdminPermission("products", "manage");

  const [product, options, grid, productChoices, defaultLowStockThreshold] = await Promise.all([
    isNew ? null : catalog.queries.productForEditor(id),
    catalog.queries.editorOptions(),
    isNew ? null : catalog.queries.stockGrid(id),
    isNew ? [] : catalog.productChoices(),
    catalog.defaultLowStockThreshold(),
  ]);
  if (!isNew && !product) notFound();

  // Displayed price of each variant: the campaigns port is the only source of amounts (docs/commun/02 §6).
  const variantPrices = Object.fromEntries(
    (grid && product ? await pricing.display.pricesFor(grid.cells.map((cell) => ({ productId: product.id, variantId: cell.variantId }))) : []).map((price) => [price.variantId ?? "", price.displayPrice]),
  );
  const photoIds = [...new Set([...(product?.colorMedia ?? []).flatMap((color) => color.mediaIds), ...(product?.seoImageId ? [product.seoImageId] : [])])];
  const photoSummaries = Object.fromEntries((await media.library.summaries(photoIds)).map((summary) => [summary.id, summary]));

  // The card generated for a published product without a share image of its own (the storefront view exists only once published).
  const published = product && !product.seoImageId && product.status === "published" ? await storefront.catalog.product(product.slug) : null;
  const generatedCardUrl = published ? productShareCardPath(published) : null;

  return (
    <section className="flex flex-col gap-5">
      <Link href="/admin/produits" className="inline-flex min-h-11 items-center gap-1 self-start text-small text-muted hover:text-text">
        <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
        {text.title}
      </Link>
      <header className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className="font-display text-h1 uppercase leading-tight">{product?.name ?? text.newTitle}</h1>
          {product ? (
            <p className="mt-1 flex items-center gap-2 text-small text-muted">
              {product.ref}
              <StatusBadge tone={PUBLICATION_TONES[product.status]}>{messages.status[product.status]}</StatusBadge>
            </p>
          ) : null}
        </div>
        {product ? (
          <div className="flex flex-col gap-3 md:items-end">
            <ProductShellActions productId={product.id} name={product.name} canManage={canManage} />
            {canManage ? <ProductStatusActions productId={product.id} status={product.status} /> : null}
            {canPublishOnSocial && product.status === "published" ? <PublishOnSocialLink type="product" id={product.id} /> : null}
          </div>
        ) : null}
      </header>

      {!canManage ? <ReadOnlyBanner>{messages.common.readOnly}</ReadOnlyBanner> : null}

      <ProductEditorForm product={product} options={options} seoImage={product?.seoImageId ? (photoSummaries[product.seoImageId] ?? null) : null} defaultLowStockThreshold={defaultLowStockThreshold} readOnly={!canManage} generatedCardUrl={generatedCardUrl} />

      <section className="flex flex-col gap-4 rounded-m border border-border bg-surface p-4 md:p-5" aria-labelledby="photos-title">
        <h2 id="photos-title" className="font-heading text-h4 font-extrabold">
          {text.sections.photos}
        </h2>
        {product ? (
          <ProductMediaEditor productId={product.id} colors={product.colorMedia} summaries={photoSummaries} readOnly={!canManage} />
        ) : (
          <p className="text-small text-muted">{text.saveFirst}</p>
        )}
      </section>

      <section className="flex flex-col gap-4 rounded-m border border-border bg-surface p-4 md:p-5" aria-labelledby="suggestions-title">
        <h2 id="suggestions-title" className="font-heading text-h4 font-extrabold">
          {text.sections.suggestions}
        </h2>
        {product ? (
          <ProductSuggestionsEditor
            productId={product.id}
            choices={productChoices.filter((choice) => choice.id !== product.id).map(({ id: choiceId, ref, name, published }) => ({ id: choiceId, ref, name, published }))}
            initial={product.suggestedProductIds}
            readOnly={!canManage}
          />
        ) : (
          <p className="text-small text-muted">{text.saveFirst}</p>
        )}
      </section>

      <section className="flex flex-col gap-4 rounded-m border border-border bg-surface p-4 md:p-5" aria-labelledby="variants-title">
        <h2 id="variants-title" className="font-heading text-h4 font-extrabold">
          {text.sections.variants}
        </h2>
        {product ? (
          <>
            {canManage ? <VariantGenerator productId={product.id} colors={options.colors} selectedColorIds={product.colorIds} /> : null}
            {/* Remounted when variants are generated: the grid keeps its cells in local state. */}
            {grid ? <StockGridEditor key={grid.cells.length} grid={grid} editable={can(actor.permissions, "stock", "manage")} /> : null}
            {grid && canManage ? <VariantDetailsList grid={grid} displayPrices={variantPrices} /> : null}
          </>
        ) : (
          <p className="text-small text-muted">{text.saveFirst}</p>
        )}
      </section>
    </section>
  );
}
