// Starter deep links (#52). Run: node --test scripts/test-starter-links.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");

function load(rel, deps = {}) {
  const { outputText } = ts.transpileModule(read(rel), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const mod = { exports: {} };
  new Function("require", "module", "exports", outputText)((name) => deps[name], mod, mod.exports);
  return mod.exports;
}

const constants = load("src/lib/constants.ts");
const { STARTER_BACKENDS, starterAppUrl } = load("src/lib/starter-backends.ts", { "./constants": constants });
const { decorateAppUrl } = load("src/lib/attribution.ts", { "./constants": constants });

test("each starter links to its own app URL", () => {
  const urls = STARTER_BACKENDS.map((starter) => starterAppUrl(starter.id));
  assert.equal(new Set(urls).size, STARTER_BACKENDS.length);
  assert.equal(starterAppUrl("crm"), "https://app.apso.cloud/new?starter=crm");
});

test("attribution parameters keep the starter parameter", () => {
  const url = new URL(decorateAppUrl(starterAppUrl("crm"), { ref: "hn", utm_source: "x" }));
  assert.equal(url.searchParams.get("starter"), "crm");
  assert.equal(url.searchParams.get("ref"), "hn");
});

test("card and drawer buttons use the helper", () => {
  const source = read("src/components/templates/template-library.tsx");
  assert.equal(source.match(/href=\{starterAppUrl\(starter\.id\)\}/g)?.length, 2);
});
