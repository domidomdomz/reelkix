import { CONDITION_TYPES, PRODUCT_CATEGORIES } from "@reelkix/shared";
import type { FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { formatConditionType } from "../lib/format";

const TEXT_FIELDS = ["q", "brand"] as const;
const SELECT_FIELDS = ["category", "conditionType", "sort"] as const;

export function FilterBar() {
  const [searchParams, setSearchParams] = useSearchParams();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next = new URLSearchParams();

    for (const key of [...TEXT_FIELDS, ...SELECT_FIELDS]) {
      const value = String(form.get(key) ?? "").trim();
      if (value) next.set(key, value);
    }

    const minPesos = Number(form.get("minPesos"));
    const maxPesos = Number(form.get("maxPesos"));
    if (minPesos > 0) next.set("minPriceCents", String(Math.round(minPesos * 100)));
    if (maxPesos > 0) next.set("maxPriceCents", String(Math.round(maxPesos * 100)));

    setSearchParams(next);
  }

  const minCents = Number(searchParams.get("minPriceCents") ?? 0);
  const maxCents = Number(searchParams.get("maxPriceCents") ?? 0);

  return (
    <form
      onSubmit={onSubmit}
      className="grid grid-cols-2 gap-2 rounded-xl bg-white p-3 md:grid-cols-6"
    >
      <input
        name="q"
        placeholder="Search shoes, colorway, alias"
        defaultValue={searchParams.get("q") ?? ""}
        className="col-span-2 rounded-lg border border-neutral-300 p-2 md:col-span-2"
      />
      <select
        name="category"
        defaultValue={searchParams.get("category") ?? ""}
        className="rounded-lg border border-neutral-300 p-2"
      >
        <option value="">All categories</option>
        {PRODUCT_CATEGORIES.map((category) => (
          <option key={category} value={category}>
            {category.replace("_", " ")}
          </option>
        ))}
      </select>
      <select
        name="conditionType"
        defaultValue={searchParams.get("conditionType") ?? ""}
        className="rounded-lg border border-neutral-300 p-2"
      >
        <option value="">Any condition</option>
        {CONDITION_TYPES.map((condition) => (
          <option key={condition} value={condition}>
            {formatConditionType(condition)}
          </option>
        ))}
      </select>
      <input
        name="brand"
        placeholder="Brand"
        defaultValue={searchParams.get("brand") ?? ""}
        className="rounded-lg border border-neutral-300 p-2"
      />
      <div className="flex gap-2">
        <input
          name="minPesos"
          type="number"
          min={0}
          placeholder="Min ₱"
          defaultValue={minCents ? minCents / 100 : ""}
          className="w-full rounded-lg border border-neutral-300 p-2"
        />
        <input
          name="maxPesos"
          type="number"
          min={0}
          placeholder="Max ₱"
          defaultValue={maxCents ? maxCents / 100 : ""}
          className="w-full rounded-lg border border-neutral-300 p-2"
        />
      </div>
      <select
        name="sort"
        aria-label="Sort by"
        defaultValue={searchParams.get("sort") ?? ""}
        onChange={(event) => event.currentTarget.form?.requestSubmit()}
        className="rounded-lg border border-neutral-300 p-2"
      >
        <option value="">Sort by: Default</option>
        <option value="date_desc">Date: Newest first</option>
        <option value="date_asc">Date: Oldest first</option>
        <option value="price_asc">Price: Low to high</option>
        <option value="price_desc">Price: High to low</option>
        <option value="name_asc">Model Name: A–Z</option>
        <option value="name_desc">Model Name: Z–A</option>
        <option value="brand_asc">Brand Name: A–Z</option>
        <option value="brand_desc">Brand Name: Z–A</option>
      </select>
      <button type="submit" className="rounded-lg bg-neutral-900 p-2 font-semibold text-white">
        Apply
      </button>
    </form>
  );
}
