import type { Product, VisionResult } from "@reelkix/shared";
import type { CatalogueService } from "../catalogue/catalogue.service.js";

export const DEFAULT_MATCH_THRESHOLD = 0.45;

export interface ProductMatch {
  product: Product;
  score: number;
}

export interface ProductMatcher {
  match(result: VisionResult): Promise<ProductMatch | null>;
}

export interface ProductMatcherOptions {
  threshold?: number;
}

export function normalizeAlias(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function createProductMatcher(
  catalogue: CatalogueService,
  options: ProductMatcherOptions = {},
): ProductMatcher {
  const threshold = options.threshold ?? DEFAULT_MATCH_THRESHOLD;

  return {
    async match(result) {
      const aliasCandidates: string[] = [];
      const addCandidate = (raw: string | null | undefined) => {
        if (!raw) return;
        const normalized = normalizeAlias(raw);
        if (normalized && !aliasCandidates.includes(normalized)) {
          aliasCandidates.push(normalized);
        }
      };

      if (result.colorway) {
        addCandidate(`${result.modelName} ${result.colorway}`);
        addCandidate(`${result.brand} ${result.modelName} ${result.colorway}`);
      }
      addCandidate(result.modelName);
      addCandidate(`${result.brand} ${result.modelName}`);
      for (const candidate of result.topCandidates) {
        addCandidate(candidate);
      }

      for (const candidate of aliasCandidates) {
        const aliasMatch = await catalogue.findByNormalizedAlias(candidate);
        if (aliasMatch) {
          return { product: aliasMatch, score: 1 };
        }
      }

      const queryText = [result.brand, result.modelName, result.colorway]
        .filter(Boolean)
        .join(" ")
        .trim();
      if (!queryText) {
        return null;
      }

      return catalogue.findMostSimilar(queryText, threshold);
    },
  };
}
