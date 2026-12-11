import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { createDb, type Db } from "../shared/db/client.js";

export interface TestDb {
  db: Db;
  close: () => Promise<void>;
}

export function requireTestDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error(
      "TEST_DATABASE_URL is not set. Copy server/.env.example to server/.env and run docker compose up -d.",
    );
  }
  return url;
}

export async function createTestDb(): Promise<TestDb> {
  const { db, close } = createDb(requireTestDatabaseUrl());
  await migrate(db, { migrationsFolder: fileURLToPath(new URL("../../drizzle", import.meta.url)) });
  return { db, close };
}
