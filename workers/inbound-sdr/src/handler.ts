import type { Env } from "./shared/env.ts";
import { isValidContactId } from "./shared/ghl.ts";
import { isSendEnabled } from "./shared/kill-switch.ts";
import { verifyWebhookSecret } from "./shared/webhook-auth.ts";

const RESEARCH_PATH = "/research";

function jsonResponse(
  payload: unknown,
  status: number,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...extraHeaders,
    },
  });
}

function readContactId(body: unknown): string | null {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return null;
  }
  const record = body as Record<string, unknown>;
  const raw =
    record.contactId !== undefined ? record.contactId : record.contact_id;
  if (typeof raw !== "string") {
    return null;
  }
  const trimmed = raw.trim();
  return isValidContactId(trimmed) ? trimmed : null;
}

/**
 * Portable HTTP request handler for the inbound-sdr-research Worker.
 */
export async function handleFetch(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname !== RESEARCH_PATH) {
    return jsonResponse({ error: "Not found" }, 404);
  }

  const authorized = await verifyWebhookSecret(request, env);
  if (!authorized) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405, { Allow: "POST" });
  }

  if (!isSendEnabled(env)) {
    return jsonResponse({ status: "skip", reason: "sdr_send_disabled" }, 200);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON body" }, 400);
  }

  const contactId = readContactId(body);
  if (!contactId) {
    return jsonResponse(
      { error: "Request body must include a valid contactId" },
      400,
    );
  }

  const instance = await env.RESEARCH_WORKFLOW.create({
    params: { contactId },
  });

  return jsonResponse(
    {
      status: "queued",
      workflowId: instance.id,
      contactId,
    },
    202,
  );
}
