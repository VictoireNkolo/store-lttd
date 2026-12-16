import { getMessages } from "@/shared/i18n/messages";
import type { ProductCardView } from "../../application/storefront-types";
import { ProductCard } from "./product-card";

// Best-sellers chosen by hand with the product flag (D7), offered when the cart is empty (FO-06 §2).
export function BestSellersSection({ products }: { products: ProductCardView[] }) {
  if (products.length === 0) return null;
  const text = getMessages().cartBestSellers;
  return (
    <section aria-labelledby="cart-best-sellers" className="flex flex-col gap-4" data-testid="cart-best-sellers">
      <h2 id="cart-best-sellers" className="font-display text-h3 uppercase">
        {text.title}
      </h2>
      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {products.map((product, index) => (
          <li key={product.id}>
            <ProductCard product={product} index={index} />
          </li>
        ))}
      </ul>
    </section>
  );
}
