import { buildApp } from "./app.js";
import { config } from "./config.js";
import { createCatalogueService } from "./modules/catalogue/catalogue.service.js";
import { createDb } from "./shared/db/client.js";
import { DEFAULT_LOCAL_UPLOADS_DIR } from "./shared/storage/storage.factory.js";

const { db, close } = createDb(config.DATABASE_URL);
const app = buildApp({
  corsOrigin: config.CORS_ORIGIN,
  db,
  catalogue: createCatalogueService(db),
  localUploadsDir:
    config.STORAGE_DRIVER === "local" ? DEFAULT_LOCAL_UPLOADS_DIR : undefined,
});
app.addHook("onClose", async () => {
  await close();
});

await app.listen({ port: config.PORT, host: "0.0.0.0" });
