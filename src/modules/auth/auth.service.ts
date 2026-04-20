import argon2 from "argon2";
import { eq, and } from "drizzle-orm";
import { db } from "../../db/client";
import {
  users,
  sessions,
  refresh_tokens,
  verification_tokens,
} from "../../db/schema";
import { config } from "../../config";
import { generateRandomToken, hashToken } from "../../utils/crypto";
import { generateAccessToken, generateIdToken } from "../../utils/jwt";

export interface AuthResult {
  access_token: string;
  id_token: string;
  refresh_token: string;
  token_type: "Bearer";
  expires_in: number;
}

export async function hashPassword(password: string) {
  return argon2.hash(password);
}

export async function verifyPassword(hash: string, password: string) {
  return argon2.verify(hash, password);
}

export async function getUserByEmail(email: string) {
  return await db.select().from(users).where(eq(users.email, email)).limit(1).then((rows) => rows[0] ?? null);
}

export async function getUserById(userId: number) {
  return await db.select().from(users).where(eq(users.id, userId)).limit(1).then((rows) => rows[0] ?? null);
}

export async function createUser(email: string, password: string, name: string) {
  const existing = await getUserByEmail(email);
  if (existing) {
    throw new Error("User already exists");
  }

  const password_hash = await hashPassword(password);
  const result = await db.insert(users).values({ email, password_hash, name }).returning();
  return result[0]!;
}

export async function createSession(userId: number, userAgent: string, ipAddress: string) {
  const expiresAt = new Date(Date.now() + config.jwt.refreshTokenExpiry * 1000);
  const result = await db
    .insert(sessions)
    .values({ user_id: userId, user_agent: userAgent, ip_address: ipAddress, expires_at: expiresAt })
    .returning();

  return result[0]!;
}

export async function createRefreshToken(userId: number, sessionId: string) {
  const token = generateRandomToken(48);
  const token_hash = hashToken(token);
  const expiresAt = new Date(Date.now() + config.jwt.refreshTokenExpiry * 1000);

  await db.insert(refresh_tokens).values({ token_hash, user_id: userId, session_id: sessionId, expires_at: expiresAt });

  return token;
}

export async function createVerificationToken(userId: number, type: "email_verification" | "password_reset") {
  const token = generateRandomToken(40);
  const token_hash = hashToken(token);
  const expiresIn = type === "email_verification" ? config.tokenExpiry.emailVerification : config.tokenExpiry.passwordReset;
  const expiresAt = new Date(Date.now() + expiresIn * 1000);

  await db.insert(verification_tokens).values({ token_hash, user_id: userId, type, expires_at: expiresAt });
  return token;
}

export async function consumeVerificationToken(token: string, type: "email_verification" | "password_reset") {
  const tokenHash = hashToken(token);
  const record = await db
    .select()
    .from(verification_tokens)
    .where(and(eq(verification_tokens.token_hash, tokenHash), eq(verification_tokens.type, type), eq(verification_tokens.used, false)))
    .limit(1)
    .then((rows) => rows[0] ?? null);

  if (!record) {
    throw new Error("Invalid or expired verification token");
  }

  if (record.expires_at < new Date()) {
    throw new Error("Verification token expired");
  }

  await db.update(verification_tokens).set({ used: true }).where(eq(verification_tokens.id, record.id));
  return record.user_id;
}

export async function authenticateUser(email: string, password: string) {
  const user = await getUserByEmail(email);
  if (!user) {
    throw new Error("Invalid credentials");
  }

  const valid = await verifyPassword(user.password_hash, password);
  if (!valid) {
    throw new Error("Invalid credentials");
  }

  return user;
}

export async function revokeSession(sessionId: string) {
  await db.update(sessions).set({ revoked: true }).where(eq(sessions.id, sessionId));
  await db.update(refresh_tokens).set({ revoked: true }).where(eq(refresh_tokens.session_id, sessionId));
}

export async function logoutSession(sessionId: string) {
  await revokeSession(sessionId);
}

export async function issueAuthTokens(user: { id: number; email: string; name: string; role: string }, sessionId: string, clientId = "auth-service") {
  const access_token = await generateAccessToken({
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    sessionId,
    scope: "openid email profile",
  });

  const id_token = await generateIdToken({
    userId: user.id,
    email: user.email,
    name: user.name,
    clientId,
  });

  const refresh_token = await createRefreshToken(user.id, sessionId);

  return {
    access_token,
    id_token,
    refresh_token,
    token_type: "Bearer" as const,
    expires_in: config.jwt.accessTokenExpiry,
  };
}

export async function verifyRefreshToken(token: string) {
  const tokenHash = hashToken(token);
  const record = await db
    .select()
    .from(refresh_tokens)
    .where(and(eq(refresh_tokens.token_hash, tokenHash), eq(refresh_tokens.revoked, false)))
    .limit(1)
    .then((rows) => rows[0] ?? null);

  if (!record) {
    throw new Error("Invalid refresh token");
  }

  if (record.expires_at < new Date()) {
    throw new Error("Refresh token expired");
  }

  const session = await db
    .select()
    .from(sessions)
    .where(eq(sessions.id, record.session_id))
    .limit(1)
    .then((rows) => rows[0] ?? null);

  if (!session || session.revoked || session.expires_at < new Date()) {
    throw new Error("Session invalidated");
  }

  const user = await getUserById(record.user_id);
  if (!user) {
    throw new Error("User not found");
  }

  return { user, session, refreshTokenId: record.id };
}

export async function replaceRefreshToken(oldTokenId: string, userId: number, sessionId: string) {
  await db.update(refresh_tokens).set({ revoked: true }).where(eq(refresh_tokens.id, oldTokenId));
  return await createRefreshToken(userId, sessionId);
}
