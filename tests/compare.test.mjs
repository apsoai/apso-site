// Exercises /compare ordering and closing CTAs. Run: npm run test:compare
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const REPO_ROOT = process.cwd();
const EXPECTED_ORDER = [
  "supabase",
  "agent-written-backend",
  "firebase",
  "appwrite",
  "hasura",
  "xano",
  "convex",
];
const COMPETITOR_NAMES = {
  supabase: "Supabase",
  firebase: "Firebase",
  appwrite: "Appwrite",
  hasura: "Hasura",
  xano: "Xano",
  convex: "Convex",
};

const DEFAULT_CTA = {
  title: "Give your agent Apso's backend expertise",
  description:
    "Connect Apso to Claude or Codex, give the agent Apso's rules and workflows, and review a consistent backend your team can extend and deploy anywhere.",
  primaryLabel: "Start building",
  primaryHref: "https://app.apso.cloud",
  secondaryLabel: "Read the docs",
  secondaryHref: "https://docs.apso.ai",
};

const MODULE_SOURCES = [
  "src/lib/constants.ts",
  "src/lib/content.ts",
  "src/lib/schema.ts",
  "src/components/ui/container.tsx",
  "src/components/seo/json-ld.tsx",
  "src/components/marketing/page-cta.tsx",
  "src/components/content/compare-layout.tsx",
  "src/app/compare/page.tsx",
  "src/app/compare/[slug]/page.tsx",
];

let tempDir;
let CompareIndex;
let ComparePage;
let CompareLayout;

function createStubs(outDir) {
  const stubsDir = path.join(outDir, "__stubs__");
  fs.mkdirSync(stubsDir, { recursive: true });

  const linkStub = path.join(stubsDir, "next-link.mjs");
  fs.writeFileSync(
    linkStub,
    `import React from ${JSON.stringify(import.meta.resolve("react"))};
export default function Link({ href, children, ...props }) {
  return React.createElement("a", { href, ...props }, children);
}
`
  );

  const navStub = path.join(stubsDir, "next-navigation.mjs");
  fs.writeFileSync(
    navStub,
    `export function notFound() {
  throw new Error("NEXT_NOT_FOUND");
}
`
  );

  const mdxStub = path.join(stubsDir, "next-mdx-remote-rsc.mjs");
  fs.writeFileSync(
    mdxStub,
    `export function MDXRemote() {
  return null;
}
`
  );

  return {
    "next/link": linkStub,
    "next/navigation": navStub,
    "next-mdx-remote/rsc": mdxStub,
  };
}

function resolveCompiledTarget(sourceFile, specifier, outDir, stubs) {
  if (stubs[specifier]) {
    return pathToFileURL(stubs[specifier]).href;
  }

  if (specifier.startsWith("@/")) {
    const base = path.join(outDir, "src", specifier.slice(2));
    return pathToFileURL(`${base}.mjs`).href;
  }

  if (specifier.startsWith("./") || specifier.startsWith("../")) {
    const resolved = path.resolve(path.dirname(sourceFile), specifier);
    const relFromRepo = path.relative(REPO_ROOT, resolved);
    const target = path.join(outDir, relFromRepo);
    return pathToFileURL(`${target}.mjs`).href;
  }

  return import.meta.resolve(specifier);
}

function rewriteImportsTransformer(sourceFile, outDir, stubs) {
  return (context) => {
    const visit = (node) => {
      if (
        (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
        node.moduleSpecifier &&
        ts.isStringLiteral(node.moduleSpecifier)
      ) {
        const nextSpecifier = resolveCompiledTarget(
          sourceFile,
          node.moduleSpecifier.text,
          outDir,
          stubs
        );
        const literal = context.factory.createStringLiteral(nextSpecifier);
        if (ts.isImportDeclaration(node)) {
          return context.factory.updateImportDeclaration(
            node,
            node.modifiers,
            node.importClause,
            literal,
            node.attributes
          );
        }
        return context.factory.updateExportDeclaration(
          node,
          node.modifiers,
          node.isTypeOnly,
          node.exportClause,
          literal,
          node.attributes
        );
      }

      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === "require" &&
        node.arguments.length === 1 &&
        ts.isStringLiteral(node.arguments[0])
      ) {
        return context.factory.updateCallExpression(
          node,
          node.expression,
          node.typeArguments,
          [
            context.factory.createStringLiteral(
              resolveCompiledTarget(sourceFile, node.arguments[0].text, outDir, stubs)
            ),
          ]
        );
      }

      return ts.visitEachChild(node, visit, context);
    };

    return (root) => ts.visitNode(root, visit);
  };
}

function transpileModules(outDir, stubs) {
  for (const relPath of MODULE_SOURCES) {
    const srcPath = path.join(REPO_ROOT, relPath);
    const sourceText = fs.readFileSync(srcPath, "utf8");
    const outPath = path.join(outDir, relPath.replace(/\.(ts|tsx)$/, ".mjs"));
    fs.mkdirSync(path.dirname(outPath), { recursive: true });

    const { outputText, diagnostics } = ts.transpileModule(sourceText, {
      fileName: srcPath,
      reportDiagnostics: true,
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
        moduleResolution: ts.ModuleResolutionKind.Bundler,
      },
      transformers: {
        after: [rewriteImportsTransformer(srcPath, outDir, stubs)],
      },
    });

    const errors = (diagnostics ?? []).filter(
      (d) => d.category === ts.DiagnosticCategory.Error
    );
    assert.equal(
      errors.length,
      0,
      `TypeScript transpile errors in ${relPath}: ${errors.map((e) => e.messageText).join("; ")}`
    );

    fs.writeFileSync(outPath, outputText);
  }
}

function decodeHtml(value) {
  return value.replace(
    /&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/g,
    (_, entity) => {
      if (entity.startsWith("#x")) return String.fromCodePoint(parseInt(entity.slice(2), 16));
      if (entity.startsWith("#")) return String.fromCodePoint(parseInt(entity.slice(1), 10));
      const named = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
      return named[entity] ?? `&${entity};`;
    }
  );
}

function stripTags(html) {
  return decodeHtml(html.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
}

function getCompareIndexItems(html) {
  const ulMatch = html.match(/<ul\b[^>]*>([\s\S]*?)<\/ul>/);
  assert.ok(ulMatch, "Expected comparison <ul> list in CompareIndex HTML");
  // Use RegExp constructors with single-quoted strings so quotes inside HTML patterns stay in string literals.
  const links = [
    ...ulMatch[1].matchAll(new RegExp('<a\\b[^>]*href="([^"]+)"[^>]*>([\\s\\S]*?)<\\/a>', "g")),
  ];
  return links.map((match) => {
    const href = decodeHtml(match[1]);
    const inner = match[2];
    const titleMatch = inner.match(
      new RegExp(
        '<span\\b[^>]*class="[^"]*\\bblock\\b[^"]*\\bfont-display\\b[^"]*"[^>]*>([\\s\\S]*?)<\\/span>'
      )
    );
    assert.ok(titleMatch, `Expected title span inside comparison link ${href}`);
    return { href, title: stripTags(titleMatch[1]) };
  });
}

function getClosingCta(html) {
  const sections = [...html.matchAll(/<section\b[^>]*>(?:(?!<section\b)[\s\S])*?<\/section>/g)].map(
    (m) => m[0]
  );
  const matches = sections.filter((section) =>
    stripTags(section).includes("Our pack has your back end.")
  );
  assert.equal(
    matches.length,
    1,
    `Expected exactly 1 closing PageCta section containing "Our pack has your back end.", found ${matches.length}`
  );
  const section = matches[0];

  const headingMatch = section.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/);
  assert.ok(headingMatch, "Expected <h2> heading in closing PageCta section");
  const descriptionMatch = section.match(/<\/h2>\s*<p\b[^>]*>([\s\S]*?)<\/p>/);
  assert.ok(descriptionMatch, "Expected description <p> after <h2> in closing PageCta section");

  const links = [...section.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map((m) => {
    const hrefMatch = m[1].match(new RegExp('\\bhref="([^"]*)"'));
    return {
      href: hrefMatch ? decodeHtml(hrefMatch[1]) : "",
      text: stripTags(m[2]),
    };
  });
  assert.equal(links.length, 2, `Expected 2 links in closing PageCta section, found ${links.length}`);

  return {
    heading: stripTags(headingMatch[1]),
    description: stripTags(descriptionMatch[1]),
    primaryText: links[0].text,
    primaryHref: links[0].href,
    secondaryText: links[1].text,
    secondaryHref: links[1].href,
  };
}

function renderLayout(extraProps = {}) {
  return renderToStaticMarkup(
    React.createElement(
      CompareLayout,
      {
        title: "Apso vs Example",
        description: "Example comparison description.",
        competitor: "Example",
        date: "2026-10-23",
        ...extraProps,
      },
      React.createElement("p", null, "Body content")
    )
  );
}

before(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "apso-site-compare-test-"));
  const stubs = createStubs(tempDir);
  transpileModules(tempDir, stubs);

  const compareIndexMod = await import(pathToFileURL(path.join(tempDir, "src/app/compare/page.mjs")).href);
  const comparePageMod = await import(
    pathToFileURL(path.join(tempDir, "src/app/compare/[slug]/page.mjs")).href
  );
  const compareLayoutMod = await import(
    pathToFileURL(path.join(tempDir, "src/components/content/compare-layout.mjs")).href
  );

  CompareIndex = compareIndexMod.default;
  ComparePage = comparePageMod.default;
  CompareLayout = compareLayoutMod.CompareLayout;
});

after(() => {
  if (tempDir) {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test("[53.1] lists the Supabase comparison first on the compare index", () => {
  const html = renderToStaticMarkup(React.createElement(CompareIndex));
  const items = getCompareIndexItems(html);
  assert.ok(items.length > 0, "Expected at least one comparison link");
  assert.equal(items[0].href, "/compare/supabase");
  assert.equal(items[0].title, "Apso vs Supabase");
});

test("[53.2] keeps the relative order of the other six comparisons", () => {
  const html = renderToStaticMarkup(React.createElement(CompareIndex));
  const items = getCompareIndexItems(html);
  assert.deepEqual(
    items.map((item) => item.href),
    EXPECTED_ORDER.map((slug) => `/compare/${slug}`)
  );
});

test("[53.3] shows a Supabase-specific closing CTA on the Supabase comparison", async () => {
  const element = await ComparePage({ params: Promise.resolve({ slug: "supabase" }) });
  const cta = getClosingCta(renderToStaticMarkup(element));
  assert.equal(cta.heading, "Move past per-table policies on Supabase");
  assert.equal(
    cta.description,
    "Describe each change in one schema file and generate the TypeScript tenant guard with the service code when an entity declares scopeBy. Bring the next feature on your list to a 20-minute demo."
  );
  assert.equal(cta.primaryText, "Book a 20-minute demo");
  assert.equal(cta.primaryHref, "/contact");
  assert.equal(cta.secondaryText, "Read the docs");
  assert.equal(cta.secondaryHref, "https://docs.apso.ai");
});

test("[53.4] gives each of the seven comparisons a unique closing CTA title and complete CTA fields", async () => {
  const headings = [];
  const descriptions = [];

  for (const slug of EXPECTED_ORDER) {
    const element = await ComparePage({ params: Promise.resolve({ slug }) });
    const cta = getClosingCta(renderToStaticMarkup(element));

    assert.ok(cta.heading.length > 0, `Expected non-empty CTA heading for ${slug}`);
    assert.notEqual(
      cta.heading,
      DEFAULT_CTA.title,
      `Expected custom CTA heading instead of default for ${slug}`
    );
    if (slug === "agent-written-backend") {
      assert.ok(
        cta.heading.includes("agent"),
        `Expected heading for ${slug} to contain "agent", got: ${cta.heading}`
      );
    } else {
      assert.ok(
        cta.heading.includes(COMPETITOR_NAMES[slug]),
        `Expected heading for ${slug} to contain "${COMPETITOR_NAMES[slug]}", got: ${cta.heading}`
      );
    }

    assert.ok(cta.description.length > 0, `Expected non-empty CTA description for ${slug}`);
    assert.notEqual(
      cta.description,
      DEFAULT_CTA.description,
      `Expected custom CTA description instead of default for ${slug}`
    );

    assert.equal(cta.primaryText, "Book a 20-minute demo", `Unexpected primary text for ${slug}`);
    assert.equal(cta.primaryHref, "/contact", `Unexpected primary href for ${slug}`);
    assert.equal(cta.secondaryText, "Read the docs", `Unexpected secondary text for ${slug}`);
    assert.equal(cta.secondaryHref, "https://docs.apso.ai", `Unexpected secondary href for ${slug}`);

    headings.push(cta.heading);
    descriptions.push(cta.description);
  }

  assert.equal(new Set(headings).size, 7, "Expected all seven closing CTA headings to be unique");
  assert.equal(
    new Set(descriptions).size,
    7,
    "Expected all seven closing CTA descriptions to be unique"
  );
});

test("[53.5] shows the default closing CTA when a comparison has no CTA fields", () => {
  const cta = getClosingCta(renderLayout());
  assert.equal(cta.heading, DEFAULT_CTA.title);
  assert.equal(cta.description, DEFAULT_CTA.description);
  assert.equal(cta.primaryText, DEFAULT_CTA.primaryLabel);
  assert.equal(cta.primaryHref, DEFAULT_CTA.primaryHref);
});

test("[53.6] uses default PageCta text for omitted optional CTA fields", () => {
  const cta = getClosingCta(renderLayout({ ctaTitle: "Custom compare heading" }));
  assert.equal(cta.heading, "Custom compare heading");
  assert.equal(cta.description, DEFAULT_CTA.description);
  assert.equal(cta.primaryText, DEFAULT_CTA.primaryLabel);
  assert.equal(cta.primaryHref, DEFAULT_CTA.primaryHref);
  assert.equal(cta.secondaryText, DEFAULT_CTA.secondaryLabel);
  assert.equal(cta.secondaryHref, DEFAULT_CTA.secondaryHref);
});

test("[53.7] falls back to default PageCta values for empty or whitespace-only CTA fields", () => {
  for (const blank of ["", "   "]) {
    const cta = getClosingCta(
      renderLayout({
        ctaTitle: blank,
        ctaDescription: blank,
        ctaPrimaryLabel: blank,
        ctaPrimaryHref: blank,
      })
    );
    assert.equal(cta.heading, DEFAULT_CTA.title);
    assert.equal(cta.description, DEFAULT_CTA.description);
    assert.equal(cta.primaryText, DEFAULT_CTA.primaryLabel);
    assert.equal(cta.primaryHref, DEFAULT_CTA.primaryHref);
  }
});

test("[53.8] overrides each optional CTA field independently and trims surrounding whitespace", () => {
  const titleCta = getClosingCta(renderLayout({ ctaTitle: "  Custom title  " }));
  assert.equal(titleCta.heading, "Custom title");
  assert.equal(titleCta.description, DEFAULT_CTA.description);
  assert.equal(titleCta.primaryText, DEFAULT_CTA.primaryLabel);
  assert.equal(titleCta.primaryHref, DEFAULT_CTA.primaryHref);

  const descriptionCta = getClosingCta(
    renderLayout({ ctaDescription: "  Custom description  " })
  );
  assert.equal(descriptionCta.heading, DEFAULT_CTA.title);
  assert.equal(descriptionCta.description, "Custom description");
  assert.equal(descriptionCta.primaryText, DEFAULT_CTA.primaryLabel);
  assert.equal(descriptionCta.primaryHref, DEFAULT_CTA.primaryHref);

  const labelCta = getClosingCta(renderLayout({ ctaPrimaryLabel: "  See a demo  " }));
  assert.equal(labelCta.heading, DEFAULT_CTA.title);
  assert.equal(labelCta.description, DEFAULT_CTA.description);
  assert.equal(labelCta.primaryText, "See a demo");
  assert.equal(labelCta.primaryHref, DEFAULT_CTA.primaryHref);

  const hrefCta = getClosingCta(renderLayout({ ctaPrimaryHref: "  /contact  " }));
  assert.equal(hrefCta.heading, DEFAULT_CTA.title);
  assert.equal(hrefCta.description, DEFAULT_CTA.description);
  assert.equal(hrefCta.primaryText, DEFAULT_CTA.primaryLabel);
  assert.equal(hrefCta.primaryHref, "/contact");
});
