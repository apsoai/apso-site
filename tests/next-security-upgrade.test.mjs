import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const TARGET_NEXT_VERSION = "16.4.6";
const MAX_VULNERABLE_NEXT = [16, 4, 4];
const OPENNEXT_CLOUDFLARE_RANGE = "^1.20.13";
const OPENNEXT_CLOUDFLARE_LOCKED = "1.20.13";
const OPENNEXT_AWS_LOCKED = "4.1.12";
const WRANGLER_RANGE = "^4.152.0";
const WRANGLER_LOCKED = "4.152.0";
const OPENNEXT_NEXT_PEER_RANGE = ">=15.5.28 <16 || >=16.4.1";
const ADVISORY_ENDPOINT = "https://registry.npmjs.org/-/npm/v1/security/advisories/bulk";
const EXACT_SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

const EXPECTED_PRERENDER_ROUTES = [
  "/",
  "/pricing",
  "/privacy-policy",
  "/templates",
  "/who-its-for",
  "/use-cases",
  "/use-cases/saas-backend",
  "/use-cases/saas-backend/opengraph-image",
  "/use-cases/saas-backend/twitter-image",
  "/llms.txt",
  "/sitemap.xml",
  "/opengraph-image",
  "/twitter-image",
];

function readJson(relPath) {
  return JSON.parse(readFileSync(join(root, relPath), "utf8"));
}

function parseExactSemver(version, label) {
  assert.equal(typeof version, "string", `${label} must be a string`);
  const match = EXACT_SEMVER.exec(version);
  assert.ok(match, `${label} must be an exact major.minor.patch semver string, got ${JSON.stringify(version)}`);
  return match.slice(1, 4).map(Number);
}

function compareSemver(a, b) {
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) {
      return a[i] < b[i] ? -1 : 1;
    }
  }
  return 0;
}

function validateNextVersion(version, label) {
  const tuple = parseExactSemver(version, label);
  if (compareSemver(tuple, MAX_VULNERABLE_NEXT) <= 0) {
    throw new Error(`${label} version "${version}" is vulnerable (must be above 16.4.4)`);
  }
  return tuple;
}

function validateManifestNextVersion(pkg) {
  const version = pkg?.dependencies?.next;
  validateNextVersion(version, "dependencies.next");
}

function validateAdvisoryResponse(status, rawBody) {
  assert.equal(status, 200, `advisory endpoint returned HTTP ${status}`);
  let parsed;
  try {
    parsed = JSON.parse(rawBody);
  } catch (err) {
    throw new Error(`advisory endpoint returned invalid JSON: ${err instanceof Error ? err.message : String(err)}`);
  }
  assert.ok(
    parsed !== null && typeof parsed === "object" && !Array.isArray(parsed),
    "advisory response must be a plain non-null JSON object",
  );
  const proto = Object.getPrototypeOf(parsed);
  assert.ok(
    proto === Object.prototype || proto === null,
    "advisory response must be a plain JSON object",
  );
  const keys = Object.keys(parsed);
  if (keys.length === 0) {
    return;
  }
  assert.deepEqual(keys, ["next"], `unexpected advisory response keys: ${JSON.stringify(keys)}`);
  assert.ok(Array.isArray(parsed.next), "advisory response next field must be an array");
  assert.equal(parsed.next.length, 0, `expected zero advisories for next, got ${parsed.next.length}`);
}

function satisfiesOpenNextPeerRange(version) {
  const tuple = parseExactSemver(version, "next");
  const matches15 =
    compareSemver(tuple, [15, 5, 28]) >= 0 &&
    compareSemver(tuple, [16, 0, 0]) < 0;
  const matches16 = compareSemver(tuple, [16, 4, 1]) >= 0;
  return matches15 || matches16;
}

function validateToolchainCompatibility(pkg, lockfile) {
  const nextPin = pkg?.dependencies?.next;
  const eslintNextPin = pkg?.devDependencies?.["eslint-config-next"];
  parseExactSemver(nextPin, "dependencies.next");
  parseExactSemver(eslintNextPin, 'devDependencies["eslint-config-next"]');
  assert.equal(
    eslintNextPin,
    nextPin,
    `devDependencies["eslint-config-next"] (${eslintNextPin}) must equal dependencies.next (${nextPin})`,
  );
  assert.equal(
    pkg?.devDependencies?.["@opennextjs/cloudflare"],
    OPENNEXT_CLOUDFLARE_RANGE,
    `devDependencies["@opennextjs/cloudflare"] must remain ${OPENNEXT_CLOUDFLARE_RANGE}`,
  );
  assert.equal(
    pkg?.devDependencies?.wrangler,
    WRANGLER_RANGE,
    `devDependencies.wrangler must remain ${WRANGLER_RANGE}`,
  );

  const packages = lockfile?.packages ?? {};
  assert.equal(
    packages["node_modules/@opennextjs/cloudflare"]?.version,
    OPENNEXT_CLOUDFLARE_LOCKED,
    `package-lock.json must resolve @opennextjs/cloudflare to ${OPENNEXT_CLOUDFLARE_LOCKED}`,
  );
  assert.equal(
    packages["node_modules/@opennextjs/aws"]?.version,
    OPENNEXT_AWS_LOCKED,
    `package-lock.json must resolve @opennextjs/aws to ${OPENNEXT_AWS_LOCKED}`,
  );
  assert.equal(
    packages["node_modules/wrangler"]?.version,
    WRANGLER_LOCKED,
    `package-lock.json must resolve wrangler to ${WRANGLER_LOCKED}`,
  );

  const resolvedNext = packages["node_modules/next"]?.version;
  parseExactSemver(resolvedNext, 'package-lock.json packages["node_modules/next"].version');
  assert.equal(
    resolvedNext,
    nextPin,
    `resolved next (${resolvedNext}) must equal pinned dependencies.next (${nextPin})`,
  );
  assert.ok(
    satisfiesOpenNextPeerRange(resolvedNext),
    `resolved next (${resolvedNext}) does not satisfy @opennextjs/cloudflare peerDependencies.next "${OPENNEXT_NEXT_PEER_RANGE}"`,
  );
}

function runNpm(args) {
  const result = spawnSync("npm", args, {
    cwd: root,
    encoding: "utf8",
    timeout: 600_000,
    maxBuffer: 64 * 1024 * 1024,
  });
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`;
  assert.equal(result.error, undefined, `npm ${args.join(" ")} failed to spawn: ${String(result.error)}`);
  assert.equal(result.status, 0, `npm ${args.join(" ")} exited with ${result.status}:\n${output.slice(-4000)}`);
  return output;
}

test("[45.1] builds and lints the site with the upgraded next package", { timeout: 600_000 }, () => {
  const pkg = readJson("package.json");
  assert.equal(pkg.dependencies.next, TARGET_NEXT_VERSION);
  assert.ok(existsSync(join(root, "node_modules/next/package.json")), "node_modules/next/package.json must exist after npm ci");

  runNpm(["run", "lint"]);
  const buildOutput = runNpm(["run", "build"]);
  assert.doesNotMatch(buildOutput, /SecurityFatalError/);

  const manifestPath = join(root, ".next/prerender-manifest.json");
  assert.ok(existsSync(manifestPath), ".next/prerender-manifest.json must exist after npm run build");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  assert.ok(manifest.routes && typeof manifest.routes === "object", "prerender manifest must have a routes object");

  for (const route of EXPECTED_PRERENDER_ROUTES) {
    assert.ok(
      Object.hasOwn(manifest.routes, route),
      `expected prerendered route "${route}" in .next/prerender-manifest.json`,
    );
  }
});

test("[45.2] rejects a package.json that pins vulnerable next 16.4.3", () => {
  assert.throws(
    () => validateManifestNextVersion({ dependencies: { next: "16.4.3" } }),
    /16\.4\.3.*vulnerable/,
  );
  assert.throws(
    () => validateManifestNextVersion({ dependencies: { next: "16.4.4" } }),
    /16\.4\.4.*vulnerable/,
  );
  assert.throws(
    () => validateManifestNextVersion({ dependencies: { next: "^16.4.6" } }),
    /exact major\.minor\.patch/,
  );
  assert.throws(
    () => validateManifestNextVersion({ dependencies: { next: "16.4.6-canary.1" } }),
    /exact major\.minor\.patch/,
  );

  const repoPkg = readJson("package.json");
  assert.doesNotThrow(() => validateManifestNextVersion(repoPkg));
  assert.equal(repoPkg.dependencies.next, TARGET_NEXT_VERSION);
});

test("[45.3] confirms the resolved next version clears the security vulnerability", async () => {
  assert.ok(existsSync(join(root, "package-lock.json")), "package-lock.json must exist");
  assert.ok(existsSync(join(root, "node_modules/next/package.json")), "node_modules/next/package.json must exist after npm ci");

  const lockfile = readJson("package-lock.json");
  const installedNext = readJson("node_modules/next/package.json");

  assert.equal(lockfile.packages[""].dependencies.next, TARGET_NEXT_VERSION);
  assert.equal(lockfile.packages["node_modules/next"].version, TARGET_NEXT_VERSION);
  assert.equal(installedNext.version, TARGET_NEXT_VERSION);

  const nextScopedEntries = Object.entries(lockfile.packages).filter(([pkgPath]) =>
    /(?:^|\/)node_modules\/@next\/[^/]+$/.test(pkgPath),
  );
  assert.ok(nextScopedEntries.length > 0, "expected @next/* packages in package-lock.json");
  for (const [pkgPath, entry] of nextScopedEntries) {
    assert.equal(entry.version, TARGET_NEXT_VERSION, `${pkgPath} must resolve to ${TARGET_NEXT_VERSION}`);
  }

  for (const vulnerableVersion of ["16.4.3", "16.4.4", "15.5.28"]) {
    assert.throws(
      () => validateNextVersion(vulnerableVersion, "resolved next"),
      new RegExp(`${vulnerableVersion.replaceAll(".", "\\.")}.*vulnerable`),
    );
  }

  assert.doesNotThrow(() => validateAdvisoryResponse(200, "{}"));
  assert.doesNotThrow(() => validateAdvisoryResponse(200, '{"next":[]}'));

  const invalidResponses = [
    [200, '{"next":[{"id":123,"title":"Moderate advisory"}]}'],
    [200, '{"error":"unavailable"}'],
    [200, '{"next":[],"extra":[]}'],
    [200, "[]"],
    [200, "null"],
    [200, "not-valid-json"],
    [503, "{}"],
  ];
  for (const [status, body] of invalidResponses) {
    assert.throws(
      () => validateAdvisoryResponse(status, body),
      `expected advisory validator to reject status ${status} body ${body}`,
    );
  }

  const response = await fetch(ADVISORY_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ next: [TARGET_NEXT_VERSION] }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = await response.text();
  validateAdvisoryResponse(response.status, body);
});

test("[45.4] matches eslint-config-next to next within @opennextjs/cloudflare peerDependencies", () => {
  const pkg = readJson("package.json");
  const lockfile = readJson("package-lock.json");
  const openNextPkg = readJson("node_modules/@opennextjs/cloudflare/package.json");

  assert.equal(
    openNextPkg.peerDependencies?.next,
    OPENNEXT_NEXT_PEER_RANGE,
    "@opennextjs/cloudflare peerDependencies.next changed unexpectedly",
  );
  assert.equal(pkg.dependencies.next, TARGET_NEXT_VERSION);
  assert.equal(pkg.devDependencies["eslint-config-next"], TARGET_NEXT_VERSION);
  validateToolchainCompatibility(pkg, lockfile);

  assert.throws(() =>
    validateToolchainCompatibility(
      {
        dependencies: { next: "16.4.6" },
        devDependencies: {
          "eslint-config-next": "16.4.3",
          "@opennextjs/cloudflare": OPENNEXT_CLOUDFLARE_RANGE,
          wrangler: WRANGLER_RANGE,
        },
      },
      {
        packages: {
          "node_modules/@opennextjs/cloudflare": { version: OPENNEXT_CLOUDFLARE_LOCKED },
          "node_modules/@opennextjs/aws": { version: OPENNEXT_AWS_LOCKED },
          "node_modules/wrangler": { version: WRANGLER_LOCKED },
          "node_modules/next": { version: "16.4.6" },
        },
      },
    ),
  );

  assert.throws(() =>
    validateToolchainCompatibility(
      {
        dependencies: { next: "16.4.0" },
        devDependencies: {
          "eslint-config-next": "16.4.0",
          "@opennextjs/cloudflare": OPENNEXT_CLOUDFLARE_RANGE,
          wrangler: WRANGLER_RANGE,
        },
      },
      {
        packages: {
          "node_modules/@opennextjs/cloudflare": { version: OPENNEXT_CLOUDFLARE_LOCKED },
          "node_modules/@opennextjs/aws": { version: OPENNEXT_AWS_LOCKED },
          "node_modules/wrangler": { version: WRANGLER_LOCKED },
          "node_modules/next": { version: "16.4.0" },
        },
      },
    ),
  );

  assert.throws(() =>
    validateToolchainCompatibility(
      {
        dependencies: { next: "^16.4.6" },
        devDependencies: {
          "eslint-config-next": "^16.4.6",
          "@opennextjs/cloudflare": OPENNEXT_CLOUDFLARE_RANGE,
          wrangler: WRANGLER_RANGE,
        },
      },
      {
        packages: {
          "node_modules/@opennextjs/cloudflare": { version: OPENNEXT_CLOUDFLARE_LOCKED },
          "node_modules/@opennextjs/aws": { version: OPENNEXT_AWS_LOCKED },
          "node_modules/wrangler": { version: WRANGLER_LOCKED },
          "node_modules/next": { version: "16.4.6" },
        },
      },
    ),
  );
});

test("[45.5] builds the Cloudflare Worker bundle with opennextjs-cloudflare", { timeout: 600_000 }, () => {
  const pkg = readJson("package.json");
  assert.equal(pkg.dependencies.next, TARGET_NEXT_VERSION);
  assert.equal(pkg.devDependencies["@opennextjs/cloudflare"], OPENNEXT_CLOUDFLARE_RANGE);

  const workerPath = join(root, ".open-next/worker.js");
  rmSync(join(root, ".open-next"), { recursive: true, force: true });

  runNpm(["run", "cf:build"]);
  assert.ok(existsSync(workerPath), ".open-next/worker.js must exist after npm run cf:build");
});
