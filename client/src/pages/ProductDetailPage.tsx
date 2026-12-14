import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { PreferredSizeField } from "../components/PreferredSizeField";
import { useProduct } from "../hooks/useProducts";
import { createQuotationFromProduct } from "../lib/api";
import {
  formatCategory,
  formatConditionType,
  formatPrice,
  formatSubcategory,
} from "../lib/format";

export function ProductDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const state = useProduct(id);
  const [requesting, setRequesting] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [preferredSize, setPreferredSize] = useState("");

  if (state.status === "loading") return <p className="p-4" role="status">Loading…</p>;
  if (state.status === "error") return <p className="p-4" role="alert">{state.message}</p>;
  if (!state.data) {
    return (
      <section className="p-4">
        <p>Product not found.</p>
        <Link to="/" className="underline">
          Back to catalogue
        </Link>
      </section>
    );
  }

  const product = state.data;
  return (
    <article className="mx-auto max-w-3xl space-y-4 p-4">
      <Link to="/" className="text-sm underline">
        Back to catalogue
      </Link>
      <div className="aspect-square overflow-hidden rounded-xl bg-neutral-100">
        {product.imageUrls[0] ? (
          <img
            src={product.imageUrls[0]}
            alt={product.name}
            className="h-full w-full object-cover"
          />
        ) : null}
      </div>
      <p className="text-xs uppercase tracking-wide text-neutral-500">{product.brand}</p>
      <h1 className="text-2xl font-bold">{product.name}</h1>
      <dl className="grid grid-cols-2 gap-2 text-sm">
        <dt className="text-neutral-500">SKU</dt>
        <dd>{product.sku ?? "Not specified"}</dd>
        <dt className="text-neutral-500">Condition</dt>
        <dd>{formatConditionType(product.conditionType)}</dd>
        <dt className="text-neutral-500">Factory</dt>
        <dd>{product.factoryName ?? "Not applicable"}</dd>
        <dt className="text-neutral-500">Colorway</dt>
        <dd>{product.colorway ?? "Not specified"}</dd>
        <dt className="text-neutral-500">Size range</dt>
        <dd>{product.sizeRange ?? "Not specified"}</dd>
        <dt className="text-neutral-500">Category</dt>
        <dd>{formatCategory(product.category)}</dd>
        {product.subcategory && (
          <>
            <dt className="text-neutral-500">Subcategory</dt>
            <dd>{formatSubcategory(product.subcategory)}</dd>
          </>
        )}
      </dl>
      <p className="text-2xl font-bold">{formatPrice(product.priceCents, product.currency)}</p>
      <PreferredSizeField
        id="product-preferred-size"
        value={preferredSize}
        onChange={setPreferredSize}
        disabled={requesting}
        hint={product.sizeRange ? `Available sizes: ${product.sizeRange}` : null}
      />
      {quoteError && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {quoteError}
        </p>
      )}
      <button
        type="button"
        disabled={requesting}
        onClick={() => {
          setRequesting(true);
          setQuoteError(null);
          void createQuotationFromProduct(product.id, preferredSize.trim() || null)
            .then((quote) => {
              void navigate(`/q/${encodeURIComponent(quote.code)}`);
            })
            .catch((error: unknown) => {
              setQuoteError(
                error instanceof Error ? error.message : "Failed to create quotation",
              );
              setRequesting(false);
            });
        }}
        className="w-full rounded-xl bg-neutral-900 p-3 font-semibold text-white disabled:opacity-50"
      >
        {requesting ? "Creating quote…" : "Request quote"}
      </button>
    </article>
  );
}
