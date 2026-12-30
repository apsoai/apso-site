import type { Env } from "./env.ts";

export const PAUSED_TAG = "sdr-paused";

/**
 * Returns true only when SDR_SEND_ENABLED is explicitly set to "true".
 */
export function isSendEnabled(env: Pick<Env, "SDR_SEND_ENABLED">): boolean {
  return env.SDR_SEND_ENABLED?.trim().toLowerCase() === "true";
}

/**
 * Returns true when the contact carries the sdr-paused tag.
 */
export function isContactPaused(contact: { tags?: readonly string[] | null }): boolean {
  if (!Array.isArray(contact.tags)) {
    return false;
  }
  return contact.tags.some(
    (tag) => typeof tag === "string" && tag.trim().toLowerCase() === PAUSED_TAG,
  );
}
