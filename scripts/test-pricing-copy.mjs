// Verify /pricing and /llms.txt against features/44.feature.
// Run: node scripts/test-pricing-copy.mjs [base-url]
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const baseUrl = process.argv[2] ?? "http://localhost:3001";
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = path.join(repoRoot, "src");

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

function listRegularFiles(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listRegularFiles(fullPath));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
  return files;
}

test("[44.1] Show the Free plan service access rule on the pricing page", async () => {
  const html = await fetchRoute("/pricing");
  const cardHtml = getFreeWorkspaceCard(html);
  const paragraphs = extractBlocks(cardHtml, "p").map(extractText);
  assert.ok(paragraphs.length >= 2, `Expected at least 2 <p> tags in Free card, found ${paragraphs.length}`);
  assert.equal(paragraphs[1], EXPECTED_DESCRIPTION);

  const features = extractCardFeatures(cardHtml);
  assert.ok(features.length > 1, "Expected Free card to have a feature at index 1");
  assert.equal(features[1], EXPECTED_RULE);
});

test("[44.2] Omit the obsolete deploy claim from src files", () => {
  assert.ok(fs.statSync(srcDir).isDirectory(), `Expected directory ${srcDir}`);
  const matches = [];
  for (const filePath of listRegularFiles(srcDir)) {
    const content = fs.readFileSync(filePath, "utf8");
    const lines = content.split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      if (lines[i].toLowerCase().includes(OBSOLETE_PHRASE)) {
        matches.push(`${path.relative(repoRoot, filePath)}:${i + 1}`);
      }
    }
  }
  assert.deepEqual(matches, [], `Found obsolete phrase "${OBSOLETE_PHRASE}": ${matches.join(", ")}`);
});

test("[44.3] Match pricing page FAQ JSON-LD with visible FAQ text", async () => {
  const html = await fetchRoute("/pricing");
  const visiblePairs = extractFaqPairs(html);
  const faqSchema = extractFaqJsonLd(html);

  assert.ok(visiblePairs.length > 0, "Expected visible FAQ item count greater than 0");
  assert.ok(Array.isArray(faqSchema.mainEntity), "Expected FAQPage mainEntity to be an array");
  assert.equal(faqSchema.mainEntity.length, visiblePairs.length);

  for (let i = 0; i < visiblePairs.length; i += 1) {
    const entity = faqSchema.mainEntity[i];
    assert.equal(entity?.["@type"], "Question", `Expected Question at mainEntity[${i}]`);
    assert.equal(typeof entity.name, "string", `Expected string name at mainEntity[${i}]`);
    assert.equal(
      normalizeWhitespace(entity.name),
      visiblePairs[i].question,
      `Question mismatch at FAQ index ${i}`,
    );
    assert.equal(
      entity.acceptedAnswer?.["@type"],
      "Answer",
      `Expected Answer at mainEntity[${i}].acceptedAnswer`,
    );
    assert.equal(
      typeof entity.acceptedAnswer.text,
      "string",
      `Expected string acceptedAnswer.text at mainEntity[${i}]`,
    );
    assert.equal(
      normalizeWhitespace(entity.acceptedAnswer.text),
      visiblePairs[i].answer,
      `Answer mismatch at FAQ index ${i}`,
    );
  }
});

test("[44.4] Include the updated Free plan description in llms.txt", async () => {
  const body = await fetchRoute("/llms.txt");
  assert.ok(
    body.includes(EXPECTED_LLMS_LINE),
    `Expected /llms.txt to include: ${EXPECTED_LLMS_LINE}`,
  );
  assert.ok(
    !body.toLowerCase().includes(OBSOLETE_PHRASE),
    `Expected /llms.txt to omit "${OBSOLETE_PHRASE}"`,
  );
});

test("[44.5] Preserve the other Free plan features on the pricing page", async () => {
  const html = await fetchRoute("/pricing");
  const cardHtml = getFreeWorkspaceCard(html);
  const features = extractCardFeatures(cardHtml);
  assert.equal(features.length, 8);
  const otherFeatures = [...features.slice(0, 1), ...features.slice(2)];
  assert.deepEqual(otherFeatures, EXPECTED_OTHER_FEATURES);
});
