import type { Metadata } from "next";
import { ChevronDown } from "lucide-react";
import { Container } from "@/components/ui/container";
import { ReadHeader } from "@/components/content/read-header";
import { OnThisPage } from "@/components/content/on-this-page";
import { ClosingBand } from "@/components/content/closing-band";
import { DOCS_URL } from "@/lib/constants";
import { JsonLd } from "@/components/seo/json-ld";
import { faqPageSchema } from "@/lib/schema";

export const metadata: Metadata = {
  alternates: { canonical: "/faq" },
  title: "Frequently Asked Questions",
  description: "Answers about Apso generation, agent workflows, backend ownership, deployment, languages, authentication, and pricing.",
};

const generalQuestions = [
  {
    question: "What is Apso?",
    answer: "Apso is the backend foundation for AI-built software. Your agent helps define the product and data model. Apso turns that intent into consistent APIs, migrations, infrastructure, and normal TypeScript, Python, or Go code in your repository.",
  },
  {
    question: "How is Apso different from Firebase or Supabase?",
    answer: "Firebase and Supabase provide hosted backend capabilities through their platform model. Apso generates the application service itself as code your team can inspect, modify, test, and operate. The important distinction is where the backend logic lives and what your team can take with it.",
  },
  {
    question: "How is Apso different from asking an agent to write the backend?",
    answer: "An agent is excellent at turning product intent into a proposed system. Apso gives that agent a repeatable generation boundary, so APIs created at different times follow the same service structure and security patterns. The agent shapes what you need, and Apso keeps the resulting foundation consistent.",
  },
  {
    question: "Which programming languages are supported?",
    answer: "Apso generates TypeScript with NestJS, Python with FastAPI, and Go with Gin. The output follows each framework's normal project structure and tooling.",
  },
  {
    question: "Do we own the code?",
    answer: "Yes. The generated backend lives in your repository. Your team can extend it, run it without Apso, and move it to another infrastructure provider. There is no proprietary Apso runtime required by the generated service.",
  },
];

const technicalQuestions = [
  {
    question: "How does an agent work with Apso?",
    answer: "Apso turns Claude, Codex, or another compatible coding agent into a database and backend architecture specialist. Most AI-built apps get their attention on the interface, and the backend design is overlooked: the data model, access boundaries, auth, and migrations. Apso gives the agent that expertise and the guardrails to apply it. Rules teach sound backend architecture. Task skills teach workflows such as schema design, auth, migrations, and feature development. MCP tools ground that expertise in the current project and let the agent inspect, validate, generate, and test without making you translate the work into CLI commands.",
  },
  {
    question: "Can my users connect their own AI client to my API with MCP?",
    answer: "Yes, you can offer MCP to your users when your schema includes an auth block. This is separate from the coding-agent MCP server described above. Opt in per entity in .apsorc to expose selected routes at /mcp with no new UI to build. Without an auth block, only /mcp/internal is available for your own team. Each user signs in with the same identity provider and permissions your API already uses. Every tool call runs through the API's own guards, so access rules and tenant checks are enforced in the API layer, not in the database. On Apso staging, generated TypeScript services completed OAuth and tool calls with the MCP TypeScript SDK across Better Auth, Clerk, Auth0, Amazon Cognito, and hosted Supabase Auth. Hosted Supabase Auth requires an active ES256 key, and HS256 is not supported. Self-hosted Supabase Auth also passed locally, and live Auth0 admin role grants are not yet verified on staging. Claude Code passed locally with self-hosted Better Auth, and Claude Code compatibility on staging is not verified yet.",
  },
  {
    question: "Which database does Apso use?",
    answer: "Generated services use PostgreSQL. TypeScript services use TypeORM, Python services use SQLAlchemy, and Go services use GORM. Deployment configuration depends on the infrastructure model you choose.",
  },
  {
    question: "How does authentication work?",
    answer: 'Authentication is opt-in. Add an auth block to your schema, for example "auth": { "provider": "better-auth" }, and Apso generates session auth with BetterAuth, or with sessions stored in your own database. Without an auth block the service has no generated auth, and you can put your own in front of it.',
  },
  {
    question: "Can we customize generated code?",
    answer: "Yes. The service is normal framework code. Generated areas and extension points are separated so your team can add business logic while continuing to evolve the underlying schema and generated resources.",
  },
  {
    question: "How does multi-tenancy work?",
    answer: "Tenant boundaries are represented in the schema and enforced in the generated application layer. Resources can be scoped to a workspace or tenant so list, read, create, update, and delete behavior applies the same boundary.",
  },
];

const pricingQuestions = [
  {
    question: "How much does Apso cost?",
    answer: "Pricing has two parts. The workspace plan is Free at $0, Pro at $25 per month flat, Team at $99 per month flat, or Business, which is priced with sales. Each deployed service has its own tier: one Free service per owner, then Starter at $10, Small at $15, Medium at $60, or Large at $110 per month. Paid tiers need Pro or higher, and Pro and Team include a $10 monthly compute credit, so Pro with one Starter service is $25 in total.",
  },
  {
    question: "Does Apso charge per seat?",
    answer: "No. Every workspace plan, including Free, includes unlimited members. Services are billed separately by tier.",
  },
  {
    question: "Is there vendor lock-in?",
    answer: "The generated service has no required Apso runtime. The code remains in your repository and can continue running if you stop using Apso. Managed infrastructure and automation are separate from your ownership of the backend code.",
  },
  {
    question: "Can we deploy into our own cloud?",
    answer: "Two ways. You can export the generated code and run it anywhere, free. Or, on Business, Apso runs the DevOps for your workspace inside your own cloud account. You pay your cloud provider directly.",
  },
];

const groups = [
  { id: "product", label: "Product and ownership", items: generalQuestions },
  { id: "technical", label: "Agents, generation, and services", items: technicalQuestions },
  { id: "pricing", label: "Pricing and deployment", items: pricingQuestions },
];

const topics = groups.map(({ id, label, items }) => ({ id, label, count: items.length }));

export default function FaqPage() {
  return (
    <>
      <JsonLd data={faqPageSchema(groups.flatMap((g) => g.items))} />
      <ReadHeader title="Clear answers about the backend foundation">
        Understand what Apso generates, how it works with your coding agent, where the service runs, and what your team owns.
      </ReadHeader>

      <section className="bg-bg-0 pb-14 pt-2 lg:pb-24 lg:pt-12">
        <Container>
          <nav aria-label="FAQ topics" className="flex flex-wrap gap-2 pb-2 pt-4 lg:hidden">
            {topics.map(({ id, label }) => (
              <a key={id} href={`#${id}`} className="rounded-full bg-bg-2 px-3.5 py-3 text-[13px] font-medium text-fg-3 hover:bg-brand-soft hover:text-brand">
                {label}
              </a>
            ))}
          </nav>
          <div className="grid gap-12 lg:grid-cols-[240px_minmax(0,760px)] lg:gap-20">
            <aside className="hidden lg:block">
              <OnThisPage label="FAQ topics" items={topics} />
            </aside>
            <div className="space-y-12 pt-4 lg:pt-0">
              {groups.map(({ id, label, items }) => (
                <section key={id} id={id} className="scroll-mt-28">
                  <h2 className="font-display text-[22px] font-bold text-fg-1 md:text-[26px]">{label}</h2>
                  <div className="mt-2.5">
                    {items.map(({ question, answer }, i) => (
                      <details key={question} open={id === "product" && i === 0} className="group border-b border-line-1 py-5">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-5 text-[16px] font-medium text-fg-1 md:text-[17px] [&::-webkit-details-marker]:hidden">
                          {question}
                          <ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-fg-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                        </summary>
                        <p className="mt-3 max-w-[720px] pr-10 text-[16px] leading-[1.7] text-fg-3">{answer}</p>
                      </details>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </div>
        </Container>
      </section>

      <ClosingBand
        title="Bring us the backend decision you are working through"
        description="Share your product, deployment boundary, or current stack and we will help you evaluate whether Apso fits."
        primary={{ label: "Contact the team", href: "/contact" }}
        secondary={{ label: "Read the docs", href: DOCS_URL }}
        secondaryStyle="outline"
      />
    </>
  );
}
