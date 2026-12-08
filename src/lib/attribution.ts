import { APP_URL } from "./constants";

export const ATTRIBUTION_KEYS = [
  "ref",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
] as const;

export type AttributionKey = (typeof ATTRIBUTION_KEYS)[number];
export type AttributionParams = Partial<Record<AttributionKey, string>>;

const STORAGE_KEY = "apso-attribution";
const APP_ORIGIN = new URL(APP_URL).origin;

/**
 * Read attribution parameters (`ref`, `utm_*`) from the current URL and
 * persist them in sessionStorage so navigating across pages on apso.ai keeps
 * the visitor's landing attribution intact.
 */
export function captureAttributionFromUrl(): AttributionParams {
  if (typeof window === "undefined") return {};

  const stored = getStoredAttribution();
  const params = new URLSearchParams(window.location.search);
  const incoming: AttributionParams = {};

  for (const key of ATTRIBUTION_KEYS) {
    const value = params.get(key)?.trim();
    if (value) {
      incoming[key] = value.slice(0, 128);
    }
  }

  if (Object.keys(incoming).length === 0) {
    return stored;
  }

  // Keep existing values if only a subset is present, while allowing explicit
  // incoming campaign parameters to override older ones in the same session.
  const merged: AttributionParams = { ...stored, ...incoming };
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // Storage unavailable (private mode or blocked): continue without persistence.
  }
  return merged;
}

export function getStoredAttribution(): AttributionParams {
  if (typeof window === "undefined") return {};
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const result: AttributionParams = {};
    for (const key of ATTRIBUTION_KEYS) {
      const value = parsed[key];
      if (typeof value === "string" && value.trim()) {
        result[key] = value.trim();
      }
    }
    return result;
  } catch {
    return {};
  }
}

/**
 * Append stored attribution query parameters to links pointing at app.apso.cloud
 * so cross-domain clicks carry `?ref=` and `?utm_*` into the signup flow.
 */
export function decorateAppUrl(
  rawHref: string,
  attrs: AttributionParams = getStoredAttribution()
): string {
  if (!rawHref || Object.keys(attrs).length === 0) return rawHref;

  try {
    const url = new URL(rawHref, typeof window !== "undefined" ? window.location.origin : "https://apso.ai");
    if (url.origin !== APP_ORIGIN) return rawHref;

    for (const key of ATTRIBUTION_KEYS) {
      const value = attrs[key];
      if (value && !url.searchParams.has(key)) {
        url.searchParams.set(key, value);
      }
    }
    return url.toString();
  } catch {
    return rawHref;
  }
}
