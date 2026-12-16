"use client";

import type { ProductDetailView } from "../../application/storefront-types";
import { ProductModalDialog } from "./product-modal-dialog";

type ProductPreviewModalProps = { product: ProductDetailView; whatsappNumber: string; notice: string };

// The product modal of the storefront, as the signed preview of the admin shows it (BO-03.5): the very same
// component, in its full layout, with ordering, sharing and closing replaced by the preview notice.
export function ProductPreviewModal({ product, whatsappNumber, notice }: ProductPreviewModalProps) {
  return <ProductModalDialog product={product} mode="full" whatsappNumber={whatsappNumber} previewNotice={notice} onClose={() => undefined} onShowDetails={() => undefined} />;
}
