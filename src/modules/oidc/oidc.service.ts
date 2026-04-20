import { db } from "../../db/client";
import { clients, authorization_codes, users } from "../../db/schema";
import { eq, and } from "drizzle-orm";
import { config } from "../../config";
import { generateRandomToken } from "../../utils/crypto";
import { verifyPkce } from "../../utils/pkce";
import { generateAccessToken, generateIdToken, getJwks } from "../../utils/jwt";

export function getOpenIdConfiguration() {
  return {
    issuer: config.oidcIssuer,
    authorization_endpoint: `${config.oidcIssuer}/oidc/authorize`,
    token_endpoint: `${config.oidcIssuer}/oidc/token`,
    userinfo_endpoint: `${config.oidcIssuer}/oidc/userinfo`,
    jwks_uri: `${config.oidcIssuer}/oidc/jwks.json`,
    response_types_supported: ["code"],
    subject_types_supported: ["public"],
    id_token_signing_alg_values_supported: ["RS256"],
    scopes_supported: ["openid", "email", "profile"],
    token_endpoint_auth_methods_supported: ["client_secret_basic", "none"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["plain", "S256"],
  };
}

export async function findClient(clientId: string) {
  return await db.select().from(clients).where(eq(clients.id, clientId)).limit(1).then((rows) => rows[0] ?? null);
}

export function validateRedirectUri(client: { redirect_uris: string }, redirectUri: string) {
  return client.redirect_uris.split(",").map((uri) => uri.trim()).includes(redirectUri);
}

export async function createAuthorizationCode(payload: {
  userId: number;
  clientId: string;
  redirectUri: string;
  scope: string;
  codeChallenge?: string;
  codeChallengeMethod?: string;
  nonce?: string;
}) {
  const code = generateRandomToken(32);
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

  await db.insert(authorization_codes).values({
    code,
    user_id: payload.userId,
    client_id: payload.clientId,
    redirect_uri: payload.redirectUri,
    scope: payload.scope,
    nonce: payload.nonce,
    code_challenge: payload.codeChallenge,
    code_challenge_method: payload.codeChallengeMethod,
    expires_at: expiresAt,
  });

  return code;
}

export async function consumeAuthorizationCode(code: string, clientId: string) {
  const record = await db
    .select()
    .from(authorization_codes)
    .where(and(eq(authorization_codes.code, code), eq(authorization_codes.client_id, clientId), eq(authorization_codes.consumed, false)))
    .limit(1)
    .then((rows) => rows[0] ?? null);

  if (!record || record.expires_at < new Date()) {
    throw new Error("Authorization code invalid or expired");
  }

  await db.update(authorization_codes).set({ consumed: true }).where(eq(authorization_codes.code, code));
  return record;
}

export async function exchangeAuthorizationCode(options: {
  code: string;
  clientId: string;
  redirectUri: string;
  codeVerifier?: string;
}) {
  const record = await consumeAuthorizationCode(options.code, options.clientId);
  if (!validateRedirectUri({ redirect_uris: record.redirect_uri }, options.redirectUri)) {
    throw new Error("Redirect URI mismatch");
  }

  if (record.code_challenge) {
    const valid = verifyPkce(options.codeVerifier ?? "", record.code_challenge, record.code_challenge_method ?? "S256");
    if (!valid) {
      throw new Error("PKCE validation failed");
    }
  }

  const user = await db.select().from(users).where(eq(users.id, record.user_id)).limit(1).then((rows) => rows[0] ?? null);
  if (!user) {
    throw new Error("User not found");
  }

  const access_token = await generateAccessToken({
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    sessionId: record.code,
    scope: record.scope,
  });

  const id_token = await generateIdToken({
    userId: user.id,
    email: user.email,
    name: user.name,
    clientId: record.client_id,
    nonce: record.nonce ?? undefined,
  });

  return { access_token, id_token, scope: record.scope };
}

export async function getUserInfo(tokenPayload: { sub: string; scope?: string }) {
  const user = await db.select().from(users).where(eq(users.id, Number(tokenPayload.sub))).limit(1).then((rows) => rows[0] ?? null);
  if (!user) {
    throw new Error("User not found");
  }

  return {
    sub: String(user.id),
    email: user.email,
    email_verified: user.email_verified,
    name: user.name,
  };
}

export { getJwks };
