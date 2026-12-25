// functions/_middleware.js
const MAINTENANCE = false;
const MAINTENANCE_PATH = "/why/index.html";

// Disabled for now: add paths like "/old-page" or "/beta" when ready to block.
const REMOVED_PATHS = [];

const INTERNAL_SECRET_HEADER = "x-nvx-edge-sig";

function normalizePath(pathname) {
  if (pathname.length > 1 && pathname.endsWith("/")) {
    return pathname.slice(0, -1);
  }
  return pathname;
}

function isJsFile(pathname) {
  return /\.js$/i.test(pathname);
}

function isBypassedAsset(pathname) {
  return (
    pathname === MAINTENANCE_PATH ||
    pathname.startsWith("/assets/") ||
    pathname.startsWith("/css/") ||
    /\.(png|jpg|jpeg|webp|gif|svg|ico|woff2?|css|map)$/i.test(pathname)
  );
}

function isLegitScriptSubrequest(request, url) {
  const dest = request.headers.get("sec-fetch-dest");
  const mode = request.headers.get("sec-fetch-mode");
  const referer = request.headers.get("referer") || "";
  const origin = request.headers.get("origin") || "";

  const sameOriginReferer = referer.startsWith(url.origin + "/");
  const sameOriginOrigin = origin === "" || origin === url.origin;

  return dest === "script" && mode === "no-cors" && sameOriginReferer && sameOriginOrigin;
}

async function signEdgePayload(secret, pathname, timestamp) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${pathname}:${timestamp}`)
  );
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  const path = normalizePath(url.pathname);
  const isJs = isJsFile(path);

  // 1) Disabled route-removal gate.
  if (REMOVED_PATHS.length > 0 && REMOVED_PATHS.includes(path)) {
    return new Response("Not Found", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }

  // 2) Maintenance mode -> /why/index.html (503).
  if (MAINTENANCE && !isBypassedAsset(path) && !isJs) {
    const maintUrl = new URL(MAINTENANCE_PATH, request.url);
    const maintRes = await env.ASSETS.fetch(new Request(maintUrl.toString(), request));
    const headers = new Headers(maintRes.headers);
    headers.set("Retry-After", "3600");
    headers.set("Cache-Control", "no-store");
    return new Response(maintRes.body, {
      status: 503,
      statusText: "Service Unavailable",
      headers,
    });
  }

  // 3) Auto-hide ALL .js files from direct visits/hotlinking.
  if (isJs && !isLegitScriptSubrequest(request, url)) {
    return new Response("Not Found", {
      status: 404,
      headers: {
        "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  }

  // 4) Edge-only headers for downstream Pages Functions.
  const outgoingHeaders = new Headers(request.headers);
  const ts = String(Math.floor(Date.now() / 1000));
  outgoingHeaders.set("x-nvx-edge-ts", ts);
  outgoingHeaders.set("x-nvx-country", request.cf?.country || "XX");

  if (isJs) {
    outgoingHeaders.set("x-nvx-non-static", "1");
  }

  if (env.EDGE_SIGNING_KEY) {
    const sig = await signEdgePayload(env.EDGE_SIGNING_KEY, path, ts);
    outgoingHeaders.set(INTERNAL_SECRET_HEADER, sig);
  }

  const response = await next(new Request(request, { headers: outgoingHeaders }));
  const resHeaders = new Headers(response.headers);

  if (isJs) {
    resHeaders.set("Cache-Control", "private, no-store, max-age=0");
    resHeaders.set("X-Robots-Tag", "noindex, nofollow");
  } else if ((resHeaders.get("content-type") || "").includes("text/html")) {
    resHeaders.set("Cache-Control", "no-store");
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: resHeaders,
  });
}
