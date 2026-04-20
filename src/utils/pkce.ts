import crypto from "crypto";
import { base64UrlEncode } from "./crypto";

export function verifyPkce(codeVerifier: string, codeChallenge: string, method: string) {
  if (!codeVerifier || !codeChallenge) return false;

  if (method === "plain") {
    return codeVerifier === codeChallenge;
  }

  if (method === "S256") {
    const digest = crypto.createHash("sha256").update(codeVerifier).digest();
    return base64UrlEncode(digest) === codeChallenge;
  }

  return false;
}
