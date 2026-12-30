import type { Env } from "../shared/env.ts";
import { createGhlClient } from "../shared/ghl.ts";
import { isContactPaused, isSendEnabled } from "../shared/kill-switch.ts";
import { researchLead } from "./anthropic.ts";
import type { ResearchResult } from "./schema.ts";
import { applyTierOverride } from "./tier.ts";

export interface StepRetryConfig {
  limit: number;
  delay: string | number;
  backoff?: "constant" | "linear" | "exponential";
}

export interface StepDoConfig {
  retries?: StepRetryConfig;
  timeout?: string | number;
}

export interface StepRunnerLike {
  do<T>(name: string, callback: () => Promise<T>): Promise<T>;
  do<T>(name: string, config: StepDoConfig, callback: () => Promise<T>): Promise<T>;
}

export interface RunResearchDeps {
  env: Env;
  step: StepRunnerLike;
  skillText: string;
  fetchImpl?: typeof fetch;
  now?: () => string;
}

export type ResearchOutcome =
  | { status: "skip"; reason: "sdr_send_disabled" | "contact_paused" }
  | { status: "invalid_output"; error: string }
  | { status: "completed"; contactId: string; result: ResearchResult };

const RESEARCH_STEP_CONFIG: StepDoConfig = {
  retries: {
    limit: 2,
    delay: "5 seconds",
    backoff: "exponential",
  },
};

/**
 * Portable research workflow runner with no cloudflare:workers imports.
 * Executes separate durable steps for contact fetch, research, refresh, field write, and note write.
 */
export async function runResearch(
  contactId: string,
  deps: RunResearchDeps,
): Promise<ResearchOutcome> {
  const { env, step, skillText, fetchImpl, now } = deps;

  if (!isSendEnabled(env)) {
    return { status: "skip", reason: "sdr_send_disabled" };
  }

  const ghl = createGhlClient({
    apiToken: env.GHL_API_TOKEN,
    locationId: env.GHL_LOCATION_ID,
    fetchImpl,
    fieldIds: {
      lead_tier: env.GHL_FIELD_LEAD_TIER,
      lead_segment: env.GHL_FIELD_LEAD_SEGMENT,
      lead_reason: env.GHL_FIELD_LEAD_REASON,
    },
  });

  const contact = await step.do("fetch-contact", () => ghl.getContact(contactId));
  if (isContactPaused(contact)) {
    return { status: "skip", reason: "contact_paused" };
  }

  const research = await step.do("research-lead", RESEARCH_STEP_CONFIG, () =>
    researchLead(contact, {
      apiKey: env.ANTHROPIC_API_KEY,
      skillText,
      fetchImpl,
      readOnDate: now ? now() : undefined,
    }),
  );

  if (research.status === "invalid_output") {
    return { status: "invalid_output", error: research.error };
  }

  const finalResult = applyTierOverride(research.result);

  const refresh = await step.do("refresh-contact", async () => {
    if (!isSendEnabled(env)) {
      return { skipReason: "sdr_send_disabled" as const };
    }
    const freshContact = await ghl.getContact(contactId);
    if (isContactPaused(freshContact)) {
      return { skipReason: "contact_paused" as const };
    }
    return { skipReason: null };
  });

  if (refresh.skipReason) {
    return { status: "skip", reason: refresh.skipReason };
  }

  if (!isSendEnabled(env)) {
    return { status: "skip", reason: "sdr_send_disabled" };
  }

  await step.do("write-fields", () =>
    ghl.updateCustomFields(contactId, {
      lead_tier: finalResult.tier,
      lead_segment: finalResult.segment,
      lead_reason: finalResult.tier_reason,
    }),
  );

  if (!isSendEnabled(env)) {
    return { status: "skip", reason: "sdr_send_disabled" };
  }

  await step.do("write-note", () =>
    ghl.addNote(contactId, JSON.stringify(finalResult, null, 2)),
  );

  return {
    status: "completed",
    contactId,
    result: finalResult,
  };
}
