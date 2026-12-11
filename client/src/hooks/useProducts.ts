import { fetchProduct, fetchProducts } from "../lib/api";
import { catalogueQueryFromParams } from "../lib/catalogue-query";
import { useAsync } from "./useAsync";

export function useProducts(searchString: string) {
  return useAsync(
    (signal) => fetchProducts(catalogueQueryFromParams(new URLSearchParams(searchString)), signal),
    [searchString],
  );
}

export function useProduct(id: string) {
  return useAsync((signal) => fetchProduct(id, signal), [id]);
}
