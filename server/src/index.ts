import { buildApp } from "./app.js";
import { config } from "./config.js";

const app = buildApp({ corsOrigin: config.CORS_ORIGIN });
await app.listen({ port: config.PORT, host: "0.0.0.0" });
