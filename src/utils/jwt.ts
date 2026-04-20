import { SignJWT, jwtVerify, exportJWK, importPKCS8, importSPKI, JWTPayload } from "jose";
import { config } from "../config";

let privateKeyPromise = importPKCS8(config.jwt.privateKey, "RS256");
let publicKeyPromise = importSPKI(config.jwt.publicKey, "RS256");

export interface TokenPayload {
  sub: string;
  aud: string;
  iss: string;
  iat: number;
  exp: number;
  scope?: string;
  session_id?: string;
  role?: string;
  email?: string;
  name?: string;
}

export async function signJwt(payload: object, expiresInSeconds: number, kid?: string) {
  const key = await privateKeyPromise;
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: "RS256", kid: kid ?? config.jwt.kid })
    .setIssuedAt()
    .setIssuer(config.oidcIssuer)
    .setExpirationTime(`${expiresInSeconds}s`)
    .sign(key);
}

export async function verifyJwt(token: string) {
  const publicKey = await publicKeyPromise;
  const verified = await jwtVerify(token, publicKey, {
    issuer: config.oidcIssuer,
  });
  return verified.payload as TokenPayload;
}

export async function getJwks() {
  const publicKey = await publicKeyPromise;
  const jwk = await exportJWK(publicKey);
  return { keys: [{ ...jwk, kid: config.jwt.kid, alg: "RS256", use: "sig" }] };
}

export async function generateAccessToken(data: {
  userId: number;
  email: string;
  name: string;
  role: string;
  sessionId: string;
  scope: string;
}) {
  return signJwt(
    {
      sub: String(data.userId),
      aud: "auth-service",
      scope: data.scope,
      session_id: data.sessionId,
      email: data.email,
      name: data.name,
      role: data.role,
    },
    config.jwt.accessTokenExpiry
  );
}

export async function generateIdToken(data: {
  userId: number;
  email: string;
  name: string;
  clientId: string;
  nonce?: string;
}) {
  return signJwt(
    {
      sub: String(data.userId),
      aud: data.clientId,
      email: data.email,
      name: data.name,
      nonce: data.nonce,
    },
    config.jwt.idTokenExpiry
  );
}
