import { config } from "./src/config";

export default {
  schema: "./src/db/schema.ts",
  driver: "pg",
  dbCredentials: {
    connectionString: config.databaseUrl,
  },
  out: "./drizzle/migrations",
};
