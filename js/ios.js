const NUM_URL = "104,116,116,112,115,58,47,47,104,100,112,120,106,101,115,102,101,97,119,110,110,116,106,122,116,116,119,106,46,115,117,112,97,98,97,115,101,46,99,111";
const NUM_KEY = "115,98,95,112,117,98,108,105,115,104,97,98,108,101,95,114,80,51,48,67,74,120,118,108,103,115,83,120,65,88,55,51,118,50,68,78,103,95,67,110,48,107,108,119,107,88";

function decodeNums(str) {
  return String.fromCharCode(...str.split(",").map(Number));
}

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers }
  });
}

function jsResponse(code, status = 200, headers = {}) {
  return new Response(code, {
    status,
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers
    }
  });
}

function getCookie(req, name) {
  const m = (req.headers.get("Cookie") || "").match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : null;
}

async function getAccount(env, filter) {
  const base = (env?.SUPABASE_URL || decodeNums(NUM_URL)).replace(/\/+$/, "");
  const key = env?.SUPABASE_KEY || decodeNums(NUM_KEY);
  const r = await fetch(`${base}/rest/v1/accounts?${filter}&limit=1`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` }
  });
  if (!r.ok) return null;
  const rows = await r.json();
  return rows[0] || null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

if (["/js/index.js", "/js/ios.js"].includes(path)) {
      return json({ ok: false, error: "Forbidden" }, 403);
    }

    if (path.endsWith(".js")) {
      const dynamicCode = `console.log("Dynamic JS served for", ${JSON.stringify(path)}, "at", ${JSON.stringify(new Date().toISOString())});\n`;
      return jsResponse(dynamicCode);
    }

    if (path.includes("/v1/settings/") || path.includes("/mobileapi/check-app-version")) {
      return json({ applicationSettings: {}, data: { UpgradeAction: "None" } });
    }

    if ((path === "/v2/login" || path === "/mobileapi/login") && request.method === "POST") {
      const body = await request.json().catch(() => ({}));
      const username = String(body.username || body.cvalue || "").trim();
      const password = String(body.password || "");
      const acc = await getAccount(env, `select=id,username,password&username=eq.${encodeURIComponent(username)}`);
      if (!acc || acc.password !== password) {
        return json({ errors: [{ code: 1, message: "Incorrect username or password." }] }, 403);
      }
      const domain = url.hostname.endsWith(".workers.dev") ? "" : "Domain=.btip.cc.cd; ";
      return json(
        { user: { id: acc.id, name: acc.username, displayName: acc.username }, isBanned: false },
        200,
        { "Set-Cookie": `.ROBLOSECURITY=${encodeURIComponent(acc.username)}; Path=/; ${domain}HttpOnly; Secure; SameSite=None` }
      );
    }

    if (path === "/v1/users/authenticated" || path.includes("/mobileapi/userinfo")) {
      const user = getCookie(request, ".ROBLOSECURITY");
      if (!user) return json({ errors: [{ code: 0, message: "Unauthorized" }] }, 401);
      const acc = await getAccount(env, `select=id,username,robux&username=eq.${encodeURIComponent(user)}`);
      if (!acc) return json({ errors: [{ code: 0, message: "Unauthorized" }] }, 401);
      return json({
        id: acc.id,
        UserID: acc.id,
        name: acc.username,
        UserName: acc.username,
        RobuxBalance: acc.robux ?? 0
      });
    }

    if (env.ASSETS) {
      const assetRes = await env.ASSETS.fetch(request);
      if (assetRes.status !== 404) {
        return assetRes;
      }
    }

    return json({ ok: true, host: url.hostname, path, message: "Unhandled endpoint logged" });
  }
};
