import {
  pgTable,
  serial,
  text,
  varchar,
  integer,
  timestamp,
  boolean,
  uniqueIndex,
  json,
  uuid,
} from "@drizzle-orm/pg-core";

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    email: varchar("email", { length: 320 }).notNull(),
    password_hash: text("password_hash").notNull(),
    name: varchar("name", { length: 128 }).notNull(),
    email_verified: boolean("email_verified").notNull().default(false),
    role: varchar("role", { length: 32 }).notNull().default("user"),
    created_at: timestamp("created_at").notNull().defaultNow(),
    updated_at: timestamp("updated_at").notNull().defaultNow(),
  },
  (users) => ({
    unique_email: uniqueIndex("users_email_idx").on(users.email),
  })
);

export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  user_id: integer("user_id").notNull().references(() => users.id),
  user_agent: text("user_agent").notNull().default("unknown"),
  ip_address: varchar("ip_address", { length: 45 }).notNull().default("0.0.0.0"),
  created_at: timestamp("created_at").notNull().defaultNow(),
  last_seen_at: timestamp("last_seen_at").notNull().defaultNow(),
  expires_at: timestamp("expires_at").notNull(),
  revoked: boolean("revoked").notNull().default(false),
});

export const accounts = pgTable("accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  user_id: integer("user_id").notNull().references(() => users.id),
  provider: varchar("provider", { length: 64 }).notNull(),
  provider_account_id: text("provider_account_id").notNull(),
  provider_data: json("provider_data").notNull().default({}),
  created_at: timestamp("created_at").notNull().defaultNow(),
});

export const refresh_tokens = pgTable("refresh_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  token_hash: text("token_hash").notNull(),
  user_id: integer("user_id").notNull().references(() => users.id),
  session_id: uuid("session_id").notNull().references(() => sessions.id),
  expires_at: timestamp("expires_at").notNull(),
  created_at: timestamp("created_at").notNull().defaultNow(),
  revoked: boolean("revoked").notNull().default(false),
});

export const verification_tokens = pgTable("verification_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  token_hash: text("token_hash").notNull(),
  user_id: integer("user_id").notNull().references(() => users.id),
  type: varchar("type", { length: 32 }).notNull(),
  expires_at: timestamp("expires_at").notNull(),
  created_at: timestamp("created_at").notNull().defaultNow(),
  used: boolean("used").notNull().default(false),
});

export const clients = pgTable("clients", {
  id: varchar("id", { length: 128 }).primaryKey(),
  secret_hash: text("secret_hash"),
  redirect_uris: text("redirect_uris").notNull(),
  grant_types: text("grant_types").notNull().default("authorization_code refresh_token"),
  response_types: text("response_types").notNull().default("code"),
  scopes: text("scopes").notNull().default("openid email profile"),
  public: boolean("public").notNull().default(true),
  created_at: timestamp("created_at").notNull().defaultNow(),
});

export const authorization_codes = pgTable("authorization_codes", {
  code: text("code").primaryKey(),
  user_id: integer("user_id").notNull().references(() => users.id),
  client_id: varchar("client_id", { length: 128 }).notNull().references(() => clients.id),
  redirect_uri: text("redirect_uri").notNull(),
  scope: text("scope").notNull(),
  nonce: text("nonce"),
  code_challenge: text("code_challenge"),
  code_challenge_method: text("code_challenge_method"),
  expires_at: timestamp("expires_at").notNull(),
  created_at: timestamp("created_at").notNull().defaultNow(),
  consumed: boolean("consumed").notNull().default(false),
});
