// Asserts MCP launch copy scenarios [39.1]-[39.11]. Run: node --test scripts/test-mcp-copy.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(resolve(root, rel), "utf8");

function extractBracketBlock(source, marker) {
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, `Could not find marker: ${marker}`);
  const open = source.indexOf("[", start + marker.length - 1);
  assert.notEqual(open, -1, `Could not find opening '[' after: ${marker}`);
  let depth = 0;
  let quote = null;
  for (let i = open; i < source.length; i += 1) {
    const ch = source[i];
    if (quote) {
      if (ch === "\\") {
        i += 1;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch;
    } else if (ch === "[") {
      depth += 1;
    } else if (ch === "]") {
      depth -= 1;
      if (depth === 0) return source.slice(open, i + 1);
    }
  }
  assert.fail(`Unclosed '[' after marker: ${marker}`);
}

function unescapeStringLiteral(literal) {
  const quote = literal[0];
  const inner = literal.slice(1, -1);
  return inner.replace(/\\(['"`\\nrt])/g, (_, ch) => {
    if (ch === "n") return "\n";
    if (ch === "r") return "\r";
    if (ch === "t") return "\t";
    return ch === quote ? quote : ch;
  });
}

function readStringLiterals(text) {
  const out = [];
  const re = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g;
  for (const match of text.matchAll(re)) {
    out.push(unescapeStringLiteral(match[0]));
  }
  return out;
}

function extractSpecsRows(source) {
  const block = extractBracketBlock(source, "const SPECS = [");
  const rows = [];
  const re = /\[\s*("(?:\\.|[^"\\])*")\s*,\s*("(?:\\.|[^"\\])*")\s*\]/g;
  for (const match of block.matchAll(re)) {
    rows.push({
      title: unescapeStringLiteral(match[1]),
      body: unescapeStringLiteral(match[2]),
    });
  }
  return rows;
}

function extractTitledEntries(source, marker, keyName, valueName) {
  const block = extractBracketBlock(source, marker);
  const re = new RegExp(
    `${keyName}:\\s*("(?:\\\\.|[^"\\\\])*"|'(?:\\\\.|[^'\\\\])*')\\s*,\\s*${valueName}:\\s*("(?:\\\\.|[^"\\\\])*"|'(?:\\\\.|[^'\\\\])*')`,
    "g",
  );
  const items = [];
  for (const match of block.matchAll(re)) {
    items.push({
      [keyName]: unescapeStringLiteral(match[1]),
      [valueName]: unescapeStringLiteral(match[2]),
    });
  }
  return items;
}

function extractPlanFeatures(source, planName) {
  const plansBlock = extractBracketBlock(source, "export const workspacePlans: Plan[] = [");
  const re = new RegExp(
    `name:\\s*"${planName}"[\\s\\S]*?features:\\s*(\\[[\\s\\S]*?\\])`,
  );
  const match = plansBlock.match(re);
  assert.ok(match, `Could not find features for plan ${planName}`);
  return readStringLiterals(match[1]);
}

function extractPlanDescription(source, planName) {
  const plansBlock = extractBracketBlock(source, "export const workspacePlans: Plan[] = [");
  const re = new RegExp(
    `name:\\s*"${planName}"[\\s\\S]*?description:\\s*("(?:\\\\.|[^"\\\\])*")`,
  );
  const match = plansBlock.match(re);
  assert.ok(match, `Could not find description for plan ${planName}`);
  return unescapeStringLiteral(match[1]);
}

function extractBusinessFeatures(source) {
  const start = source.indexOf("export const businessPlan: Plan = {");
  assert.notEqual(start, -1, "Could not find businessPlan");
  const featuresBlock = extractBracketBlock(source.slice(start), "features: [");
  return readStringLiterals(featuresBlock);
}

function extractLlmsMcpLine(source) {
  const lines = source.split("\n");
  const line = lines.find((l) => l.startsWith("Every service is a whole backend on every tier:"));
  assert.ok(line, "Could not find service summary line in src/app/llms.txt/route.ts");
  return line;
}

const featureGridSrc = read("src/components/sections/feature-grid.tsx");
const pricingSrc = read("src/components/marketing/pricing-plans.tsx");
const faqSrc = read("src/app/(marketing)/faq/page.tsx");
const llmsSrc = read("src/app/llms.txt/route.ts");

const faqQuestion = "Can my users connect their own AI client to my API with MCP?";
const expectedAuthItem =
  "Bring your own auth: Better Auth, Auth0, Clerk, Amazon Cognito, or Supabase Auth (ES256)";

function getMcpBlocks() {
  const specRows = extractSpecsRows(featureGridSrc);
  const mcpSpec = specRows.find((r) => r.title === "MCP server");
  assert.ok(mcpSpec, "Expected MCP server row in SPECS");

  const pillars = extractTitledEntries(pricingSrc, "export const servicePillars = [", "title", "text");
  const mcpPillar = pillars.find((p) => p.title === "MCP server");
  assert.ok(mcpPillar, "Expected MCP server entry in servicePillars");

  const includes = readStringLiterals(extractBracketBlock(pricingSrc, "export const serviceIncludes = ["));
  const authItem = includes[1];
  assert.ok(authItem, "Expected serviceIncludes[1]");

  const techQuestions = extractTitledEntries(faqSrc, "const technicalQuestions = [", "question", "answer");
  const mcpFaq = techQuestions.find((q) => q.question === faqQuestion);
  assert.ok(mcpFaq, "Expected MCP FAQ entry in technicalQuestions");

  const llmsMcpLine = extractLlmsMcpLine(llmsSrc);

  return {
    specRows,
    mcpSpec,
    mcpPillar,
    authItem,
    techQuestions,
    mcpFaq,
    llmsMcpLine,
  };
}

test("[39.1] Feature list presents the MCP server for end users", () => {
  const rows = extractSpecsRows(featureGridSrc);
  const mcpIndex = rows.findIndex((r) => r.title === "MCP server");
  const restIndex = rows.findIndex((r) => r.title === "REST API and TypeScript SDK");
  assert.ok(mcpIndex !== -1, "SPECS must contain a row titled 'MCP server'");
  assert.equal(mcpIndex, restIndex + 1, "MCP server row must follow REST API and TypeScript SDK");
  assert.equal(rows.at(-1)?.title, "No lock-in. You own the code.");

  const { body } = rows[mcpIndex];
  assert.match(body, /when auth is configured/i);
  assert.match(body, /same identity provider and permissions/i);
  assert.match(body, /no new UI to build/i);
  assert.match(body, /access rules are enforced in the API/i);
});

test("[39.2] Pricing page places MCP accurately across plans and tiers", () => {
  const pillars = extractTitledEntries(pricingSrc, "export const servicePillars = [", "title", "text");
  const mcpPillar = pillars.find((p) => p.title === "MCP server");
  assert.ok(mcpPillar, "servicePillars must contain an entry titled 'MCP server'");
  assert.match(mcpPillar.text, /with auth configured/i);
  assert.match(mcpPillar.text, /call the same API/i);
  assert.match(mcpPillar.text, /own login and permissions/i);
  assert.match(mcpPillar.text, /no new UI to build/i);
  assert.match(mcpPillar.text, /access rules are enforced in the API/i);
  assert.match(mcpPillar.text, /turn it on in the schema/i);

  assert.ok(extractPlanFeatures(pricingSrc, "Free").includes("Database, REST API, and MCP server in every service"));
  assert.ok(extractPlanFeatures(pricingSrc, "Pro").includes("Everything in Free"));
  assert.ok(extractPlanFeatures(pricingSrc, "Team").includes("Everything in Pro"));
  assert.ok(extractBusinessFeatures(pricingSrc).includes("Everything in Team"));
});

test("[39.3] Pricing page names all five verified identity providers with the Supabase ES256 requirement", () => {
  const includes = readStringLiterals(extractBracketBlock(pricingSrc, "export const serviceIncludes = ["));
  assert.equal(includes[1], expectedAuthItem);
  for (const unverified of ["Firebase", "Okta", "WorkOS"]) {
    assert.ok(!includes[1].includes(unverified), `serviceIncludes[1] must not name ${unverified}`);
  }
});

test("[39.4] FAQ explains the service MCP endpoint with verified facts", () => {
  const techQuestions = extractTitledEntries(faqSrc, "const technicalQuestions = [", "question", "answer");
  const entry = techQuestions.find((q) => q.question === faqQuestion);
  assert.ok(entry, `technicalQuestions must contain question: ${faqQuestion}`);

  const { answer } = entry;
  assert.match(answer, /\/mcp\b/);
  assert.match(answer, /auth block/i);
  assert.match(answer, /without an auth block, only \/mcp\/internal is available for your own team/i);
  assert.match(answer, /separate from the coding-agent MCP server/i);
  assert.match(answer, /opt in per entity in \.apsorc/i);
  assert.match(answer, /no new UI to build/i);
  assert.match(answer, /same identity provider and permissions/i);
  assert.match(answer, /enforced in the API layer, not in the database/i);
  assert.match(answer, /generated TypeScript services completed OAuth and tool calls/i);
  assert.match(answer, /on Apso staging/i);
  assert.match(answer, /MCP TypeScript SDK/);
  for (const provider of ["Better Auth", "Clerk", "Auth0", "Amazon Cognito", "hosted Supabase Auth"]) {
    assert.ok(answer.includes(provider), `FAQ answer must mention ${provider}`);
  }
  assert.match(answer, /hosted Supabase Auth requires an active ES256 key, and HS256 is not supported/i);
});

test("[39.5] llms.txt matches the updated MCP framing", () => {
  const line = extractLlmsMcpLine(llmsSrc);
  assert.match(
    line,
    new RegExp("users' MCP clients call the same API with their own login and permissions once auth is configured", "i"),
  );
  assert.match(line, /with no new UI to build/i);
  assert.match(line, /access rules are enforced in the API/i);
});

test("[39.6] MCP copy omits unverified clients", () => {
  const { mcpSpec, mcpPillar, mcpFaq, llmsMcpLine } = getMcpBlocks();
  const blocks = [
    ["feature-grid MCP row", `${mcpSpec.title} ${mcpSpec.body}`],
    ["pricing-plans MCP pillar", `${mcpPillar.title} ${mcpPillar.text}`],
    ["faq MCP entry", `${mcpFaq.question} ${mcpFaq.answer}`],
    ["llms.txt MCP line", llmsMcpLine],
  ];
  const forbidden = ["ChatGPT", "OpenAI", "Claude Desktop", "Cursor", "Windsurf"];
  for (const [label, text] of blocks) {
    for (const term of forbidden) {
      assert.ok(!text.toLowerCase().includes(term.toLowerCase()), `${label} must not contain "${term}"`);
    }
  }
});

test("[39.7] MCP copy makes no row-level security or request cap claim", () => {
  const { mcpSpec, mcpPillar, mcpFaq, llmsMcpLine } = getMcpBlocks();
  const blocks = [
    ["feature-grid MCP row", `${mcpSpec.title} ${mcpSpec.body}`],
    ["pricing-plans MCP pillar", `${mcpPillar.title} ${mcpPillar.text}`],
    ["faq MCP entry", `${mcpFaq.question} ${mcpFaq.answer}`],
    ["llms.txt MCP line", llmsMcpLine],
  ];
  const forbiddenPatterns = [
    /row-level security/i,
    /\brls\b/i,
    /unlimited\s+requests/i,
    /request\s+(?:cap|limit|quota)s?/i,
    /requests?\s+(?:per|a)\s+(?:second|minute|hour|day|month|year)/i,
    /\b\d+[\d,kKmM]*\s+(?:mcp\s+)?requests?\b/i,
  ];
  for (const [label, text] of blocks) {
    for (const pattern of forbiddenPatterns) {
      assert.doesNotMatch(text, pattern, `${label} matched forbidden pattern ${pattern}`);
    }
  }
});

test("[39.8] New and updated copy contains no em dashes or double hyphens", () => {
  const { mcpSpec, mcpPillar, authItem, mcpFaq, llmsMcpLine } = getMcpBlocks();
  const strings = [
    ["feature-grid MCP title", mcpSpec.title],
    ["feature-grid MCP body", mcpSpec.body],
    ["pricing-plans MCP title", mcpPillar.title],
    ["pricing-plans MCP text", mcpPillar.text],
    ["pricing-plans serviceIncludes[1]", authItem],
    ["faq MCP question", mcpFaq.question],
    ["faq MCP answer", mcpFaq.answer],
    ["llms.txt MCP line", llmsMcpLine],
  ];
  for (const [label, text] of strings) {
    assert.ok(!text.includes("\u2014"), `${label} must not contain an em dash`);
    assert.ok(!text.includes("--"), `${label} must not contain '--'`);
  }
});

test("[39.9] FAQ topic count and JSON-LD stay aligned with visible FAQ entries", () => {
  const techQuestions = extractTitledEntries(faqSrc, "const technicalQuestions = [", "question", "answer");
  assert.equal(techQuestions.length, 6, "technicalQuestions must contain 6 items");
  assert.match(faqSrc, /const topics = groups\.map\(\(\{ id, label, items \}\) => \(\{ id, label, count: items\.length \}\)\);/);
  assert.match(faqSrc, /<JsonLd data=\{faqPageSchema\(groups\.flatMap\(\(g\) => g\.items\)\)\} \/>/);
});

test("[39.10] Claude Code is mentioned only with its verified scope", () => {
  const { mcpSpec, mcpPillar, authItem, mcpFaq, llmsMcpLine } = getMcpBlocks();
  if (/claude/i.test(mcpFaq.answer)) {
    assert.match(mcpFaq.answer, /Claude Code passed locally with self-hosted Better Auth/i);
    assert.match(mcpFaq.answer, /Claude Code compatibility on staging is not verified yet/i);
  }
  assert.doesNotMatch(`${mcpSpec.title} ${mcpSpec.body}`, /claude/i);
  assert.doesNotMatch(`${mcpPillar.title} ${mcpPillar.text} ${authItem}`, /claude/i);
  assert.doesNotMatch(llmsMcpLine, /claude/i);
});

test("[39.11] Out-of-scope pricing copy remains unchanged", () => {
  assert.equal(
    extractPlanDescription(pricingSrc, "Free"),
    "Bring the whole team. Only a service's Owner or Admin can deploy it; its creator starts as Owner. Roles are not managed on Free.",
  );
  assert.ok(extractPlanFeatures(pricingSrc, "Free").includes("Only a service's Owner or Admin can deploy it; its creator starts as Owner"));

  const tiersBlock = extractBracketBlock(pricingSrc, "export const serviceTiers: ServiceTier[] = [");
  for (const spec of ["20 requests a second", "50 requests a second", "150 requests a second", "400 requests a second"]) {
    assert.ok(tiersBlock.includes(`"${spec}"`), `serviceTiers must keep "${spec}"`);
  }
});
