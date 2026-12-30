import { getAllContent } from "@/lib/content";
import { APP_URL, DOCS_URL, GITHUB_URL, SITE_DESCRIPTION, SITE_URL, STUDIO_DOWNLOAD_URL } from "@/lib/constants";
import { businessPlan, serviceTiers, workspacePlans } from "@/components/marketing/pricing-plans";

// Built from the same data the pages render, so pricing and the page list cannot drift.
export const dynamic = "force-static";

type Entry = { title: string; description: string };

const links = (category: string) =>
  getAllContent<Entry>(category)
    .map(({ slug, frontmatter: f }) => `- [${f.title}](${SITE_URL}/${category}/${slug}): ${f.description}`)
    .join("\n");

export function GET() {
  const plans = [...workspacePlans, businessPlan]
    .map((p) => `- ${p.name}: ${[p.price, p.period].filter(Boolean).join(" ")}. ${p.description}`)
    .join("\n");
  const tiers = serviceTiers
    .map((t) => `- ${t.name}: ${t.price} ${t.period}. ${t.description}`)
    .join("\n");

  const body = `# Apso

> ${SITE_DESCRIPTION}

Apso generates TypeScript with NestJS, Python with FastAPI, and Go with Gin from one schema file (.apsorc). The generated backend lives in your repository and needs no Apso runtime. Generated services use PostgreSQL.

## Pages

- [Pricing](${SITE_URL}/pricing): Workspace plans and per-service tiers
- [Apso Studio](${SITE_URL}/studio): Desktop database client for macOS with SQL editor, data grid, schema diff, and MCP server
- [FAQ](${SITE_URL}/faq): Generation, agent workflows, ownership, deployment, auth, pricing
- [Use cases](${SITE_URL}/use-cases)
- [Comparisons](${SITE_URL}/compare)
- [Contact](${SITE_URL}/contact): Talk to sales or book a demo

## Comparisons

${links("compare")}

## Use cases

${links("use-cases")}

## Blog

${links("blog")}

## Pricing

Workspace plans (one per workspace, unlimited members on every plan):
${plans}

Every service is a whole backend on every tier: its own PostgreSQL database, a generated REST API in front of it, and an MCP server so your users' MCP clients call the same API with their own login and permissions once auth is configured, with no new UI to build. Access rules are enforced in the API. The code lives in your GitHub repository.

Service tiers (bought per deployed service; paid tiers need a Pro, Team or Business workspace):
${tiers}

Pro and Team include a $10 monthly compute credit for one production service, so Pro with one Starter service is $25 per month in total. A staging copy of a paid service is an add-on at the same tier prices.

Self-hosting: export the generated code and run it anywhere, free.

## Links

- App: ${APP_URL}
- Docs: ${DOCS_URL}
- GitHub: ${GITHUB_URL}
- CLI: npm install -g @apso/cli
- Apso Studio (macOS): ${STUDIO_DOWNLOAD_URL}
`;

  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
