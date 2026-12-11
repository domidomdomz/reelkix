import { buildApp } from "./app.js";
import { config } from "./config.js";
import { createCatalogueService } from "./modules/catalogue/catalogue.service.js";
import { createDb } from "./shared/db/client.js";

const { db, close } = createDb(config.DATABASE_URL);
const app = buildApp({
  corsOrigin: config.CORS_ORIGIN,
  db,
  catalogue: createCatalogueService(db),
});
app.addHook("onClose", async () => {
  await close();
});

await app.listen({ port: config.PORT, host: "0.0.0.0" });
