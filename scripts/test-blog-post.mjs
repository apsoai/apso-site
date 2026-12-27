import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { after, before, test } from "node:test";

const POSTS = [
  {
    slug: "introducing-apso",
    path: "/blog/introducing-apso",
    title: "Introducing Apso: Agent-Driven Backend Generation",
  },
  {
    slug: "apso-vs-supabase",
    path: "/blog/apso-vs-supabase",
    title: "Apso vs Supabase: A Different Philosophy on Backend Development",
  },
  {
    slug: "why-we-built-byoa",
    path: "/blog/why-we-built-byoa",
    title: "Why We Built BYOA (Bring Your Own Auth)",
  },
];

let serverProcess;
let baseUrl = "";
const pages = new Map();

function decodeEntities(value) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#(?:x27|39);/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
}

function stripTags(html) {
  return decodeEntities(html.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close((err) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(address.port);
      });
    });
  });
}

async function stopServer() {
  if (!serverProcess) return;
  const child = serverProcess;
  serverProcess = undefined;

  if (child.exitCode !== null || child.signalCode !== null) return;

  await new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (child.exitCode === null && child.signalCode === null) {
        child.kill("SIGKILL");
      }
      resolve();
    }, 5000);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
    child.kill("SIGTERM");
  });
}

async function waitForServer(url, child, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  let lastError;

  while (Date.now() < deadline) {
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error(`Next.js server exited early (code=${child.exitCode}, signal=${child.signalCode})`);
    }
    try {
      const response = await fetch(url);
      if (response.status === 200) return;
      lastError = new Error(`Expected HTTP 200 from ${url}, got ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw lastError ?? new Error(`Timed out waiting for ${url}`);
}

function getPostNavLinks(html) {
  const navMatch = html.match(/<nav\b[^>]*\baria-label=["']Post navigation["'][^>]*>([\s\S]*?)<\/nav>/i);
  assert.ok(navMatch, 'Expected a <nav aria-label="Post navigation"> element');

  const links = [];
  const anchorRegex = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = anchorRegex.exec(navMatch[1])) !== null) {
    const attrs = match[1];
    const hrefMatch = attrs.match(/\bhref=["']([^"']+)["']/i);
    links.push({
      href: hrefMatch ? decodeEntities(hrefMatch[1]) : "",
      text: stripTags(match[2]),
    });
  }
  return links;
}

function getArticleSchema(html, pagePath) {
  const scriptRegex = /<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = scriptRegex.exec(html)) !== null) {
    const data = JSON.parse(match[1]);
    const items = Array.isArray(data) ? data : [data];
    for (const item of items) {
      if (item && item["@type"] === "Article") return item;
    }
  }
  assert.fail(`Expected an application/ld+json Article script on ${pagePath}`);
}

function getAuthorDisplay(html, pagePath) {
  const match = html.match(
    /<span\b[^>]*\baria-hidden=["']true["'][^>]*>([^<]*)<\/span>\s*<div>\s*<p\b[^>]*>([^<]*)<\/p>/i
  );
  assert.ok(match, `Expected an author badge and name block on ${pagePath}`);
  return {
    initial: stripTags(match[1]),
    name: stripTags(match[2]),
  };
}

function runBuild() {
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const build = spawnSync("npm", ["run", "build"], {
      encoding: "utf8",
      maxBuffer: 10 * 1024 * 1024,
      env: { ...process.env },
    });
    if (build.stdout) process.stdout.write(build.stdout);
    if (build.stderr) process.stderr.write(build.stderr);
    const output = `${build.stdout ?? ""}\n${build.stderr ?? ""}`;
    // Next.js 16.4.3 stops the first agent-driven build with SecurityFatalError and asks to retry once.
    const isAgentUpgradeNudge =
      build.status !== 0 &&
      !build.error &&
      output.includes("Error [SecurityFatalError]");
    if (attempt === 1 && isAgentUpgradeNudge) {
      continue;
    }
    return build;
  }
}

before(async () => {
  const build = runBuild();
  assert.equal(build.status, 0, "Expected npm run build to succeed");

  const port = await getFreePort();
  baseUrl = `http://127.0.0.1:${port}`;
  const nextBin = path.resolve("node_modules/next/dist/bin/next");

  serverProcess = spawn(process.execPath, [nextBin, "start", "-H", "127.0.0.1", "-p", String(port)], {
    stdio: "ignore",
    env: { ...process.env },
  });

  try {
    await waitForServer(`${baseUrl}/blog/apso-vs-supabase`, serverProcess);
    for (const post of POSTS) {
      const response = await fetch(`${baseUrl}${post.path}`);
      assert.equal(response.status, 200, `Expected HTTP 200 for ${post.path}`);
      pages.set(post.slug, await response.text());
    }
  } catch (error) {
    await stopServer();
    throw error;
  }
});

after(async () => {
  await stopServer();
});

test("[55.1] show a previous link and a next link on a middle post", () => {
  const links = getPostNavLinks(pages.get("apso-vs-supabase"));
  const previous = links.find((link) => /\bPrevious\b/.test(link.text));
  const next = links.find((link) => /\bNext\b/.test(link.text));

  assert.ok(previous, "Expected a Previous link on /blog/apso-vs-supabase");
  assert.equal(previous.href, "/blog/introducing-apso");
  assert.ok(
    previous.text.includes("Introducing Apso: Agent-Driven Backend Generation"),
    `Unexpected Previous link text: ${previous.text}`
  );

  assert.ok(next, "Expected a Next link on /blog/apso-vs-supabase");
  assert.equal(next.href, "/blog/why-we-built-byoa");
  assert.ok(
    next.text.includes("Why We Built BYOA (Bring Your Own Auth)"),
    `Unexpected Next link text: ${next.text}`
  );
  assert.equal(links.length, 2, "Expected only Previous and Next links in post navigation");
});

test("[55.2] show only a next link on the oldest post", () => {
  const links = getPostNavLinks(pages.get("introducing-apso"));
  const previous = links.find((link) => /\bPrevious\b/.test(link.text));
  const next = links.find((link) => /\bNext\b/.test(link.text));

  assert.equal(previous, undefined, "Expected no Previous link on /blog/introducing-apso");
  assert.ok(next, "Expected a Next link on /blog/introducing-apso");
  assert.equal(next.href, "/blog/apso-vs-supabase");
  assert.ok(
    next.text.includes("Apso vs Supabase: A Different Philosophy on Backend Development"),
    `Unexpected Next link text: ${next.text}`
  );
  assert.equal(links.length, 1, "Expected only one link in post navigation on the oldest post");
});

test("[55.3] show only a previous link on the newest post", () => {
  const links = getPostNavLinks(pages.get("why-we-built-byoa"));
  const previous = links.find((link) => /\bPrevious\b/.test(link.text));
  const next = links.find((link) => /\bNext\b/.test(link.text));

  assert.ok(previous, "Expected a Previous link on /blog/why-we-built-byoa");
  assert.equal(previous.href, "/blog/apso-vs-supabase");
  assert.ok(
    previous.text.includes("Apso vs Supabase: A Different Philosophy on Backend Development"),
    `Unexpected Previous link text: ${previous.text}`
  );
  assert.equal(next, undefined, "Expected no Next link on /blog/why-we-built-byoa");
  assert.equal(links.length, 1, "Expected only one link in post navigation on the newest post");
});

test("[55.4] show the author Matt Cullerton on each blog post", () => {
  for (const post of POSTS) {
    const author = getAuthorDisplay(pages.get(post.slug), post.path);
    assert.equal(author.name, "Matt Cullerton", `Unexpected author name on ${post.path}`);
    assert.equal(author.initial, "M", `Unexpected author initial on ${post.path}`);
  }
});

test("[55.5] put Matt Cullerton in the articleSchema JSON-LD author name", () => {
  for (const post of POSTS) {
    const schema = getArticleSchema(pages.get(post.slug), post.path);
    assert.equal(schema.author?.name, "Matt Cullerton", `Unexpected JSON-LD author.name on ${post.path}`);
  }
});

test("[55.6] show no Apso Team author text on a blog post", () => {
  for (const post of POSTS) {
    const html = pages.get(post.slug);
    assert.equal(html.includes("Apso Team"), false, `Expected no "Apso Team" text on ${post.path}`);
  }
});

test("[55.7] set articleSchema JSON-LD author type to Person on each blog post", () => {
  for (const post of POSTS) {
    const schema = getArticleSchema(pages.get(post.slug), post.path);
    assert.equal(schema.author?.["@type"], "Person", `Unexpected JSON-LD author.@type on ${post.path}`);
  }
});
