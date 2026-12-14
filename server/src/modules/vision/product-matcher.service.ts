import type { MatchType, Product, VisionResult } from "@reelkix/shared";
import type { CatalogueService } from "../catalogue/catalogue.service.js";

export const DEFAULT_MATCH_THRESHOLD = 0.45;
const DIFFERENT_COLORWAY_MAX_SCORE = 0.75;

export interface ProductMatch {
  product: Product;
  score: number;
  matchType: MatchType;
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

function tokenizeColorway(value: string): string[] {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

export function isColorwayCompatible(
  scannedColorway: string | null | undefined,
  productColorway: string | null | undefined,
): boolean {
  if (!scannedColorway || !productColorway) {
    return true;
  }

  const scannedTokens = tokenizeColorway(scannedColorway);
  const productTokens = tokenizeColorway(productColorway);
  if (scannedTokens.length === 0 || productTokens.length === 0) {
    return true;
  }

  const scannedSet = new Set(scannedTokens);
  const productSet = new Set(productTokens);
  const [smaller, larger] =
    scannedSet.size <= productSet.size ? [scannedSet, productSet] : [productSet, scannedSet];

  for (const token of smaller) {
    if (!larger.has(token)) {
      return false;
    }
  }
  return true;
}

function buildProductMatch(
  product: Product,
  score: number,
  scannedColorway: string | null,
): ProductMatch {
  const compatible = isColorwayCompatible(scannedColorway, product.colorway);
  if (compatible) {
    return { product, score, matchType: "exact" };
  }
  return {
    product,
    score: Math.min(score, DIFFERENT_COLORWAY_MAX_SCORE),
    matchType: "different_colorway",
  };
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
          return buildProductMatch(aliasMatch, 1, result.colorway);
        }
      }

      const queryText = [result.brand, result.modelName, result.colorway]
        .filter(Boolean)
        .join(" ")
        .trim();
      if (!queryText) {
        return null;
      }

      const similar = await catalogue.findMostSimilar(queryText, threshold);
      if (!similar) {
        return null;
      }
      return buildProductMatch(similar.product, similar.score, result.colorway);
    },
  };
}
