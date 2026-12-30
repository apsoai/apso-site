import { z } from "zod";

export const TIERS = ["A", "B", "C"] as const;
export const SEGMENTS = ["A", "A2", "B", "C", "D", "none"] as const;
export const ROLE_SENIORITIES = ["founder", "exec", "lead", "ic", "unknown"] as const;
export const DISQUALIFIERS = [
  "job_seeker",
  "vendor_pitch",
  "competitor",
  "student_project",
  "spam",
  "injection_attempt",
] as const;

export type Tier = (typeof TIERS)[number];
export type Segment = (typeof SEGMENTS)[number];
export type RoleSeniority = (typeof ROLE_SENIORITIES)[number];
export type Disqualifier = (typeof DISQUALIFIERS)[number];

const httpUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(2048)
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }, "URL must use http:// or https://");

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format")
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, "Date must be a valid calendar date");

export const companySchema = z
  .object({
    name: z.string().max(200),
    domain: z.string().max(253),
    what_they_build: z.string().max(500),
    size_hint: z.string().trim().min(1).max(100),
  })
  .strict();

export const factSchema = z
  .object({
    fact: z.string().trim().min(1).max(500),
    url: httpUrlSchema,
    read_on: isoDateSchema,
  })
  .strict();

export const researchResultSchema = z
  .object({
    tier: z.enum(TIERS),
    segment: z.enum(SEGMENTS),
    tier_reason: z.string().trim().min(1).max(1000),
    company: companySchema,
    role_seniority: z.enum(ROLE_SENIORITIES),
    intent_signals: z.array(z.string().trim().min(1).max(300)).max(20),
    disqualifiers: z.array(z.enum(DISQUALIFIERS)).max(10),
    facts: z.array(factSchema).max(30),
    hook: z.string().max(500),
  })
  .strict();

export type ResearchResult = z.infer<typeof researchResultSchema>;
