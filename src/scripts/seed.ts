import { db } from "../db/client";
import { users, clients } from "../db/schema";
import { hashPassword } from "../modules/auth/auth.service";

const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? "admin@example.com";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? "AdminP@ssw0rd!";
const CLIENT_ID = process.env.CLIENT_ID ?? "client.mvp";
const CLIENT_REDIRECT_URI = process.env.CLIENT_REDIRECT_URI ?? "http://localhost:3000/callback";

async function seed() {
  const passwordHash = await hashPassword(ADMIN_PASSWORD);
  const existing = await db.select().from(users).where(users.email.eq(ADMIN_EMAIL)).limit(1).then((rows) => rows[0]);

  if (!existing) {
    await db.insert(users).values({ email: ADMIN_EMAIL, password_hash: passwordHash, name: "Admin", role: "admin" });
    console.log(`Created admin user: ${ADMIN_EMAIL}`);
  } else {
    console.log("Admin user already exists");
  }

  const client = await db.select().from(clients).where(clients.id.eq(CLIENT_ID)).limit(1).then((rows) => rows[0]);
  if (!client) {
    await db.insert(clients).values({ id: CLIENT_ID, redirect_uris: CLIENT_REDIRECT_URI, public: true });
    console.log(`Created public OIDC client: ${CLIENT_ID}`);
  } else {
    console.log("OIDC client already exists");
  }
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
