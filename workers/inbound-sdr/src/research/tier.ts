import type { ResearchResult, Tier } from "./schema.ts";

/**
 * Computes the authoritative lead tier from the rubric rules in SKILL.md.
 */
export function computeTier(
  result: Pick<ResearchResult, "segment" | "intent_signals" | "disqualifiers">,
): Tier {
  if (result.disqualifiers.length > 0 || result.segment === "none") {
    return "C";
  }

  if (result.segment !== "D" && result.intent_signals.length > 0) {
    return "A";
  }

  return "B";
}

function describeOverrideTrigger(
  result: Pick<ResearchResult, "segment" | "intent_signals" | "disqualifiers">,
): string {
  if (result.disqualifiers.length > 0) {
    const quoted = result.disqualifiers.map((item) => `"${item}"`).join(", ");
    const label = result.disqualifiers.length === 1 ? "disqualifier" : "disqualifiers";
    return `${label} ${quoted}`;
  }
  if (result.segment === "none") {
    return 'segment "none"';
  }
  if (result.segment === "D") {
    return 'segment "D"';
  }
  if (result.intent_signals.length === 0) {
    return "no intent signals";
  }
  return "the rubric rules";
}

/**
 * Overrides the model tier whenever it diverges from computeTier and appends
 * a plain sentence to tier_reason recording the change and its trigger.
 */
export function applyTierOverride(result: ResearchResult): ResearchResult {
  const computedTier = computeTier(result);
  if (computedTier === result.tier) {
    return result;
  }

  const baseReason = result.tier_reason.trim();
  const separator = /[.!?]$/.test(baseReason) ? " " : ". ";
  const trigger = describeOverrideTrigger(result);
  const overrideNote = `Code overrode the tier from "${result.tier}" to "${computedTier}" due to ${trigger}.`;

  return {
    ...result,
    tier: computedTier,
    tier_reason: `${baseReason}${separator}${overrideNote}`,
  };
}
