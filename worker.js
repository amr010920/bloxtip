const PROTECTED_JS = new Set([
  "/js/index.js",
  "/js/ios.js"
]);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (PROTECTED_JS.has(url.pathname)) {
      const fetchSite = request.headers.get("Sec-Fetch-Site");
      const referer = request.headers.get("Referer") || "";
      const sameOrigin =
        fetchSite === "same-origin" ||
        referer.startsWith(url.origin + "/");

      if (!sameOrigin) {
        return new Response("Forbidden", { status: 403 });
      }
    }

    if (
      url.pathname.startsWith("/v1/") ||
      url.pathname.startsWith("/v2/") ||
      url.pathname.startsWith("/mobileapi/")
    ) {
      return new Response(JSON.stringify({ ok: true, route: url.pathname }), {
        status: 200,
        headers: { "content-type": "application/json" }
      });
    }

    return env.ASSETS.fetch(request);
  }
};
