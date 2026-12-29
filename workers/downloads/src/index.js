const ORIGIN = "https://apso-downloads-prod.s3.us-east-1.amazonaws.com";
const ALLOWED_PATH = /^\/studio\/[A-Za-z0-9._/-]+$/;

export default {
  async fetch(request) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
    }

    const url = new URL(request.url);
    const pathname = url.pathname;
    if (!ALLOWED_PATH.test(pathname) || pathname.includes("..")) {
      return new Response("Not Found", { status: 404 });
    }

    const forwardHeaders = new Headers();
    for (const h of ["Range", "If-None-Match", "If-Modified-Since"]) {
      const val = request.headers.get(h);
      if (val) forwardHeaders.set(h, val);
    }

    const isVersioned = pathname.startsWith("/studio/v");
    const fetchInit = {
      method: request.method,
      headers: forwardHeaders,
    };
    if (request.method === "GET") {
      fetchInit.cf = { cacheEverything: true, cacheTtl: isVersioned ? 86400 : 300 };
    }
    const upstream = await fetch(`${ORIGIN}${pathname}`, fetchInit);

    if (!upstream.ok && upstream.status !== 206 && upstream.status !== 304) {
      return new Response("Not Found", { status: upstream.status === 403 ? 404 : upstream.status });
    }

    const headers = new Headers();
    for (const h of ["Content-Type", "Content-Length", "Content-Range", "Accept-Ranges", "ETag", "Last-Modified"]) {
      const val = upstream.headers.get(h);
      if (val) headers.set(h, val);
    }
    headers.set("Cache-Control", isVersioned ? "public, max-age=31536000, immutable" : "public, max-age=300");
    if (pathname.endsWith(".dmg")) {
      const name = pathname.split("/").pop();
      headers.set("Content-Type", "application/octet-stream");
      headers.set("Content-Disposition", `attachment; filename="${name}"`);
    } else if (pathname.endsWith(".sha256")) {
      headers.set("Content-Type", "text/plain; charset=utf-8");
    } else if (pathname.endsWith(".json")) {
      headers.set("Content-Type", "application/json; charset=utf-8");
    }

    return new Response(request.method === "HEAD" ? null : upstream.body, {
      status: upstream.status,
      headers,
    });
  },
};
