import type { ContactRecord } from "../shared/ghl.ts";
import { buildSystemPrompt, buildUserPrompt } from "./prompt.ts";
import { researchResultSchema, type ResearchResult } from "./schema.ts";

export const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";
export const ANTHROPIC_API_VERSION = "2023-06-01";
export const RESEARCH_MODEL = "claude-opus-5-5";
export const WEB_FETCH_TOOL_TYPE = "web_fetch_20250910";
export const MAX_WEB_FETCHES = 8;
export const RESEARCH_TIMEOUT_MS = 120_000;
const MAX_TOKENS = 4096;
const MAX_PAUSE_TURNS = 8;

interface ContentBlock {
  type?: unknown;
  text?: unknown;
  content?: unknown;
}

interface MessagesResponse {
  stop_reason?: unknown;
  content?: unknown;
}

interface ConversationMessage {
  role: "user" | "assistant";
  content: string | readonly ContentBlock[];
}

export type ResearchLeadOutcome =
  | { status: "ok"; result: ResearchResult; fetchesUsed: number }
  | { status: "invalid_output"; error: string; fetchesUsed: number };

export interface ResearchLeadOptions {
  apiKey: string;
  skillText: string;
  fetchImpl?: typeof fetch;
  readOnDate?: string;
  timeoutMs?: number;
}

export class AnthropicApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "AnthropicApiError";
    this.status = status;
  }
}

function countWebFetchResults(blocks: readonly ContentBlock[]): number {
  let count = 0;
  for (const block of blocks) {
    if (block && typeof block === "object" && block.type === "web_fetch_tool_result") {
      count += 1;
    }
  }
  return count;
}

function extractText(blocks: readonly ContentBlock[]): string {
  return blocks
    .filter(
      (block): block is { type: "text"; text: string } =>
        block !== null &&
        typeof block === "object" &&
        block.type === "text" &&
        typeof block.text === "string",
    )
    .map((block) => block.text)
    .join("")
    .trim();
}

export async function researchLead(
  contact: ContactRecord,
  options: ResearchLeadOptions,
): Promise<ResearchLeadOutcome> {
  const apiKey = options.apiKey.trim();
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is missing");
  }

  const fetchFn = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? RESEARCH_TIMEOUT_MS;
  const readOnDate = options.readOnDate ?? new Date().toISOString().slice(0, 10);
  const deadline = Date.now() + timeoutMs;

  const system = buildSystemPrompt(options.skillText);
  const messages: ConversationMessage[] = [
    {
      role: "user",
      content: buildUserPrompt(contact, readOnDate),
    },
  ];

  let usedFetches = 0;
  let continuations = 0;

  while (true) {
    const remainingFetches = MAX_WEB_FETCHES - usedFetches;
    if (remainingFetches <= 0) {
      return {
        status: "invalid_output",
        error: `Research stopped after reaching the ${MAX_WEB_FETCHES} web_fetch limit`,
        fetchesUsed: usedFetches,
      };
    }

    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) {
      throw new Error(`Anthropic research timed out after ${timeoutMs}ms`);
    }

    const res = await fetchFn(ANTHROPIC_API_URL, {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": ANTHROPIC_API_VERSION,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: RESEARCH_MODEL,
        max_tokens: MAX_TOKENS,
        system,
        tools: [
          {
            type: WEB_FETCH_TOOL_TYPE,
            name: "web_fetch",
            max_uses: remainingFetches,
          },
        ],
        messages,
      }),
      signal: AbortSignal.timeout(Math.max(1, remainingMs)),
    });

    if (!res.ok) {
      const detail = (await res.text().catch(() => "")).slice(0, 300);
      throw new AnthropicApiError(
        res.status,
        `Anthropic Messages API returned ${res.status}: ${detail}`,
      );
    }

    const payload = (await res.json()) as MessagesResponse;
    if (!Array.isArray(payload.content)) {
      return {
        status: "invalid_output",
        error: "Anthropic response did not include a content array",
        fetchesUsed: usedFetches,
      };
    }

    const blocks = payload.content as ContentBlock[];
    usedFetches += countWebFetchResults(blocks);

    if (payload.stop_reason === "pause_turn") {
      if (usedFetches >= MAX_WEB_FETCHES || continuations >= MAX_PAUSE_TURNS) {
        return {
          status: "invalid_output",
          error: `Research paused after reaching the ${MAX_WEB_FETCHES} web_fetch limit`,
          fetchesUsed: usedFetches,
        };
      }
      continuations += 1;
      messages.push({ role: "assistant", content: blocks });
      continue;
    }

    if (payload.stop_reason === "refusal") {
      return {
        status: "invalid_output",
        error: "Model refused the research request",
        fetchesUsed: usedFetches,
      };
    }

    if (payload.stop_reason === "max_tokens") {
      return {
        status: "invalid_output",
        error: "Model response truncated at max_tokens",
        fetchesUsed: usedFetches,
      };
    }

    const rawText = extractText(blocks);
    if (!rawText) {
      return {
        status: "invalid_output",
        error: "Model response contained no text output",
        fetchesUsed: usedFetches,
      };
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return {
        status: "invalid_output",
        error: `Model output was not valid JSON: ${message}`,
        fetchesUsed: usedFetches,
      };
    }

    const validated = researchResultSchema.safeParse(parsedJson);
    if (!validated.success) {
      return {
        status: "invalid_output",
        error: `Model output failed schema validation: ${validated.error.message}`,
        fetchesUsed: usedFetches,
      };
    }

    return {
      status: "ok",
      result: validated.data,
      fetchesUsed: usedFetches,
    };
  }
}
