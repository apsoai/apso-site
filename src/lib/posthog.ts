"use client";

import posthog from "posthog-js";
import { captureAttributionFromUrl } from "./attribution";

let initialized = false;

export function initPostHog() {
  if (typeof window === "undefined") return;

  const attribution = captureAttributionFromUrl();

  if (initialized) {
    if (Object.keys(attribution).length > 0) {
      posthog.register(attribution);
    }
    return;
  }

  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  if (!key) return;

  posthog.init(key, {
    api_host: host || "https://us.i.posthog.com",
    person_profiles: "identified_only",
    capture_pageview: true,
    capture_pageleave: true,
  });

  if (Object.keys(attribution).length > 0) {
    posthog.register(attribution);
  }

  initialized = true;
}

export function trackEvent(event: string, properties?: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  posthog.capture(event, properties);
}

export { posthog };
