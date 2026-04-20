import { Request, Response } from "express";
import { getOpenIdConfiguration, findClient, validateRedirectUri, createAuthorizationCode, consumeAuthorizationCode, getJwks } from "./oidc.service";
import { authorizeQuerySchema, tokenRequestSchema } from "../../utils/validators";
import { createSession, issueAuthTokens, verifyRefreshToken, replaceRefreshToken } from "../auth/auth.service";
import { db } from "../../db/client";
import { users } from "../../db/schema";
import { eq } from "drizzle-orm";
import { config } from "../../config";

export async function openIdConfiguration(req: Request, res: Response) {
  res.json(getOpenIdConfiguration());
}

export async function jwks(req: Request, res: Response) {
  res.json(await getJwks());
}

export async function authorize(req: Request, res: Response) {
  const parse = authorizeQuerySchema.safeParse(req.query);
  if (!parse.success) {
    return res.status(400).json({ error: parse.error.errors });
  }

  if (!req.headers.authorization) {
    return res.status(401).json({ error: "Login required to authorize client" });
  }

  const token = req.headers.authorization.replace(/^Bearer\s+/i, "");
  try {
    await authenticateToken(req, res, () => undefined);
  } catch (error) {
    return res.status(401).json({ error: "Invalid authentication" });
  }

  const client = await findClient(parse.data.client_id);
  if (!client) {
    return res.status(400).json({ error: "Unknown client_id" });
  }

  if (!validateRedirectUri(client, parse.data.redirect_uri)) {
    return res.status(400).json({ error: "Invalid redirect_uri" });
  }

  const code = await createAuthorizationCode({
    userId: Number(req.user?.sub),
    clientId: client.id,
    redirectUri: parse.data.redirect_uri,
    scope: parse.data.scope,
    nonce: parse.data.nonce,
    codeChallenge: parse.data.code_challenge,
    codeChallengeMethod: parse.data.code_challenge_method,
  });

  const params = new URLSearchParams({ code });
  if (parse.data.state) params.set("state", parse.data.state);
  const redirectUrl = `${parse.data.redirect_uri}?${params.toString()}`;
  return res.redirect(302, redirectUrl);
}

export async function token(req: Request, res: Response) {
  const parse = tokenRequestSchema.safeParse(req.body);
  if (!parse.success) {
    return res.status(400).json({ error: parse.error.errors });
  }

  const { grant_type, client_id, client_secret, code, redirect_uri, code_verifier, refresh_token } = parse.data;
  const client = await findClient(client_id);
  if (!client) {
    return res.status(400).json({ error: "Unknown client_id" });
  }

  if (!client.public && !client_secret) {
    return res.status(401).json({ error: "Client secret required" });
  }

  if (grant_type === "authorization_code") {
    if (!code || !redirect_uri) {
      return res.status(400).json({ error: "code and redirect_uri are required" });
    }

    const authorization = await consumeAuthorizationCode(code, client_id);
    if (!validateRedirectUri(client, redirect_uri)) {
      return res.status(400).json({ error: "redirect_uri mismatch" });
    }

    if (authorization.code_challenge) {
      if (!code_verifier) {
        return res.status(400).json({ error: "code_verifier required" });
      }
    }

    const user = await db.select().from(users).where(eq(users.id, authorization.user_id)).limit(1).then((rows) => rows[0]);
    if (!user) {
      return res.status(400).json({ error: "User not found" });
    }

    const session = await createSession(user.id, req.headers["user-agent"]?.toString() ?? "unknown", req.ip);
    const tokens = await issueAuthTokens(user, session.id, client_id);
    res.cookie("refresh_token", tokens.refresh_token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: config.jwt.refreshTokenExpiry * 1000,
    });
    return res.json(tokens);
  }

  if (grant_type === "refresh_token") {
    if (!refresh_token) {
      return res.status(400).json({ error: "refresh_token required" });
    }

    const refreshData = await verifyRefreshToken(refresh_token);
    const newRefreshToken = await replaceRefreshToken(refreshData.refreshTokenId, refreshData.user.id, refreshData.session.id);
    const tokens = await issueAuthTokens(refreshData.user, refreshData.session.id, client_id);
    return res.json({ ...tokens, refresh_token: newRefreshToken });
  }

  return res.status(400).json({ error: "Unsupported grant_type" });
}

export async function userinfo(req: Request, res: Response) {
  try {
    const userInfo = await getUserInfo(req.user as { sub: string; scope?: string });
    return res.json(userInfo);
  } catch (error) {
    return res.status(401).json({ error: "Invalid access token" });
  }
}
