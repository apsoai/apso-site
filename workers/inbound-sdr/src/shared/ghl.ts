import { z } from "zod";
import type { Segment, Tier } from "../research/schema.ts";

export const GHL_API_BASE = "https://services.leadconnectorhq.com";
export const GHL_API_VERSION = "2021-07-28";

// Existing custom field IDs in the Apso GoHighLevel sub-account (see src/lib/contact-delivery.ts).
export const GHL_KNOWN_FIELD_IDS = {
  topic: "9IaiffHVHN3yi0qSQgQk",
  role: "SXH8pN0xVs48PPbUF6qX",
  message: "G7Wn7S8bwH7usAKupXK7",
} as const;

const GHL_REQUEST_TIMEOUT_MS = 30_000;
const CONTACT_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

export function isValidContactId(value: string): boolean {
  return CONTACT_ID_PATTERN.test(value);
}

function assertValidContactId(contactId: string): string {
  if (!isValidContactId(contactId)) {
    throw new Error("Invalid contactId");
  }
  return contactId;
}

const ghlCustomFieldSchema = z.object({
  id: z.string().optional(),
  key: z.string().optional(),
  value: z.unknown().optional(),
  field_value: z.unknown().optional(),
});

const ghlGetContactEnvelopeSchema = z.object({
  contact: z.object({
    id: z.string().min(1),
    locationId: z.string().min(1),
    firstName: z.string().nullable().optional(),
    lastName: z.string().nullable().optional(),
    name: z.string().nullable().optional(),
    email: z.string().nullable().optional(),
    companyName: z.string().nullable().optional(),
    tags: z.array(z.string()).nullable().optional(),
    customFields: z.array(ghlCustomFieldSchema).nullable().optional(),
  }),
});

export interface ContactRecord {
  id: string;
  name: string;
  email: string;
  company: string;
  topic: string;
  role: string;
  message: string;
  tags: string[];
}

export interface LeadFieldValues {
  lead_tier: Tier;
  lead_segment: Segment;
  lead_reason: string;
}

export interface LeadFieldIds {
  lead_tier?: string;
  lead_segment?: string;
  lead_reason?: string;
}

export interface GhlClientOptions {
  apiToken: string;
  locationId: string;
  fetchImpl?: typeof fetch;
  baseUrl?: string;
  fieldIds?: LeadFieldIds;
}

export class GhlApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "GhlApiError";
    this.status = status;
  }
}

function readCustomField(
  customFields: ReadonlyArray<z.infer<typeof ghlCustomFieldSchema>>,
  fieldId: string,
): string {
  const match = customFields.find((field) => field.id === fieldId);
  if (!match) {
    return "";
  }
  const raw = match.value ?? match.field_value;
  return typeof raw === "string" ? raw : "";
}

function buildCustomFieldPayload(
  key: keyof LeadFieldValues,
  fieldValue: string,
  fieldIds?: LeadFieldIds,
): { id: string; field_value: string } | { key: string; field_value: string } {
  const configuredId = fieldIds?.[key]?.trim();
  if (configuredId) {
    return { id: configuredId, field_value: fieldValue };
  }
  return { key, field_value: fieldValue };
}

export function createGhlClient(options: GhlClientOptions) {
  const apiToken = options.apiToken.trim();
  const expectedLocationId =
    typeof options.locationId === "string" ? options.locationId.trim() : "";
  const baseUrl = (options.baseUrl ?? GHL_API_BASE).replace(/\/+$/, "");
  const fetchFn = options.fetchImpl ?? fetch;

  async function request(path: string, method: string, body?: unknown): Promise<Response> {
    if (!apiToken) {
      throw new Error("GHL_API_TOKEN is missing");
    }
    if (!expectedLocationId) {
      throw new Error("GHL_LOCATION_ID is missing");
    }

    const res = await fetchFn(`${baseUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${apiToken}`,
        Version: GHL_API_VERSION,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(GHL_REQUEST_TIMEOUT_MS),
    });

    if (!res.ok) {
      const detail = (await res.text().catch(() => "")).slice(0, 300);
      throw new GhlApiError(res.status, `GHL ${method} ${path} returned ${res.status}: ${detail}`);
    }

    return res;
  }

  return {
    async getContact(contactId: string): Promise<ContactRecord> {
      const validId = assertValidContactId(contactId);
      const encodedId = encodeURIComponent(validId);
      const res = await request(`/contacts/${encodedId}`, "GET");
      const rawJson: unknown = await res.json();
      const parsed = ghlGetContactEnvelopeSchema.safeParse(rawJson);
      if (!parsed.success) {
        throw new Error(
          `GHL GET /contacts/${validId} returned an invalid contact envelope: ${parsed.error.message}`,
        );
      }

      const c = parsed.data.contact;
      if (c.locationId !== expectedLocationId) {
        throw new Error(
          `GHL GET /contacts/${validId} returned a contact with an unexpected locationId`,
        );
      }
      const customFields = c.customFields ?? [];
      const fallbackName = [c.firstName, c.lastName]
        .filter((part): part is string => typeof part === "string" && part.trim().length > 0)
        .join(" ");

      return {
        id: c.id,
        name: c.name?.trim() || fallbackName,
        email: c.email ?? "",
        company: c.companyName ?? "",
        topic: readCustomField(customFields, GHL_KNOWN_FIELD_IDS.topic),
        role: readCustomField(customFields, GHL_KNOWN_FIELD_IDS.role),
        message: readCustomField(customFields, GHL_KNOWN_FIELD_IDS.message),
        tags: c.tags ?? [],
      };
    },

    async updateCustomFields(contactId: string, fields: LeadFieldValues): Promise<void> {
      const encodedId = encodeURIComponent(assertValidContactId(contactId));
      await request(`/contacts/${encodedId}`, "PUT", {
        customFields: [
          buildCustomFieldPayload("lead_tier", fields.lead_tier, options.fieldIds),
          buildCustomFieldPayload("lead_segment", fields.lead_segment, options.fieldIds),
          buildCustomFieldPayload("lead_reason", fields.lead_reason, options.fieldIds),
        ],
      });
    },

    async addNote(contactId: string, body: string): Promise<void> {
      const encodedId = encodeURIComponent(assertValidContactId(contactId));
      await request(`/contacts/${encodedId}/notes`, "POST", { body });
    },
  };
}

export type GhlClient = ReturnType<typeof createGhlClient>;
