import type { ScanResponse } from "@reelkix/shared";
import type {
  StorageAdapter,
  SupportedImageMimeType,
} from "../../shared/storage/storage.interface.js";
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
}

export function createVisionService(deps: VisionServiceDeps): VisionService {
  return {
    async scanImage(input) {
      const [, identification] = await Promise.all([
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

      return {
        identification,
        match: match
          ? { productId: match.product.id, score: match.score }
          : null,
      };
    },
  };
}
