import { config } from "../../config.js";
import { createDb } from "./client.js";
import { seedCatalogue } from "./seed-catalogue.js";

const { db, close } = createDb(config.DATABASE_URL);
const count = await seedCatalogue(db);
console.log(`Seeded ${count} products`);
await close();
