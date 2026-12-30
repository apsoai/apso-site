export interface ResearchParams {
  contactId: string;
}

export interface WorkflowInstanceLike {
  id: string;
}

export interface WorkflowBindingLike<P = ResearchParams> {
  create(options?: { id?: string; params?: P }): Promise<WorkflowInstanceLike>;
}

export interface Env {
  ANTHROPIC_API_KEY: string;
  GHL_API_TOKEN: string;
  GHL_LOCATION_ID: string;
  SDR_WEBHOOK_SECRET?: string;
  SDR_SEND_ENABLED?: string;
  RESEARCH_WORKFLOW: WorkflowBindingLike<ResearchParams>;
  GHL_FIELD_LEAD_TIER?: string;
  GHL_FIELD_LEAD_SEGMENT?: string;
  GHL_FIELD_LEAD_REASON?: string;
}
