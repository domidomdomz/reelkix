import { Link, useParams } from "react-router-dom";
import { useProduct } from "../hooks/useProducts";
import { formatPrice } from "../lib/format";

export function ProductDetailPage() {
  const { id = "" } = useParams();
  const state = useProduct(id);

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
      <div className="aspect-square rounded-xl bg-neutral-100" aria-hidden="true" />
      <p className="text-xs uppercase tracking-wide text-neutral-500">{product.brand}</p>
      <h1 className="text-2xl font-bold">{product.name}</h1>
      <dl className="grid grid-cols-2 gap-2 text-sm">
        <dt className="text-neutral-500">SKU</dt>
        <dd>{product.sku ?? "Not specified"}</dd>
        <dt className="text-neutral-500">Condition</dt>
        <dd className="capitalize">{product.conditionType}</dd>
        <dt className="text-neutral-500">Factory</dt>
        <dd>{product.factoryName ?? "Not applicable"}</dd>
        <dt className="text-neutral-500">Colorway</dt>
        <dd>{product.colorway ?? "Not specified"}</dd>
        <dt className="text-neutral-500">Size range</dt>
        <dd>{product.sizeRange ?? "Not specified"}</dd>
        <dt className="text-neutral-500">Category</dt>
        <dd className="capitalize">{product.category.replace("_", " ")}</dd>
      </dl>
      <p className="text-2xl font-bold">{formatPrice(product.priceCents, product.currency)}</p>
      <button
        type="button"
        disabled
        className="w-full rounded-xl bg-neutral-300 p-3 font-semibold text-neutral-600"
      >
        Request quote (available in Phase 3)
      </button>
    </article>
  );
}
