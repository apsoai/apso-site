import {
  WorkflowEntrypoint,
  type WorkflowEvent,
  type WorkflowStep,
} from "cloudflare:workers";
import leadResearchSkill from "../../skills/lead-research/SKILL.md";
import type { Env, ResearchParams } from "../shared/env.ts";
import { runResearch, type ResearchOutcome } from "./runner.ts";

export class ResearchWorkflow extends WorkflowEntrypoint<Env, ResearchParams> {
  async run(
    event: WorkflowEvent<ResearchParams>,
    step: WorkflowStep,
  ): Promise<ResearchOutcome> {
    return runResearch(event.payload.contactId, {
      env: this.env,
      step,
      skillText: leadResearchSkill,
    });
  }
}
