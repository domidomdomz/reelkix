import {
  CONDITION_TYPES,
  DEFAULT_CURRENCY,
  PRODUCT_CATEGORIES,
  type CreateProductInput,
  type Product,
} from "@reelkix/shared";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { AdminLayout } from "../../components/AdminLayout";
import {
  archiveAdminProduct,
  createAdminProduct,
  fetchAdminProducts,
  updateAdminProduct,
  uploadAdminProductImage,
} from "../../lib/admin-api";
import { formatPrice } from "../../lib/format";

interface ProductFormState {
  name: string;
  brand: string;
  slug: string;
  sku: string;
  category: Product["category"];
  conditionType: Product["conditionType"];
  factoryName: string;
  colorway: string;
  sizeRange: string;
  pricePhp: string;
  aliases: string;
  isAvailable: boolean;
}

const EMPTY_FORM: ProductFormState = {
  name: "",
  brand: "",
  slug: "",
  sku: "",
  category: "shoes",
  conditionType: "replica",
  factoryName: "",
  colorway: "",
  sizeRange: "",
  pricePhp: "",
  aliases: "",
  isAvailable: true,
};

function productToForm(product: Product): ProductFormState {
  return {
    name: product.name,
    brand: product.brand,
    slug: product.slug,
    sku: product.sku ?? "",
    category: product.category,
    conditionType: product.conditionType,
    factoryName: product.factoryName ?? "",
    colorway: product.colorway ?? "",
    sizeRange: product.sizeRange ?? "",
    pricePhp: String(product.priceCents / 100),
    aliases: product.aliases.join(", "),
    isAvailable: product.isAvailable,
  };
}

type AvailabilityFilter = "all" | "available" | "archived";

export function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const limit = 20;

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [availabilityFilter, setAvailabilityFilter] = useState<AvailabilityFilter>("all");

  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const isAvailable =
      availabilityFilter === "all"
        ? undefined
        : availabilityFilter === "available";

    fetchAdminProducts(
      {
        q: searchQuery || undefined,
        isAvailable,
        page,
        limit,
      },
      controller.signal,
    )
      .then((response) => {
        if (controller.signal.aborted) return;
        setProducts(response.items);
        setTotal(response.total);
        setError(null);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Failed to load products");
        setLoading(false);
      });

    return () => controller.abort();
  }, [availabilityFilter, page, searchQuery, reloadKey]);

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setPage(1);
    setSearchQuery(searchInput.trim());
  }

  function openCreateForm() {
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setEditorOpen(true);
  }

  function openEditForm(product: Product) {
    setEditingProduct(product);
    setForm(productToForm(product));
    setFormError(null);
    setEditorOpen(true);
  }

  function closeEditor() {
    setEditorOpen(false);
    setEditingProduct(null);
    setFormError(null);
  }

  async function handleSaveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFeedback(null);

    const parsedPrice = Number(form.pricePhp);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setFormError("Price must be a valid non-negative number");
      return;
    }

    const priceCents = Math.round(parsedPrice * 100);
    const aliases = form.aliases
      .split(",")
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

    setSaving(true);
    try {
      if (editingProduct) {
        const updated = await updateAdminProduct(editingProduct.id, {
          name: form.name.trim(),
          brand: form.brand.trim(),
          slug: form.slug.trim() || undefined,
          sku: form.sku.trim() || null,
          category: form.category,
          conditionType: form.conditionType,
          factoryName: form.factoryName.trim() || null,
          colorway: form.colorway.trim() || null,
          sizeRange: form.sizeRange.trim() || null,
          priceCents,
          aliases,
          isAvailable: form.isAvailable,
        });
        setEditingProduct(updated);
        setForm(productToForm(updated));
        setProducts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        setFeedback(`Saved changes to "${updated.name}".`);
      } else {
        const payload: CreateProductInput = {
          name: form.name.trim(),
          brand: form.brand.trim(),
          slug: form.slug.trim() || undefined,
          sku: form.sku.trim() || null,
          category: form.category,
          conditionType: form.conditionType,
          factoryName: form.factoryName.trim() || null,
          colorway: form.colorway.trim() || null,
          sizeRange: form.sizeRange.trim() || null,
          priceCents,
          currency: DEFAULT_CURRENCY,
          aliases,
          imageUrls: [],
          isAvailable: form.isAvailable,
        };
        const created = await createAdminProduct(payload);
        setEditingProduct(created);
        setForm(productToForm(created));
        setFeedback(`Created "${created.name}". You can now upload product images below.`);
        setReloadKey((k) => k + 1);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save product");
    } finally {
      setSaving(false);
    }
  }

  async function handleImageUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !editingProduct) return;

    setUploadingImage(true);
    setFormError(null);
    setFeedback(null);

    try {
      const { product: updated } = await uploadAdminProductImage(editingProduct.id, file);
      setEditingProduct(updated);
      setProducts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      setFeedback(`Uploaded image for "${updated.name}".`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to upload image");
    } finally {
      setUploadingImage(false);
      event.target.value = "";
    }
  }

  async function handleArchive(product: Product) {
    setBusyProductId(product.id);
    setError(null);
    setFeedback(null);

    try {
      const archived = await archiveAdminProduct(product.id);
      setProducts((prev) => prev.map((item) => (item.id === archived.id ? archived : item)));
      if (editingProduct?.id === archived.id) {
        setEditingProduct(archived);
        setForm(productToForm(archived));
      }
      setFeedback(`Archived "${archived.name}" (hidden from public catalogue).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to archive product");
    } finally {
      setBusyProductId(null);
    }
  }

  async function handleRestore(product: Product) {
    setBusyProductId(product.id);
    setError(null);
    setFeedback(null);

    try {
      const restored = await updateAdminProduct(product.id, { isAvailable: true });
      setProducts((prev) => prev.map((item) => (item.id === restored.id ? restored : item)));
      if (editingProduct?.id === restored.id) {
        setEditingProduct(restored);
        setForm(productToForm(restored));
      }
      setFeedback(`Restored "${restored.name}" to the public catalogue.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to restore product");
    } finally {
      setBusyProductId(null);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <AdminLayout
      title="Products"
      description="Create, edit, upload photos, and archive catalogue items."
      actions={
        <button
          type="button"
          onClick={openCreateForm}
          className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
        >
          + New Product
        </button>
      }
    >
      {editorOpen && (
        <section className="rounded-xl border border-neutral-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-neutral-900">
              {editingProduct ? `Edit: ${editingProduct.name}` : "New Product"}
            </h2>
            <button
              type="button"
              onClick={closeEditor}
              className="rounded-lg border border-neutral-300 px-3 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
            >
              Close
            </button>
          </div>

          <form onSubmit={handleSaveProduct} className="mt-4 grid gap-4 md:grid-cols-3">
            <div>
              <label htmlFor="prod-name" className="block text-xs font-medium text-neutral-700">
                Name *
              </label>
              <input
                id="prod-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                placeholder="Air Jordan 1 High Chicago"
              />
            </div>

            <div>
              <label htmlFor="prod-brand" className="block text-xs font-medium text-neutral-700">
                Brand *
              </label>
              <input
                id="prod-brand"
                type="text"
                required
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                placeholder="Nike"
              />
            </div>

            <div>
              <label htmlFor="prod-price" className="block text-xs font-medium text-neutral-700">
                Price (PHP) *
              </label>
              <input
                id="prod-price"
                type="number"
                step="0.01"
                min="0"
                required
                value={form.pricePhp}
                onChange={(e) => setForm({ ...form, pricePhp: e.target.value })}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                placeholder="6500"
              />
            </div>

            <div>
              <label htmlFor="prod-category" className="block text-xs font-medium text-neutral-700">
                Category
              </label>
              <select
                id="prod-category"
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as Product["category"] })
                }
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              >
                {PRODUCT_CATEGORIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prod-condition" className="block text-xs font-medium text-neutral-700">
                Condition
              </label>
              <select
                id="prod-condition"
                value={form.conditionType}
                onChange={(e) =>
                  setForm({ ...form, conditionType: e.target.value as Product["conditionType"] })
                }
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              >
                {CONDITION_TYPES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prod-sku" className="block text-xs font-medium text-neutral-700">
                SKU (optional)
              </label>
              <input
                id="prod-sku"
                type="text"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                placeholder="DZ5485-612"
              />
            </div>

            <div>
              <label htmlFor="prod-slug" className="block text-xs font-medium text-neutral-700">
                Slug (auto-generated if blank)
              </label>
              <input
                id="prod-slug"
                type="text"
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                placeholder="air-jordan-1-high-chicago"
              />
            </div>

            <div>
              <label htmlFor="prod-factory" className="block text-xs font-medium text-neutral-700">
                Factory / Batch
              </label>
              <input
                id="prod-factory"
                type="text"
                value={form.factoryName}
                onChange={(e) => setForm({ ...form, factoryName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                placeholder="LJR"
              />
            </div>

            <div>
              <label htmlFor="prod-colorway" className="block text-xs font-medium text-neutral-700">
                Colorway
              </label>
              <input
                id="prod-colorway"
                type="text"
                value={form.colorway}
                onChange={(e) => setForm({ ...form, colorway: e.target.value })}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                placeholder="Varsity Red/White-Black"
              />
            </div>

            <div>
              <label htmlFor="prod-size-range" className="block text-xs font-medium text-neutral-700">
                Size Range
              </label>
              <input
                id="prod-size-range"
                type="text"
                value={form.sizeRange}
                onChange={(e) => setForm({ ...form, sizeRange: e.target.value })}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                placeholder="EU 36-46"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="prod-aliases" className="block text-xs font-medium text-neutral-700">
                Aliases (comma-separated, helps AI Vision match)
              </label>
              <input
                id="prod-aliases"
                type="text"
                value={form.aliases}
                onChange={(e) => setForm({ ...form, aliases: e.target.value })}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                placeholder="AJ1 Chicago, Lost and Found"
              />
            </div>

            <div className="flex items-center gap-2 md:col-span-3">
              <input
                id="prod-available"
                type="checkbox"
                checked={form.isAvailable}
                onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })}
                className="h-4 w-4 rounded border-neutral-300"
              />
              <label htmlFor="prod-available" className="text-sm text-neutral-800">
                Available in public catalogue
              </label>
            </div>

            {formError && (
              <p role="alert" className="text-sm text-rose-700 md:col-span-3">
                {formError}
              </p>
            )}

            <div className="flex items-center gap-2 md:col-span-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
              >
                {saving
                  ? "Saving…"
                  : editingProduct
                    ? "Save Changes"
                    : "Create Product"}
              </button>
              <button
                type="button"
                onClick={closeEditor}
                className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
              >
                Cancel
              </button>
            </div>
          </form>

          {editingProduct && (
            <div className="mt-5 border-t border-neutral-200 pt-4">
              <h3 className="text-sm font-semibold text-neutral-900">Product Images</h3>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                {editingProduct.imageUrls.map((url) => (
                  <img
                    key={url}
                    src={url}
                    alt={editingProduct.name}
                    className="h-16 w-16 rounded-lg border border-neutral-200 object-cover"
                  />
                ))}
                <label className="inline-flex cursor-pointer items-center rounded-lg border border-dashed border-neutral-400 px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-50">
                  {uploadingImage ? "Uploading…" : "+ Upload Image"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploadingImage}
                    onChange={handleImageUpload}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>
          )}
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <form onSubmit={handleSearchSubmit} className="flex flex-1 items-center gap-2">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by name, brand, SKU, slug…"
            className="w-full max-w-sm rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-lg border border-neutral-300 px-3 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-50"
          >
            Search
          </button>
        </form>

        <div className="flex items-center gap-1 rounded-lg border border-neutral-200 bg-white p-1 text-xs">
          {(["all", "available", "archived"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => {
                setAvailabilityFilter(option);
                setPage(1);
              }}
              className={`rounded-md px-2.5 py-1 font-medium capitalize ${
                availabilityFilter === option
                  ? "bg-neutral-900 text-white"
                  : "text-neutral-700 hover:bg-neutral-100"
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <p
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
        >
          {feedback}
        </p>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
        >
          {error}
        </p>
      )}

      {loading ? (
        <p role="status" className="text-sm text-neutral-600">
          Loading products…
        </p>
      ) : products.length === 0 ? (
        <p className="text-sm text-neutral-600">No products found.</p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
            <table className="min-w-full divide-y divide-neutral-200 text-left text-sm">
              <thead className="bg-neutral-50 text-xs font-semibold uppercase text-neutral-600">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Factory / Sizes</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {products.map((product) => {
                  const isBusy = busyProductId === product.id;
                  return (
                    <tr key={product.id}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {product.imageUrls[0] ? (
                            <img
                              src={product.imageUrls[0]}
                              alt={product.name}
                              className="h-10 w-10 rounded-lg border border-neutral-200 object-cover"
                            />
                          ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-neutral-100 text-xs text-neutral-400">
                              No img
                            </div>
                          )}
                          <div>
                            <div className="font-medium text-neutral-900">{product.name}</div>
                            <div className="text-xs text-neutral-500">
                              {product.brand}
                              {product.sku ? ` · SKU: ${product.sku}` : ""}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs capitalize text-neutral-700">
                        {product.category} · {product.conditionType}
                      </td>
                      <td className="px-4 py-3 text-xs text-neutral-600">
                        <div>{product.factoryName ?? "—"}</div>
                        {product.sizeRange && (
                          <div className="text-neutral-500">{product.sizeRange}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-medium text-neutral-900">
                        {formatPrice(product.priceCents, product.currency)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            product.isAvailable
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-neutral-200 text-neutral-700"
                          }`}
                        >
                          {product.isAvailable ? "Available" : "Archived"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditForm(product)}
                            className="rounded-lg border border-neutral-300 px-2.5 py-1 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
                          >
                            Edit
                          </button>
                          {product.isAvailable ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleArchive(product)}
                              className="rounded-lg border border-rose-300 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-40"
                            >
                              Archive
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleRestore(product)}
                              className="rounded-lg border border-emerald-300 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-40"
                            >
                              Restore
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <nav aria-label="Pagination" className="flex items-center justify-between text-sm">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-neutral-300 px-3 py-1.5 disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-neutral-600">
              Page {page} of {totalPages} ({total} total)
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-neutral-300 px-3 py-1.5 disabled:opacity-40"
            >
              Next
            </button>
          </nav>
        </>
      )}
    </AdminLayout>
  );
}
