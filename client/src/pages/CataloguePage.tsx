import { useSearchParams } from "react-router-dom";
import { CategoryTabs } from "../components/CategoryTabs";
import { FilterBar } from "../components/FilterBar";
import { ProductCard } from "../components/ProductCard";
import { useProducts } from "../hooks/useProducts";

export function CataloguePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const state = useProducts(searchParams.toString());

  function goToPage(page: number) {
    const next = new URLSearchParams(searchParams);
    next.set("page", String(page));
    setSearchParams(next);
  }

  return (
    <section className="mx-auto max-w-6xl space-y-4 p-4">
      <CategoryTabs />
      <FilterBar />

      {state.status === "loading" && <p role="status">Loading products…</p>}
      {state.status === "error" && <p role="alert">{state.message}</p>}

      {state.status === "ready" && state.data.items.length === 0 && (
        <p>No products match your filters.</p>
      )}

      {state.status === "ready" && state.data.items.length > 0 && (
        <>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {state.data.items.map((product) => (
              <li key={product.id}>
                <ProductCard product={product} />
              </li>
            ))}
          </ul>
          <nav aria-label="Pagination" className="flex items-center justify-between">
            <button
              type="button"
              disabled={state.data.page <= 1}
              onClick={() => goToPage(state.data.page - 1)}
              className="rounded-lg border px-3 py-2 disabled:opacity-40"
            >
              Previous
            </button>
            <span>
              Page {state.data.page} of {Math.max(1, Math.ceil(state.data.total / state.data.limit))}
            </span>
            <button
              type="button"
              disabled={state.data.page * state.data.limit >= state.data.total}
              onClick={() => goToPage(state.data.page + 1)}
              className="rounded-lg border px-3 py-2 disabled:opacity-40"
            >
              Next
            </button>
          </nav>
        </>
      )}
    </section>
  );
}
