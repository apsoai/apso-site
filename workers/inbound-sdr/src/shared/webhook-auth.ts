import { timingSafeEqual } from "node:crypto";
import type { Env } from "./env.ts";

export const WEBHOOK_SECRET_HEADER = "x-apso-webhook-secret";

const encoder = new TextEncoder();

async function sha256(value: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return new Uint8Array(digest);
}

/**
 * Verifies the webhook secret header in constant time by comparing SHA-256 digests.
 * Rejects missing, empty, or unset secrets.
 */
export async function verifyWebhookSecret(
  request: Request,
  env: Pick<Env, "SDR_WEBHOOK_SECRET">,
): Promise<boolean> {
  const expected = env.SDR_WEBHOOK_SECRET;
  if (typeof expected !== "string" || expected.trim().length === 0) {
    return false;
  }

  const provided = request.headers.get(WEBHOOK_SECRET_HEADER);
  if (provided === null || provided.length === 0) {
    return false;
  }

  const [expectedDigest, providedDigest] = await Promise.all([
    sha256(expected),
    sha256(provided),
  ]);
  return timingSafeEqual(expectedDigest, providedDigest);
}
