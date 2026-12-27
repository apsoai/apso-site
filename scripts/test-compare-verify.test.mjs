import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";
import { compileMDX } from "next-mdx-remote/rsc";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import remarkGfm from "remark-gfm";
import ts from "typescript";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const compareDir = path.join(repoRoot, "src/content/compare");
const compareLayoutPath = path.join(repoRoot, "src/components/content/compare-layout.tsx");

const APPROVED_LINKS = [
  "https://github.com/apsoai/cli",
  "https://github.com/apsoai/service-template-ts",
  "https://github.com/apsoai/service-template-python",
  "https://github.com/apsoai/service-template-go",
];

const COMPETITOR_PRICING = {
  "supabase.mdx": {
    url: "https://supabase.com/pricing",
    pattern: /\$0\/mo.*\$25\/mo.*\$599\/mo/s,
    terms: /\b(monthly|project|active projects|compute credit)\b/i,
  },
  "firebase.mdx": {
    url: "https://firebase.google.com/pricing",
    pattern: /no-cost.*pay-as-you-go/i,
    terms: /\b(usage|Spark|Blaze)\b/i,
  },
  "appwrite.mdx": {
    url: "https://appwrite.io/pricing",
    pattern: /\$0.*\$25\/mo.*\$10\/database\/mo/s,
    terms: /\b(project|database|compute credit|overages)\b/i,
  },
  "hasura.mdx": {
    url: "https://hasura.io/pricing",
    pattern: /\$5\/active model\/mo.*\$30\/active model\/mo.*\$0\.075\/vCPU-hour.*\$0\.0075\/GiB-hour/s,
    terms: /\b(active model|vCPU-hour|GiB-hour)\b/i,
  },
  "xano.mdx": {
    url: "https://www.xano.com/pricing",
    pattern: /\$0.*\$85\/mo.*\$99\/mo.*\$224\/mo.*\$249\/mo/s,
    terms: /\b(billed annually|billed monthly|workspace)\b/i,
  },
  "convex.mdx": {
    url: "https://www.convex.dev/pricing",
    pattern: /\$0\/mo.*\$25\/developer\/mo.*\$2,500\/mo minimum/s,
    terms: /\b(pay as you go|developer|minimum)\b/i,
  },
};

const ALL_COMPARE_FILES = fs
  .readdirSync(compareDir)
  .filter((name) => name.endsWith(".mdx"))
  .sort();

function loadCompareLayout() {
  const source = fs.readFileSync(compareLayoutPath, "utf8");
  const transpiled = ts.transpileModule(source, {
    fileName: compareLayoutPath,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  });

  const nodeRequire = createRequire(import.meta.url);
  const mod = { exports: {} };
  const stubRequire = (specifier) => {
    if (specifier === "next/link") {
      return {
        __esModule: true,
        default: function LinkStub({ href, children, ...rest }) {
          return React.createElement("a", { href, ...rest }, children);
        },
      };
    }
    if (specifier === "@/components/marketing/page-cta") {
      return {
        PageCta: function PageCtaStub() {
          return null;
        },
      };
    }
    return nodeRequire(specifier);
  };

  const fn = new Function("require", "module", "exports", transpiled.outputText);
  fn(stubRequire, mod, mod.exports);
  return mod.exports;
}

const compareLayout = loadCompareLayout();
const renderedCache = new Map();

async function renderCompareFile(filename) {
  if (renderedCache.has(filename)) {
    return renderedCache.get(filename);
  }
  const raw = fs.readFileSync(path.join(compareDir, filename), "utf8");
  const parsed = matter(raw);
  const { content } = await compileMDX({
    source: parsed.content,
    components: compareLayout.compareMdxComponents,
    options: {
      mdxOptions: {
        remarkPlugins: [remarkGfm],
      },
    },
  });
  const html = renderToStaticMarkup(content);
  renderedCache.set(filename, html);
  return html;
}

function extractVerifySections(html) {
  return [...html.matchAll(/<section\b[^>]*\baria-label="Verify it"[^>]*>[\s\S]*?<\/section>/g)].map(
    (match) => match[0],
  );
}

function extractAnchors(fragment) {
  return [...fragment.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map((match) => {
    const attrs = {};
    const attrPattern = new RegExp('([a-zA-Z0-9:-]+)="([^"]*)"', "g");
    for (const attr of match[1].matchAll(attrPattern)) {
      attrs[attr[1]] = attr[2];
    }
    return { attrs, innerHtml: match[2], raw: match[0] };
  });
}

function extractSideBySideTableRows(html) {
  const headingMatch = /<h2\b[^>]*>Side by side<\/h2>/.exec(html);
  assert.ok(headingMatch, 'Expected "Side by side" heading');
  const afterHeading = html.slice(headingMatch.index + headingMatch[0].length);
  const tableMatch = /<table\b[^>]*>[\s\S]*?<\/table>/.exec(afterHeading);
  assert.ok(tableMatch, 'Expected table after "Side by side" heading');
  const bodyMatch = /<tbody\b[^>]*>([\s\S]*?)<\/tbody>/.exec(tableMatch[0]);
  assert.ok(bodyMatch, "Expected tbody inside Side by side table");
  return [...bodyMatch[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)].map((rowMatch) =>
    [...rowMatch[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((cellMatch) => cellMatch[1]),
  );
}

function stripTags(html) {
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'");
}

test("[54.1] Show a Verify it block with the CLI link on the Supabase comparison", async () => {
  const html = await renderCompareFile("supabase.mdx");
  const sections = extractVerifySections(html);
  assert.equal(sections.length, 1, "Expected one Verify it section on /compare/supabase");
  assert.match(sections[0], /<h2\b[^>]*>Verify it<\/h2>/);
  const hrefs = extractAnchors(sections[0]).map((anchor) => anchor.attrs.href);
  assert.ok(hrefs.includes("https://github.com/apsoai/cli"), "Expected CLI link in Verify it section");
});

test("[54.2] Show the CLI and three template repository links on all 7 comparisons", async () => {
  assert.equal(ALL_COMPARE_FILES.length, 7, "Expected 7 comparison MDX files");
  for (const file of ALL_COMPARE_FILES) {
    const html = await renderCompareFile(file);
    const sections = extractVerifySections(html);
    assert.equal(sections.length, 1, `Expected exactly one Verify it section in ${file}`);
    const hrefs = extractAnchors(sections[0]).map((anchor) => anchor.attrs.href);
    for (const expectedUrl of APPROVED_LINKS) {
      assert.ok(hrefs.includes(expectedUrl), `Expected ${expectedUrl} in ${file}`);
    }
  }
});

test("[54.3] Open each Verify it link in a new tab with noopener noreferrer", async () => {
  assert.equal(ALL_COMPARE_FILES.length, 7, "Expected 7 comparison MDX files");
  for (const file of ALL_COMPARE_FILES) {
    const html = await renderCompareFile(file);
    const sections = extractVerifySections(html);
    assert.equal(sections.length, 1, `Expected one Verify it section in ${file}`);
    const anchors = extractAnchors(sections[0]);
    assert.ok(anchors.length > 0, `Expected anchors in Verify it section of ${file}`);
    for (const anchor of anchors) {
      assert.equal(anchor.attrs.target, "_blank", `Expected target="_blank" in ${file} for ${anchor.attrs.href}`);
      assert.equal(
        anchor.attrs.rel,
        "noopener noreferrer",
        `Expected rel="noopener noreferrer" in ${file} for ${anchor.attrs.href}`,
      );
    }
  }
});

test("[54.4] Show a dated pricing row with source links on each competitor comparison", async () => {
  for (const [file, spec] of Object.entries(COMPETITOR_PRICING)) {
    const html = await renderCompareFile(file);
    const rows = extractSideBySideTableRows(html);
    assert.ok(rows.length > 0, `Expected rows in Side by side table for ${file}`);

    const pricingRows = rows.filter((cells) => /\bPricing\b/i.test(stripTags(cells[0] ?? "")));
    assert.equal(pricingRows.length, 1, `Expected exactly one Pricing row in ${file}`);

    const lastRow = rows[rows.length - 1];
    assert.equal(lastRow.length, 3, `Expected 3 cells in pricing row of ${file}`);
    const [labelCell, apsoCell, competitorCell] = lastRow;

    const labelText = stripTags(labelCell).trim();
    assert.match(labelText, /^Pricing \(checked \d{4}-\d{2}-\d{2}\)$/, `Unexpected pricing label in ${file}: ${labelText}`);

    const apsoText = stripTags(apsoCell);
    assert.match(apsoText, /Free \$0\/workspace/, `Missing Free workspace price in ${file}`);
    assert.match(apsoText, /Pro \$25\/mo flat/, `Missing Pro flat price in ${file}`);
    assert.match(apsoText, /Team \$99\/mo flat/, `Missing Team flat price in ${file}`);
    assert.match(apsoText, /\$10 to \$110\/service\/mo/, `Missing additive service tier prices in ${file}`);
    assert.match(apsoText, /Pro and Team include one \$10\/mo credit/, `Missing Pro and Team $10/mo credit in ${file}`);
    const apsoLinks = extractAnchors(apsoCell).map((anchor) => anchor.attrs.href);
    assert.ok(apsoLinks.includes("/pricing"), `Expected link to /pricing in Apso cell of ${file}`);

    const competitorLinks = extractAnchors(competitorCell).map((anchor) => anchor.attrs.href);
    assert.ok(
      competitorLinks.includes(spec.url),
      `Expected competitor pricing link ${spec.url} in ${file}`,
    );
    const competitorText = stripTags(competitorCell);
    assert.match(competitorText, spec.pattern, `Unexpected competitor pricing summary in ${file}: ${competitorText}`);
    assert.match(competitorText, spec.terms, `Missing billing unit or interval qualification in ${file}: ${competitorText}`);
  }
});

test("[54.5] Omit any sample generated repository link from each Verify it block", async () => {
  assert.equal(ALL_COMPARE_FILES.length, 7, "Expected 7 comparison MDX files");
  for (const file of ALL_COMPARE_FILES) {
    const html = await renderCompareFile(file);
    const sections = extractVerifySections(html);
    assert.equal(sections.length, 1, `Expected one Verify it section in ${file}`);
    const hrefs = extractAnchors(sections[0]).map((anchor) => anchor.attrs.href);
    assert.deepEqual(
      [...hrefs].sort(),
      [...APPROVED_LINKS].sort(),
      `Expected only the 4 approved GitHub links in ${file}`,
    );
    assert.doesNotMatch(
      stripTags(sections[0]),
      /\bsample\b|\bgenerated\s+repo/i,
      `Unexpected sample generated repo mention in ${file}`,
    );
  }
});

test("[54.6] Show no pricing row on the agent comparison", async () => {
  const html = await renderCompareFile("agent-written-backend.mdx");
  const rows = extractSideBySideTableRows(html);
  const pricingRows = rows.filter((cells) => /\bPricing\b/i.test(stripTags(cells[0] ?? "")));
  assert.equal(pricingRows.length, 0, "Expected no Pricing row in agent-written-backend.mdx");
});

test("[54.7] Reject a Verify it link that uses http", () => {
  assert.equal(typeof compareLayout.VerifyLink, "function", "Expected VerifyLink export");
  assert.throws(
    () =>
      renderToStaticMarkup(
        React.createElement(
          compareLayout.VerifyLink,
          { href: "http://github.com/apsoai/cli" },
          "Apso CLI repository",
        ),
      ),
    /https/i,
  );
});

test("[54.8] Reject non-HTTPS schemes, relative paths, and malformed URLs in VerifyLink", () => {
  assert.equal(typeof compareLayout.VerifyLink, "function", "Expected VerifyLink export");
  const invalidUrls = [
    "javascript:alert(1)",
    "data:text/html,test",
    "ftp://github.com/apsoai/cli",
    "//github.com/apsoai/cli",
    "/cli",
    "",
    "not-a-url",
  ];
  for (const href of invalidUrls) {
    assert.throws(
      () =>
        renderToStaticMarkup(
          React.createElement(compareLayout.VerifyLink, { href }, "Link"),
        ),
      /https/i,
      `Expected VerifyLink to reject ${JSON.stringify(href)}`,
    );
  }

  const okHtml = renderToStaticMarkup(
    React.createElement(
      compareLayout.VerifyLink,
      { href: "https://github.com/apsoai/cli" },
      "Apso CLI repository",
    ),
  );
  assert.match(okHtml, /<a\b[^>]*href="https:\/\/github\.com\/apsoai\/cli"/);
  assert.match(okHtml, /target="_blank"/);
  assert.match(okHtml, /rel="noopener noreferrer"/);
});
