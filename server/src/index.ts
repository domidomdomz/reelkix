import * as Sentry from "@sentry/node";
import { buildApp } from "./app.js";
import { config } from "./config.js";

if (config.SENTRY_DSN) {
  Sentry.init({
    dsn: config.SENTRY_DSN,
    environment: config.NODE_ENV,
  });
}
import { createAdminProductsService } from "./modules/admin/admin-products.service.js";
import { createAdminUsersService } from "./modules/admin/admin-users.service.js";
import { createAuthService } from "./modules/admin/auth.service.js";
import { createCatalogueService } from "./modules/catalogue/catalogue.service.js";
import { createQuotationsService } from "./modules/quotations/quotations.service.js";
import { createProductMatcher } from "./modules/vision/product-matcher.service.js";
import { createVisionProvider } from "./modules/vision/vision.provider.js";
import { createVisionService } from "./modules/vision/vision.service.js";
import { createDb } from "./shared/db/client.js";
import {
  createStorageAdapter,
  DEFAULT_LOCAL_UPLOADS_DIR,
} from "./shared/storage/storage.factory.js";

const { db, close } = createDb(config.DATABASE_URL);
const auth = createAuthService(db);
const catalogue = createCatalogueService(db);
const quotations = createQuotationsService(db, catalogue);
const storage = createStorageAdapter(config);
const adminProducts = createAdminProductsService(db, storage);
const adminUsers = createAdminUsersService(db);
const visionProvider = createVisionProvider(config);
const matcher = createProductMatcher(catalogue);
const vision = createVisionService({
  storage,
  visionProvider,
  matcher,
  quotations,
});

const app = buildApp({
  corsOrigin: config.CORS_ORIGIN,
  db,
  catalogue,
  quotations,
  vision,
  auth,
  adminProducts,
  adminUsers,
  jwtSecret: config.JWT_SECRET,
  isProduction: config.NODE_ENV === "production",
  localUploadsDir:
    config.STORAGE_DRIVER === "local" ? DEFAULT_LOCAL_UPLOADS_DIR : undefined,
});
app.addHook("onClose", async () => {
  await close();
});

await app.listen({ port: config.PORT, host: "0.0.0.0" });
