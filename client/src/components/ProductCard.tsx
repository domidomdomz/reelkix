import type { Product } from "@reelkix/shared";
import { Link } from "react-router-dom";
import {
  formatCategory,
  formatConditionType,
  formatPrice,
  formatSubcategory,
} from "../lib/format";

export function ProductCard({ product }: { product: Product }) {
  const imageUrl = product.imageUrls[0];

  return (
    <Link
      to={`/products/${product.id}`}
      className="block overflow-hidden rounded-xl border border-neutral-200 bg-white"
    >
      <div className="aspect-square bg-neutral-100">
        {imageUrl ? (
          <img src={imageUrl} alt={product.name} className="h-full w-full object-cover" />
        ) : null}
      </div>
      <div className="space-y-1 p-3">
        <p className="text-xs uppercase tracking-wide text-neutral-500">{product.brand}</p>
        <h2 className="line-clamp-2 text-sm font-semibold">{product.name}</h2>
        <p className="text-xs text-neutral-500">
          {formatCategory(product.category)}
          {product.subcategory ? ` · ${formatSubcategory(product.subcategory)}` : ""}
        </p>
        {product.colorway ? (
          <p className="line-clamp-1 text-xs text-neutral-500">{product.colorway}</p>
        ) : null}
        <p className="text-xs text-neutral-600">
          {formatConditionType(product.conditionType)}
          {product.factoryName ? ` · ${product.factoryName}` : ""}
        </p>
        <p className="font-bold">{formatPrice(product.priceCents, product.currency)}</p>
      </div>
    </Link>
  );
}
