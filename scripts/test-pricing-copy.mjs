// Verify /pricing and /llms.txt against features/44.feature.
// Run node --test scripts/test-pricing-copy.mjs. Supply a base URL for HTTP checks.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fileURLToPath } from "node:url";

const baseUrl = process.argv[2];
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Load the actual TypeScript modules, with the same source aliases as Next.js.
const require = createRequire(import.meta.url);
const modules = new Map();
function loadSource(relativePath) {
  const filename = ["", ".ts", ".tsx"].map((ext) => path.join(repoRoot, relativePath + ext))
    .find((candidate) => fs.existsSync(candidate));
  assert.ok(filename, `Missing source module ${relativePath}`);
  if (modules.has(filename)) return modules.get(filename);
  const exports = {};
  modules.set(filename, exports);
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const sourceRequire = (name) => {
    if (name.startsWith("@/")) return loadSource(`src/${name.slice(2)}`);
    if (name.startsWith(".")) {
      return loadSource(path.relative(repoRoot, path.resolve(path.dirname(filename), name)));
    }
    return require(name);
  };
  new Function("exports", "require", code)(exports, sourceRequire);
  return exports;
}
const { PricingPlans, workspacePlans } = loadSource("src/components/marketing/pricing-plans");
const { GET } = loadSource("src/app/llms.txt/route");
const rendered = renderToStaticMarkup(React.createElement(PricingPlans));

const EXPECTED_RULE =
  "Only a service's Owner or Admin can deploy it; its creator starts as Owner";
const EXPECTED_DESCRIPTION =
  `Bring the whole team. ${EXPECTED_RULE}. Roles are not managed on Free.`;
const EXPECTED_LLMS_LINE =
  `- Free: $0 per workspace. ${EXPECTED_DESCRIPTION}`;
const OBSOLETE_PHRASE = "can build and deploy";
const EXPECTED_OTHER_FEATURES = [
  "Unlimited members",
  "One free hosted service",
  "Database, REST API, and MCP server in every service",
  "AI schema builder, 50K tokens a month",
  "3 days of logs",
  "Export the code and run it anywhere",
  "Not for commercial use",
];
const FAQ_HEADING = "The operating details, plainly stated";

const NAMED_ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (match, entity) => {
    if (entity.startsWith("#x") || entity.startsWith("#X")) {
      return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
    }
    if (entity.startsWith("#")) {
      return String.fromCodePoint(Number.parseInt(entity.slice(1), 10));
    }
    return Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, entity)
      ? NAMED_ENTITIES[entity]
      : match;
  });
}

function normalizeWhitespace(text) {
  return text.replace(/\s+/g, " ").trim();
}

function stripNonVisible(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi, "")
    .replace(/<template\b[^>]*>[\s\S]*?<\/template\s*>/gi, "");
}

function extractText(fragment) {
  const withoutSvg = stripNonVisible(fragment).replace(
    /<svg\b[^>]*>[\s\S]*?<\/svg\s*>/gi,
    "",
  );
  return normalizeWhitespace(decodeEntities(withoutSvg.replace(/<[^>]+>/g, " ")));
}

async function fetchRoute(routePath) {
  if (!baseUrl) {
    if (routePath === "/pricing") return rendered;
    const response = GET();
    assert.equal(response.status, 200);
    return response.text();
  }
  const url = new URL(routePath, baseUrl);
  const response = await fetch(url);
  assert.equal(response.status, 200, `Expected HTTP 200 for ${url.href}, got ${response.status}`);
  return response.text();
}

function extractBlocks(html, tagName) {
  const pattern = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}\\s*>`, "gi");
  return [...html.matchAll(pattern)].map((match) => match[1]);
}

function getFreeWorkspaceCard(rawHtml) {
  const visibleHtml = stripNonVisible(rawHtml);
  const articles = extractBlocks(visibleHtml, "article");
  const matches = articles.filter((articleHtml) => {
    const headings = extractBlocks(articleHtml, "h3").map(extractText);
    return headings.length === 1 && headings[0] === "Free";
  });
  assert.equal(
    matches.length,
    1,
    `Expected exactly 1 <article> workspace card with <h3>Free</h3>, found ${matches.length}`,
  );
  return matches[0];
}

function extractCardFeatures(cardHtml) {
  const lists = extractBlocks(cardHtml, "ul");
  assert.equal(lists.length, 1, `Expected 1 feature <ul> in Free card, found ${lists.length}`);
  return extractBlocks(lists[0], "li").map(extractText);
}

function extractFaqPairs(rawHtml) {
  const visibleHtml = stripNonVisible(rawHtml);
  const sections = extractBlocks(visibleHtml, "section");
  const matches = sections.filter((sectionHtml) => {
    const headings = extractBlocks(sectionHtml, "h2").map(extractText);
    return headings.includes(FAQ_HEADING);
  });
  assert.equal(
    matches.length,
    1,
    `Expected exactly 1 FAQ <section> containing "${FAQ_HEADING}", found ${matches.length}`,
  );

  const lists = extractBlocks(matches[0], "dl");
  assert.equal(lists.length, 1, `Expected 1 <dl> in FAQ section, found ${lists.length}`);

  const termPattern = /<(dt|dd)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi;
  const entries = [...lists[0].matchAll(termPattern)].map((match) => ({
    tag: match[1].toLowerCase(),
    text: extractText(match[2]),
  }));

  assert.ok(entries.length > 0, "Expected visible FAQ entries inside FAQ <dl>");
  assert.equal(entries.length % 2, 0, "Expected paired <dt> and <dd> elements in FAQ <dl>");

  const pairs = [];
  for (let i = 0; i < entries.length; i += 2) {
    assert.equal(entries[i].tag, "dt", `Expected <dt> at FAQ entry ${i}`);
    assert.equal(entries[i + 1].tag, "dd", `Expected <dd> at FAQ entry ${i + 1}`);
    pairs.push({ question: entries[i].text, answer: entries[i + 1].text });
  }
  return pairs;
}

function extractFaqJsonLd(rawHtml) {
  const scriptPattern = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
  const faqObjects = [];
  for (const match of rawHtml.matchAll(scriptPattern)) {
    const attrs = match[1];
    if (!/\btype\s*=\s*(?:"application\/ld\+json"|'application\/ld\+json'|application\/ld\+json\b)/i.test(attrs)) {
      continue;
    }
    const payload = match[2].trim();
    assert.ok(payload.length > 0, "Found empty application/ld+json script tag");
    const parsed = JSON.parse(payload);
    const items = Array.isArray(parsed) ? parsed : [parsed];
    for (const item of items) {
      if (item && typeof item === "object" && item["@type"] === "FAQPage") {
        faqObjects.push(item);
      }
    }
  }
  assert.equal(faqObjects.length, 1, `Expected exactly 1 FAQPage JSON-LD object, found ${faqObjects.length}`);
  return faqObjects[0];
}

test("[44.1] Free card displays the service access rule", async () => {
  const card = getFreeWorkspaceCard(await fetchRoute("/pricing"));
  assert.equal(extractBlocks(card, "p").map(extractText)[1], EXPECTED_DESCRIPTION);
  assert.deepEqual(extractCardFeatures(card), [
    EXPECTED_OTHER_FEATURES[0], EXPECTED_RULE, ...EXPECTED_OTHER_FEATURES.slice(1),
  ]);
});

test("[44.2] Free plan export preserves catalog and marketing features", () => {
  const free = workspacePlans.find((plan) => plan.name === "Free");
  assert.equal(free.description, EXPECTED_DESCRIPTION);
  assert.deepEqual(free.features, [
    EXPECTED_OTHER_FEATURES[0], EXPECTED_RULE, ...EXPECTED_OTHER_FEATURES.slice(1),
  ]);
});

test("[44.3] Source files omit the obsolete deploy claim", () => {
  const result = spawnSync("rg", ["-i", OBSOLETE_PHRASE, "src"], {
    cwd: repoRoot, encoding: "utf8",
  });
  assert.equal(result.status, 1, result.stderr || result.stdout);
  assert.equal(result.stdout, "");
});

test("[44.4] Rendered page omits the old deploy copy", async () => {
  assert.doesNotMatch(extractText(await fetchRoute("/pricing")), /everyone(?: in the workspace)? can build and deploy/i);
});

test("[44.5] FAQ JSON-LD matches all seven visible FAQ pairs", async () => {
  const html = await fetchRoute("/pricing");
  const pairs = extractFaqPairs(html);
  const schema = extractFaqJsonLd(html);
  assert.equal(pairs.length, 7);
  assert.deepEqual(schema.mainEntity.map((entity) => ({
    question: entity.name, answer: entity.acceptedAnswer.text,
  })), pairs);
});

test("[44.6] llms.txt publishes the updated description", async () => {
  const body = await fetchRoute("/llms.txt");
  assert.ok(body.includes(EXPECTED_LLMS_LINE));
  assert.doesNotMatch(body, /can build and deploy/i);
});

test("[44.7] Wrapped card bullets align their icons with the first line", () => {
  const card = getFreeWorkspaceCard(rendered);
  const bullets = extractBlocks(card, "ul")[0];
  assert.match(bullets, /items-start/);
  assert.match(bullets, /mt-0\.5/);
});
