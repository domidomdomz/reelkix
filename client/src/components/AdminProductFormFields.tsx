import {
  CONDITION_TYPES,
  PRODUCT_CATEGORIES,
  PRODUCT_SUBCATEGORIES_BY_CATEGORY,
  type Product,
  type ProductSubcategory,
} from "@reelkix/shared";
import {
  formatCategory,
  formatConditionType,
  formatSubcategory,
} from "../lib/format";

export interface ProductFormState {
  name: string;
  brand: string;
  slug: string;
  sku: string;
  category: Product["category"];
  subcategory: ProductSubcategory | "";
  conditionType: Product["conditionType"];
  factoryName: string;
  colorway: string;
  sizeRange: string;
  pricePhp: string;
  aliases: string;
  isAvailable: boolean;
}

export const EMPTY_PRODUCT_FORM: ProductFormState = {
  name: "",
  brand: "",
  slug: "",
  sku: "",
  category: "footwear",
  subcategory: "",
  conditionType: "replica",
  factoryName: "",
  colorway: "",
  sizeRange: "",
  pricePhp: "",
  aliases: "",
  isAvailable: true,
};

interface AdminProductFormFieldsProps {
  idPrefix: string;
  form: ProductFormState;
  onChange: (next: ProductFormState) => void;
}

export function AdminProductFormFields({
  idPrefix,
  form,
  onChange,
}: AdminProductFormFieldsProps) {
  return (
    <>
      <div>
        <label
          htmlFor={`${idPrefix}-name`}
          className="block text-xs font-medium text-neutral-700"
        >
          Name *
        </label>
        <input
          id={`${idPrefix}-name`}
          type="text"
          required
          value={form.name}
          onChange={(e) => onChange({ ...form, name: e.target.value })}
          className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          placeholder="Air Jordan 1 High Chicago"
        />
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-brand`}
          className="block text-xs font-medium text-neutral-700"
        >
          Brand *
        </label>
        <input
          id={`${idPrefix}-brand`}
          type="text"
          required
          value={form.brand}
          onChange={(e) => onChange({ ...form, brand: e.target.value })}
          className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          placeholder="Nike"
        />
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-price`}
          className="block text-xs font-medium text-neutral-700"
        >
          Price (PHP) *
        </label>
        <input
          id={`${idPrefix}-price`}
          type="number"
          step="0.01"
          min="0"
          required
          value={form.pricePhp}
          onChange={(e) => onChange({ ...form, pricePhp: e.target.value })}
          className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          placeholder="6500"
        />
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-category`}
          className="block text-xs font-medium text-neutral-700"
        >
          Category
        </label>
        <select
          id={`${idPrefix}-category`}
          value={form.category}
          onChange={(e) =>
            onChange({
              ...form,
              category: e.target.value as Product["category"],
              subcategory: "",
            })
          }
          className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
        >
          {PRODUCT_CATEGORIES.map((item) => (
            <option key={item} value={item}>
              {formatCategory(item)}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-subcategory`}
          className="block text-xs font-medium text-neutral-700"
        >
          Subcategory (optional)
        </label>
        <select
          id={`${idPrefix}-subcategory`}
          value={form.subcategory}
          onChange={(e) =>
            onChange({
              ...form,
              subcategory: e.target.value as ProductSubcategory | "",
            })
          }
          className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
        >
          <option value="">None</option>
          {PRODUCT_SUBCATEGORIES_BY_CATEGORY[form.category].map((item) => (
            <option key={item} value={item}>
              {formatSubcategory(item)}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-condition`}
          className="block text-xs font-medium text-neutral-700"
        >
          Condition
        </label>
        <select
          id={`${idPrefix}-condition`}
          value={form.conditionType}
          onChange={(e) =>
            onChange({
              ...form,
              conditionType: e.target.value as Product["conditionType"],
            })
          }
          className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
        >
          {CONDITION_TYPES.map((item) => (
            <option key={item} value={item}>
              {formatConditionType(item)}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-sku`}
          className="block text-xs font-medium text-neutral-700"
        >
          SKU (optional)
        </label>
        <input
          id={`${idPrefix}-sku`}
          type="text"
          value={form.sku}
          onChange={(e) => onChange({ ...form, sku: e.target.value })}
          className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          placeholder="DZ5485-612"
        />
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-slug`}
          className="block text-xs font-medium text-neutral-700"
        >
          Slug (auto-generated if blank)
        </label>
        <input
          id={`${idPrefix}-slug`}
          type="text"
          value={form.slug}
          onChange={(e) => onChange({ ...form, slug: e.target.value })}
          className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          placeholder="air-jordan-1-high-chicago"
        />
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-factory`}
          className="block text-xs font-medium text-neutral-700"
        >
          Factory / Batch
        </label>
        <input
          id={`${idPrefix}-factory`}
          type="text"
          value={form.factoryName}
          onChange={(e) => onChange({ ...form, factoryName: e.target.value })}
          className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          placeholder="LJR"
        />
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-colorway`}
          className="block text-xs font-medium text-neutral-700"
        >
          Colorway
        </label>
        <input
          id={`${idPrefix}-colorway`}
          type="text"
          value={form.colorway}
          onChange={(e) => onChange({ ...form, colorway: e.target.value })}
          className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          placeholder="Varsity Red/White-Black"
        />
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-size-range`}
          className="block text-xs font-medium text-neutral-700"
        >
          Size Range
        </label>
        <input
          id={`${idPrefix}-size-range`}
          type="text"
          value={form.sizeRange}
          onChange={(e) => onChange({ ...form, sizeRange: e.target.value })}
          className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          placeholder="EU 36-46"
        />
      </div>

      <div className="md:col-span-2">
        <label
          htmlFor={`${idPrefix}-aliases`}
          className="block text-xs font-medium text-neutral-700"
        >
          Aliases (comma-separated, helps AI Vision match)
        </label>
        <input
          id={`${idPrefix}-aliases`}
          type="text"
          value={form.aliases}
          onChange={(e) => onChange({ ...form, aliases: e.target.value })}
          className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          placeholder="AJ1 Chicago, Lost and Found"
        />
      </div>

      <div className="flex items-center gap-2 md:col-span-3">
        <input
          id={`${idPrefix}-available`}
          type="checkbox"
          checked={form.isAvailable}
          onChange={(e) => onChange({ ...form, isAvailable: e.target.checked })}
          className="h-4 w-4 rounded border-neutral-300"
        />
        <label htmlFor={`${idPrefix}-available`} className="text-sm text-neutral-800">
          Available in public catalogue
        </label>
      </div>
    </>
  );
}
