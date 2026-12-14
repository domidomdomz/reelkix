import type { ScanResponse } from "@reelkix/shared";
import type {
  StorageAdapter,
  SupportedImageMimeType,
} from "../../shared/storage/storage.interface.js";
import type { QuotationsService } from "../quotations/quotations.service.js";
import type { ProductMatcher } from "./product-matcher.service.js";
import type { VisionProvider } from "./vision.provider.js";

export interface ScanImageInput {
  buffer: Buffer;
  mimeType: SupportedImageMimeType;
}

export interface VisionService {
  scanImage(input: ScanImageInput): Promise<ScanResponse>;
}

export interface VisionServiceDeps {
  storage: StorageAdapter;
  visionProvider: VisionProvider;
  matcher: ProductMatcher;
  quotations: QuotationsService;
}

export function createVisionService(deps: VisionServiceDeps): VisionService {
  return {
    async scanImage(input) {
      const [upload, identification] = await Promise.all([
        deps.storage.uploadImage({
          buffer: input.buffer,
          mimeType: input.mimeType,
          prefix: "scans",
        }),
        deps.visionProvider.identify({
          buffer: input.buffer,
          mimeType: input.mimeType,
        }),
      ]);

      const match = await deps.matcher.match(identification);
      const quotation = await deps.quotations.createFromScan({
        customerImageUrl: upload.url,
        aiResult: identification,
        matchedProductId: match && match.matchType === "exact" ? match.product.id : null,
      });

      return {
        identification,
        match: match
          ? { productId: match.product.id, score: match.score, matchType: match.matchType }
          : null,
        quotation: {
          code: quotation.code,
          status: quotation.status,
        },
      };
    },
  };
}
