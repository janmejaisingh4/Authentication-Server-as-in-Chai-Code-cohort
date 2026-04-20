import { db } from "../../db/client";
import { users } from "../../db/schema";

export async function findUserById(userId: number) {
  return await db.select().from(users).where(users.id.eq(userId)).limit(1).then((rows) => rows[0] ?? null);
}

export async function listUsers() {
  return await db.select({ id: users.id, email: users.email, name: users.name, role: users.role, email_verified: users.email_verified, created_at: users.created_at }).from(users);
}
