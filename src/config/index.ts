import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({ path: ".env" });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.string().default("4000"),
  APP_URL: z.string().url().default("http://localhost:4000"),
  OIDC_ISSUER: z.string().url().default("http://localhost:4000"),
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  JWT_PRIVATE_KEY: z.string().min(1),
  JWT_PUBLIC_KEY: z.string().min(1),
  JWT_KID: z.string().default("auth-service-key"),
  ACCESS_TOKEN_EXPIRY: z.string().default("900"),
  ID_TOKEN_EXPIRY: z.string().default("900"),
  REFRESH_TOKEN_EXPIRY: z.string().default("2592000"),
  EMAIL_VERIFICATION_TOKEN_EXPIRY: z.string().default("86400"),
  PASSWORD_RESET_TOKEN_EXPIRY: z.string().default("3600"),
  CSRF_COOKIE_NAME: z.string().default("XSRF-TOKEN"),
  CSRF_HEADER_NAME: z.string().default("X-CSRF-Token"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Environment validation failed:", parsed.error.format());
  process.exit(1);
}

const env = parsed.data;

export const config = {
  nodeEnv: env.NODE_ENV,
  port: Number(env.PORT),
  appUrl: env.APP_URL,
  oidcIssuer: env.OIDC_ISSUER,
  databaseUrl: env.DATABASE_URL,
  redisUrl: env.REDIS_URL,
  jwt: {
    privateKey: env.JWT_PRIVATE_KEY.replace(/\\n/g, "\n"),
    publicKey: env.JWT_PUBLIC_KEY.replace(/\\n/g, "\n"),
    kid: env.JWT_KID,
    accessTokenExpiry: Number(env.ACCESS_TOKEN_EXPIRY),
    idTokenExpiry: Number(env.ID_TOKEN_EXPIRY),
    refreshTokenExpiry: Number(env.REFRESH_TOKEN_EXPIRY),
  },
  tokenExpiry: {
    emailVerification: Number(env.EMAIL_VERIFICATION_TOKEN_EXPIRY),
    passwordReset: Number(env.PASSWORD_RESET_TOKEN_EXPIRY),
  },
  csrf: {
    cookieName: env.CSRF_COOKIE_NAME,
    headerName: env.CSRF_HEADER_NAME,
  },
};
