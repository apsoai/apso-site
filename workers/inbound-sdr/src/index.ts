import { handleFetch } from "./handler.ts";
import type { Env } from "./shared/env.ts";

export { ResearchWorkflow } from "./research/workflow.ts";

const worker = {
  fetch(request: Request, env: Env): Promise<Response> {
    return handleFetch(request, env);
  },
};

export default worker;
