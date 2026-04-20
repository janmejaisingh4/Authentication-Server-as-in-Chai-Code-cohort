import { Request, Response } from "express";
import { eq } from "drizzle-orm";
import { db } from "../../db/client";
import { users } from "../../db/schema";
import {
  authenticateUser,
  createUser,
  createSession,
  issueAuthTokens,
  createVerificationToken,
  consumeVerificationToken,
  logoutSession,
  getUserByEmail,
  hashPassword,
} from "./auth.service";
import { loginSchema, registerSchema, resetPasswordSchema, requestPasswordResetSchema } from "../../utils/validators";
import { config } from "../../config";

export async function register(req: Request, res: Response) {
  const parse = registerSchema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: parse.error.errors });
  }

  const { email, password, name } = parse.data;
  const user = await createUser(email, password, name);
  const token = await createVerificationToken(user.id, "email_verification");
  console.info(`Email verification token for ${email}: ${token}`);

  return res.status(201).json({ message: "User registered. Verify email to unlock full access." });
}

export async function login(req: Request, res: Response) {
  const parse = loginSchema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: parse.error.errors });
  }

  const { email, password } = parse.data;
  const user = await authenticateUser(email, password);
  const session = await createSession(user.id, req.headers["user-agent"]?.toString() ?? "unknown", req.ip);
  const tokens = await issueAuthTokens(user, session.id);

  res.cookie("refresh_token", tokens.refresh_token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: config.jwt.refreshTokenExpiry * 1000,
  });

  return res.json(tokens);
}

export async function logout(req: Request, res: Response) {
  const sessionId = req.user?.session_id;
  if (!sessionId) {
    return res.status(400).json({ error: "Session missing from token" });
  }

  await logoutSession(sessionId);
  res.clearCookie("refresh_token");
  return res.json({ message: "Logged out" });
}

export async function verifyEmail(req: Request, res: Response) {
  const token = typeof req.query.token === "string" ? req.query.token : undefined;
  if (!token) {
    return res.status(400).json({ error: "Verification token is required" });
  }

  const userId = await consumeVerificationToken(token, "email_verification");
  await db.update(users).set({ email_verified: true }).where(eq(users.id, userId));

  return res.json({ message: "Email verified" });
}

export async function requestPasswordReset(req: Request, res: Response) {
  const parse = requestPasswordResetSchema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: parse.error.errors });
  }

  const user = await getUserByEmail(parse.data.email);
  if (user) {
    const token = await createVerificationToken(user.id, "password_reset");
    console.info(`Password reset token for ${user.email}: ${token}`);
  }

  return res.json({ message: "If the email exists, password reset instructions have been sent." });
}

export async function resetPassword(req: Request, res: Response) {
  const parse = resetPasswordSchema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: parse.error.errors });
  }

  const userId = await consumeVerificationToken(parse.data.token, "password_reset");
  const password_hash = await hashPassword(parse.data.password);
  await db.update(users).set({ password_hash }).where(eq(users.id, userId));

  return res.json({ message: "Password has been reset." });
}
