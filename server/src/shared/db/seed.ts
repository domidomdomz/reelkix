import { config } from "../../config.js";
import { createDb } from "./client.js";
import { seedSuperAdmin } from "./seed-admin.js";
import { seedCatalogue } from "./seed-catalogue.js";

const { db, close } = createDb(config.DATABASE_URL);
const count = await seedCatalogue(db);
console.log(`Seeded ${count} products`);

const adminResult = await seedSuperAdmin(db);
if (adminResult.created) {
  console.log(`Seeded super_admin ${adminResult.email}`);
} else if (adminResult.email) {
  console.log(`Super admin ${adminResult.email} already exists`);
} else {
  console.log(
    "Skipped super_admin seed (SEED_SUPER_ADMIN_EMAIL / SEED_SUPER_ADMIN_PASSWORD not set)",
  );
}

await close();
