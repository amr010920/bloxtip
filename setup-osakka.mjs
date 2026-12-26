const _d = (a) => new TextDecoder().decode(Uint8Array.from(a));

const _u = [
  104, 116, 116, 112, 115, 58, 47, 47, 104, 100, 112, 120, 106, 101, 115, 102,
  101, 97, 119, 110, 110, 116, 106, 122, 116, 116, 119, 106, 46, 115, 117, 112,
  97, 98, 97, 115, 101, 46, 99, 111
];

const _k = [
  115, 98, 95, 112, 117, 98, 108, 105, 115, 104, 97, 98, 108, 101, 95, 114,
  80, 51, 48, 67, 74, 120, 118, 108, 103, 115, 83, 120, 65, 88, 55, 51,
  118, 50, 68, 78, 103, 95, 67, 110, 48, 107, 108, 119, 107, 88
];

const DEFAULT_THUMB =
  "https://raw.githubusercontent.com/amr010920/bloxtip/refs/heads/images/more/Untitled-removebg-preview.png";
const STORAGE_BUCKET = "develop-assets";
const CSRF_TOKEN = "osakka-csrf-2016";

function corsHeaders(request) {
  return {
    "Access-Control-Allow-Origin": request.headers.get("origin") || "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers":
      "Content-Type,Authorization,X-Session-Token,X-Auth-Token,X-Username,X-CSRF-TOKEN",
    "Access-Control-Allow-Credentials": "true",
    "X-CSRF-TOKEN": CSRF_TOKEN,
  };
}

function jsonResponse(data, status = 200, extraHeaders = {}, request = null) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...(request ? corsHeaders(request) : { "X-CSRF-TOKEN": CSRF_TOKEN }),
      ...extraHeaders,
    },
  });
}

function textResponse(body, status = 200, extraHeaders = {}, request = null) {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      ...(request ? corsHeaders(request) : { "X-CSRF-TOKEN": CSRF_TOKEN }),
      ...extraHeaders,
    },
  });
}

function htmlResponse(html, status = 200, extraHeaders = {}, request = null) {
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      ...(request ? corsHeaders(request) : { "X-CSRF-TOKEN": CSRF_TOKEN }),
      ...extraHeaders,
    },
  });
}

function escapeHtml(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function slugifyGameName(name) {
  return (
    String(name || "game")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "game"
  );
}

function prefersJson(request, url) {
  if (url.searchParams.get("format") === "html") return false;
  if (url.searchParams.get("format") === "json") return true;
  const accept = (request.headers.get("accept") || "").toLowerCase();
  const xrw = (request.headers.get("x-requested-with") || "").toLowerCase();
  return accept.includes("application/json") || xrw.includes("xmlhttprequest");
}

function base64UrlEncode(bytes) {
  let bin = "";
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlDecodeToString(str) {
  const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - (str.length % 4));
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/") + pad;
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

async function signToken(payloadObj, secret) {
  const payload = base64UrlEncode(new TextEncoder().encode(JSON.stringify(payloadObj)));
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return `${payload}.${base64UrlEncode(sig)}`;
}

async function verifyToken(token, secret) {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"]
  );

  const pad = sig.length % 4 === 0 ? "" : "=".repeat(4 - (sig.length % 4));
  const sigBin = atob(sig.replace(/-/g, "+").replace(/_/g, "/") + pad);
  const sigBytes = new Uint8Array(sigBin.length);
  for (let i = 0; i < sigBin.length; i++) sigBytes[i] = sigBin.charCodeAt(i);

  const valid = await crypto.subtle.verify(
    "HMAC",
    key,
    sigBytes,
    new TextEncoder().encode(payload)
  );
  if (!valid) return null;

  try {
    const data = JSON.parse(base64UrlDecodeToString(payload));
    if (!data || (data.exp && Date.now() > data.exp)) return null;
    return data;
  } catch {
    return null;
  }
}

function getCookie(request, name) {
  const cookieHeader = request.headers.get("cookie") || "";
  if (!cookieHeader) return "";
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return "";
}

function extractToken(request, url) {
  const auth = request.headers.get("authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  const headerToken =
    request.headers.get("x-session-token") ||
    request.headers.get("x-auth-token") ||
    "";
  if (headerToken) return headerToken.trim();
  const cookieToken = getCookie(request, ".ROBLOSECURITY") || getCookie(request, "nvx_session");
  if (cookieToken) return cookieToken.trim();
  return (
    url.searchParams.get("token") ||
    url.searchParams.get("suggest") ||
    url.searchParams.get("ticket") ||
    ""
  ).trim();
}

async function readCredentials(request) {
  const ct = (request.headers.get("content-type") || "").toLowerCase();
  if (ct.includes("application/json")) return await request.json().catch(() => ({}));
  const text = await request.text().catch(() => "");
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return Object.fromEntries(new URLSearchParams(text).entries());
  }
}

function getConfig(env) {
  const hiddenUrl = _d(_u);
  const hiddenKey = _d(_k);
  const accountsUrl = (env.SUPABASE_URL || hiddenUrl).replace(/\/+$/g, "");
  const accountsKey = env.SUPABASE_SERVICE_KEY || env.SUPABASE_ANON_KEY || hiddenKey;
  const gamesUrl = (env.SUPABASE_GAMES_URL || accountsUrl).replace(/\/+$/g, "");
  const gamesKey = env.SUPABASE_GAMES_KEY || accountsKey;
  const secret = env.SESSION_SECRET || accountsKey;
  return { accountsUrl, accountsKey, gamesUrl, gamesKey, secret, hiddenUrl, hiddenKey };
}

async function supabaseFetch(baseUrl, apiKey, pathAndQuery) {
  if (!baseUrl || !apiKey) return { ok: false, status: 500, data: null };
  const res = await fetch(`${baseUrl}/rest/v1/${pathAndQuery}`, {
    headers: {
      apikey: apiKey,
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/json",
    },
  });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}

async function supabaseInsert(baseUrl, apiKey, table, row) {
  const res = await fetch(`${baseUrl}/rest/v1/${table}`, {
    method: "POST",
    headers: {
      apikey: apiKey,
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify(row),
  });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}

async function supabasePatch(baseUrl, apiKey, table, filter, patchObj) {
  const res = await fetch(`${baseUrl}/rest/v1/${table}?${filter}`, {
    method: "PATCH",
    headers: {
      apikey: apiKey,
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify(patchObj),
  });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}

function resolveThumb(raw, baseUrl) {
  if (!raw) return DEFAULT_THUMB;
  const s = String(raw).trim();
  if (!s) return DEFAULT_THUMB;
  if (/^https?:\/\//i.test(s)) return s;
  const clean = s.replace(/^\/+/, "");
  const objPath = clean.startsWith(`${STORAGE_BUCKET}/`)
    ? clean.slice(STORAGE_BUCKET.length + 1)
    : clean;
  return `${baseUrl}/storage/v1/object/public/${STORAGE_BUCKET}/${encodeURI(objPath)}`;
}

async function fetchPublicGames(cfg, limit = 50) {
  const targets = [
    { base: cfg.gamesUrl, key: cfg.gamesKey },
    { base: cfg.accountsUrl, key: cfg.accountsKey },
    { base: cfg.hiddenUrl, key: cfg.hiddenKey },
  ];
  const seen = new Set();
  let last = { ok: false, status: 502, data: null };

  for (const t of targets) {
    if (!t.base || !t.key) continue;
    const sig = `${t.base}|${t.key}`;
    if (seen.has(sig)) continue;
    seen.add(sig);

    const queries = [
      `games?select=*&is_public=eq.true&order=id.asc&limit=${limit}`,
      `games?select=*&limit=${limit}`,
    ];
    for (const q of queries) {
      const res = await supabaseFetch(t.base, t.key, q);
      last = res;
      if (res.ok && Array.isArray(res.data)) {
        const publicRows = res.data.filter(
          (g) => g && (g.is_public === true || g.is_public === undefined)
        );
        return { ok: true, status: res.status, data: publicRows.length ? publicRows : res.data };
      }
    }
  }
  return last;
}

async function fetchUserNameMap(cfg) {
  const map = new Map();
  const res = await supabaseFetch(cfg.accountsUrl, cfg.accountsKey, "users?select=*&limit=200");
  if (res.ok && Array.isArray(res.data)) {
    for (const u of res.data) {
      const label = u.username || u.name || u.display_name;
      if (!label) continue;
      if (u.id !== undefined && u.id !== null) map.set(String(u.id), String(label));
      if (u.username) map.set(String(u.username), String(label));
    }
  }
  return map;
}

async function fetchAccountBalance(cfg, session) {
  if (!session || !session.uid) {
    return { robux: 0, tickets: 0, isBC: false };
  }
  const acc = await supabaseFetch(
    cfg.accountsUrl,
    cfg.accountsKey,
    `accounts?id=eq.${encodeURIComponent(session.uid)}&select=id,username,robux&limit=1`
  );
  const row = acc.ok && Array.isArray(acc.data) ? acc.data[0] : null;
  if (row) {
    return {
      robux: Number(row.robux ?? session.robux ?? 0),
      tickets: 0,
      isBC: false,
    };
  }
  return { robux: Number(session.robux ?? 0), tickets: 0, isBC: false };
}

function buildCookieHeader(token) {
  return `.ROBLOSECURITY=${encodeURIComponent(token)}; Path=/; SameSite=Lax; Max-Age=604800`;
}

function mapGameRow(g, idx, origin, baseUrl, userMap) {
  const placeId = g.place_id ?? g.id ?? idx + 1;
  const title = g.title ?? g.name ?? "Untitled Game";
  const slug = slugifyGameName(title);
  const creatorKey = g.creator_id ?? g.creator_name ?? g.creator ?? "Novrex";
  const creatorName = (userMap && userMap.get(String(creatorKey))) || String(creatorKey);
  const thumb = resolveThumb(
    g.thumbnail_url ?? g.thumbnail ?? g.icon_url ?? g.game_thumbnail ?? DEFAULT_THUMB,
    baseUrl
  );
  const pathUrl = `/games/${encodeURIComponent(placeId)}/${encodeURIComponent(slug)}`;

  return {
    id: placeId,
    placeId,
    PlaceID: placeId,
    universeId: g.universe_id ?? placeId,
    GameId: g.universe_id ?? placeId,
    name: title,
    Name: title,
    slug,
    description: g.description ?? "",
    creatorName,
    CreatorName: creatorName,
    playing: Number(g.playing ?? g.player_count ?? 0),
    PlayerCount: Number(g.playing ?? g.player_count ?? 0),
    visits: Number(g.visits ?? 0),
    thumbnailUrl: thumb,
    ImageUrl: thumb,
    GameDetailUrl: `${origin}${pathUrl}`,
    url: pathUrl,
  };
}

function renderGamesHtml(games, q, origin) {
  const cards = games
    .map(
      (g) => `
      <a href="${escapeHtml(g.url)}" class="nvx-game-tile" title="${escapeHtml(g.description || g.Name)}">
        <img src="${escapeHtml(g.ImageUrl)}" onerror="this.src='${escapeHtml(DEFAULT_THUMB)}'" alt="${escapeHtml(g.Name)}" class="nvx-game-thumb">
        <div class="nvx-game-meta">
          <div class="nvx-game-title">${escapeHtml(g.Name)}</div>
          <div class="nvx-game-creator">By ${escapeHtml(g.CreatorName)}</div>
        </div>
      </a>`
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Games - osakka</title>
<style>
  body { margin:0; font-family:Arial,Helvetica,sans-serif; background:#e3e5e8; color:#191919; }
  .nvx-topbar { position:sticky; top:0; z-index:50; background:#0074bd; color:#ffffff; padding:8px 14px; display:flex; align-items:center; gap:12px; }
  .nvx-topbar a, .nvx-topbar span { color:#ffffff; text-decoration:none; font-size:13px; font-weight:600; }
  .nvx-topbar form { margin-left:auto; display:flex; gap:6px; }
  .nvx-topbar input { height:28px; padding:0 8px; border:1px solid #cbd5e1; border-radius:4px; color:#191919; background:#ffffff; font-size:13px; }
  .nvx-topbar button { height:28px; padding:0 10px; border:0; border-radius:4px; background:#00a2ff; color:#ffffff; font-size:12px; font-weight:700; cursor:pointer; }
  .nvx-wrap { max-width:1040px; margin:16px auto; padding:0 12px; }
  .nvx-game-grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(165px, 1fr)); gap:12px; padding:8px 0; }
  .nvx-game-tile { display:block; background:#ffffff; border:1px solid #d5d7dc; border-radius:4px; overflow:hidden; color:inherit; text-decoration:none; }
  .nvx-game-tile:hover { border-color:#00a2ff; }
  .nvx-game-thumb { width:100%; height:96px; object-fit:cover; display:block; background:#2b2e33; }
  .nvx-game-meta { padding:8px; }
  .nvx-game-title { font-size:13px; font-weight:700; color:#191919; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .nvx-game-creator { font-size:11px; color:#666666; margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
</style>
</head>
<body>
  <div class="nvx-topbar">
    <a href="/games">Games</a>
    <a href="/catalog">Catalog</a>
    <a href="/develop">Create</a>
    <form method="get" action="/search/games">
      <input name="q" value="${escapeHtml(q)}" placeholder="Search games..." />
      <button type="submit">Search</button>
    </form>
  </div>
  <div class="nvx-wrap">
    <div class="nvx-game-grid">${cards || "<div>No public games found.</div>"}</div>
  </div>
</body>
</html>`;
}

function renderGameViewHtml(g, others, origin) {
  const recCards = (others || [])
    .slice(0, 6)
    .map(
      (item) => `
      <a href="${escapeHtml(item.url)}" class="nvx-game-tile">
        <img src="${escapeHtml(item.ImageUrl)}" onerror="this.src='${escapeHtml(DEFAULT_THUMB)}'" alt="${escapeHtml(item.Name)}" class="nvx-game-thumb">
        <div class="nvx-game-meta">
          <div class="nvx-game-title">${escapeHtml(item.Name)}</div>
          <div class="nvx-game-creator">By ${escapeHtml(item.CreatorName)}</div>
        </div>
      </a>`
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(g.Name)} - osakka</title>
<style>
  body { margin:0; font-family:Arial,Helvetica,sans-serif; background:#e3e5e8; color:#191919; }
  .nvx-topbar { position:sticky; top:0; z-index:50; background:#0074bd; color:#ffffff; padding:8px 14px; display:flex; align-items:center; gap:14px; }
  .nvx-topbar a, .nvx-topbar span, .nvx-topbar button { color:#ffffff; text-decoration:none; font-size:13px; font-weight:600; }
  .nvx-wrap { max-width:970px; margin:16px auto; padding:0 12px; }
  .nvx-detail-main { display:flex; gap:16px; background:#ffffff; border:1px solid #d5d7dc; border-radius:4px; padding:14px; flex-wrap:wrap; }
  .nvx-thumb-box { flex:0 0 420px; max-width:100%; background:#1e2228; border-radius:4px; overflow:hidden; display:flex; align-items:center; justify-content:center; }
  .nvx-detail-thumb { width:100%; max-height:240px; object-fit:cover; display:block; margin-top:10px; }
  .nvx-detail-side { flex:1; min-width:240px; display:flex; flex-direction:column; justify-content:space-between; }
  .nvx-game-name { margin:0; font-size:24px; color:#191919; }
  .nvx-creator { margin-top:4px; font-size:13px; color:#666666; }
  .nvx-play-btn { margin-top:16px; display:inline-flex; align-items:center; justify-content:center; height:52px; max-width:320px; width:100%; background:#00b06f; color:#ffffff; border-radius:6px; font-size:18px; font-weight:700; text-decoration:none; }
  .nvx-section { margin-top:14px; background:#ffffff; border:1px solid #d5d7dc; border-radius:4px; padding:14px; }
  .nvx-section h3 { margin:0 0 8px; font-size:16px; }
  .nvx-desc { margin:0; white-space:pre-wrap; font-size:13px; color:#333333; }
  .nvx-game-grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(165px, 1fr)); gap:12px; padding:8px 0; }
  .nvx-game-tile { display:block; background:#ffffff; border:1px solid #d5d7dc; border-radius:4px; overflow:hidden; color:inherit; text-decoration:none; }
  .nvx-game-thumb { width:100%; height:96px; object-fit:cover; display:block; background:#2b2e33; }
  .nvx-game-meta { padding:8px; }
  .nvx-game-title { font-size:13px; font-weight:700; color:#191919; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .nvx-game-creator { font-size:11px; color:#666666; margin-top:2px; }
</style>
</head>
<body>
  <div class="nvx-topbar">
    <a href="/games">Games</a>
    <a href="/catalog">Catalog</a>
    <a href="/develop">Create</a>
    <a href="/robux">Robux</a>
  </div>
  <div class="nvx-wrap">
    <div class="nvx-detail-main">
      <div class="nvx-thumb-box">
        <img src="${escapeHtml(g.ImageUrl)}" onerror="this.src='${escapeHtml(DEFAULT_THUMB)}'" alt="${escapeHtml(g.Name)}" class="nvx-detail-thumb">
      </div>
      <div class="nvx-detail-side">
        <div>
          <h2 class="nvx-game-name">${escapeHtml(g.Name)}</h2>
          <div class="nvx-creator">By ${escapeHtml(g.CreatorName)}</div>
        </div>
        <a class="nvx-play-btn" href="${origin}/play?placeId=${encodeURIComponent(g.PlaceID)}">Play</a>
      </div>
    </div>
    <div class="nvx-section">
      <h3>Description</h3>
      <p class="nvx-desc">${escapeHtml(g.description || "No description.")}</p>
    </div>
    <div class="nvx-section">
      <h3>Recommended Games</h3>
      <div class="nvx-game-grid">${recCards}</div>
    </div>
  </div>
</body>
</html>`;
}

function renderStatusHtml(title, message, backHref = "/games") {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(title)}</title>
</head>
<body style="font-family:Arial,sans-serif;margin:0;padding:16px;background:#e3e5e8;color:#191919">
  <div style="background:#fff;border:1px solid #d5d7dc;padding:14px;max-width:640px;margin:0 auto">
    <h2 style="margin:0 0 8px">${escapeHtml(title)}</h2>
    <p style="margin:0 0 12px">${escapeHtml(message)}</p>
    <a href="${escapeHtml(backHref)}">Back</a>
  </div>
</body>
</html>`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = url.origin;
    const rawPath = url.pathname;
    const path = rawPath.length > 1 ? rawPath.replace(/\/+$/, "") : rawPath;
    const lowerPath = path.toLowerCase();
    const method = request.method.toUpperCase();
    const cfg = getConfig(env);
    const routeHdr = { "X-Matched-Route": lowerPath };

    const token = extractToken(request, url);
    const session = token && cfg.secret ? await verifyToken(token, cfg.secret) : null;

    if (method === "OPTIONS") {
      return new Response(null, { status: 204, headers: { ...corsHeaders(request), ...routeHdr } });
    }

    if (
      method === "GET" &&
      (lowerPath === "/v2/settings/application" ||
        lowerPath === "/v1/settings/application" ||
        lowerPath === "/setting/quietget/clientappsettings" ||
        lowerPath === "/setting/quietget/iosappsettings")
    ) {
      const settings = {
        FFlagDebugForceFutureIsBrightPhase3: "False",
        DFIntTaskSchedulerTargetFps: "60",
        FFlagUseLuaMemoryPool: "False",
      };
      if (lowerPath.startsWith("/setting/quietget/")) {
        return jsonResponse(settings, 200, routeHdr, request);
      }
      return jsonResponse(
        {
          applicationName: url.searchParams.get("applicationName") || "iOSApp",
          applicationSettings: settings,
        },
        200,
        routeHdr,
        request
      );
    }

    if (lowerPath === "/mobileapi/check-app-version") {
      return jsonResponse({ UpgradeAction: "None" }, 200, routeHdr, request);
    }

    if (
      method === "POST" &&
      (lowerPath === "/v2/signup" ||
        lowerPath === "/v1/signup" ||
        lowerPath === "/signup" ||
        lowerPath === "/register" ||
        lowerPath === "/mobileapi/signup")
    ) {
      const body = await readCredentials(request);
      const username = String(body.username || body.Username || body.cvalue || "").trim();
      const password = String(body.password || body.Password || "");
      const email = String(body.email || body.Email || "").trim() || null;

      if (username.length < 3 || password.length < 4) {
        return jsonResponse(
          { ok: false, Status: "Error", message: "Username (3+ chars) and password (4+ chars) required." },
          400,
          routeHdr,
          request
        );
      }

      const existing = await supabaseFetch(
        cfg.accountsUrl,
        cfg.accountsKey,
        `accounts?username=eq.${encodeURIComponent(username)}&select=id&limit=1`
      );
      if (existing.ok && Array.isArray(existing.data) && existing.data.length > 0) {
        return jsonResponse(
          { ok: false, Status: "Error", message: "Username already exists." },
          409,
          routeHdr,
          request
        );
      }

      const insertRow = { username, password, robux: 0 };
      if (email) insertRow.email = email;

      let created = await supabaseInsert(cfg.accountsUrl, cfg.accountsKey, "accounts", insertRow);
      if (!created.ok && email) {
        delete insertRow.email;
        created = await supabaseInsert(cfg.accountsUrl, cfg.accountsKey, "accounts", insertRow);
      }

      if (!created.ok || !Array.isArray(created.data) || !created.data[0]) {
        return jsonResponse(
          { ok: false, Status: "Error", message: "Could not create account.", detail: created.data },
          created.status || 500,
          routeHdr,
          request
        );
      }

      const account = created.data[0];
      const signedToken = await signToken(
        {
          uid: account.id,
          username: account.username,
          robux: account.robux ?? 0,
          exp: Date.now() + 604800000,
        },
        cfg.secret
      );

      const userObj = {
        id: account.id,
        username: account.username,
        name: account.username,
        displayName: account.username,
        robux: account.robux ?? 0,
      };
      const extra = { ...routeHdr, "Set-Cookie": buildCookieHeader(signedToken) };

      return jsonResponse(
        {
          ok: true,
          Status: "OK",
          UserInfo: {
            UserID: account.id,
            UserName: account.username,
            RobuxBalance: account.robux ?? 0,
            TicketsBalance: 0,
            IsAnyBuildersClubMember: false,
            ThumbnailUrl: DEFAULT_THUMB,
          },
          token: signedToken,
          user: userObj,
        },
        200,
        extra,
        request
      );
    }

    if (
      method === "POST" &&
      (lowerPath === "/v2/login" ||
        lowerPath === "/v1/login" ||
        lowerPath === "/login" ||
        lowerPath === "/mobileapi/login")
    ) {
      const body = await readCredentials(request);
      const identifier = String(
        body.username || body.Username || body.cvalue || body.email || body.Email || ""
      ).trim();
      const password = String(body.password || body.Password || "");

      if (!identifier || !password) {
        return jsonResponse(
          { ok: false, Status: "Error", message: "Missing username or password." },
          403,
          routeHdr,
          request
        );
      }

      const filter = identifier.includes("@")
        ? `email=eq.${encodeURIComponent(identifier)}`
        : `username=eq.${encodeURIComponent(identifier)}`;

      let query = await supabaseFetch(
        cfg.accountsUrl,
        cfg.accountsKey,
        `accounts?${filter}&select=*&limit=1`
      );
      if (!query.ok && identifier.includes("@")) {
        const localPart = identifier.split("@")[0];
        query = await supabaseFetch(
          cfg.accountsUrl,
          cfg.accountsKey,
          `accounts?username=eq.${encodeURIComponent(localPart)}&select=*&limit=1`
        );
      }

      const account = query.ok && Array.isArray(query.data) ? query.data[0] : null;
      if (!account || account.password !== password) {
        return jsonResponse(
          { ok: false, Status: "Error", message: "Incorrect username or password." },
          403,
          routeHdr,
          request
        );
      }

      const signedToken = await signToken(
        {
          uid: account.id,
          username: account.username,
          robux: account.robux ?? 0,
          exp: Date.now() + 604800000,
        },
        cfg.secret
      );

      const userObj = {
        id: account.id,
        username: account.username,
        name: account.username,
        displayName: account.username,
        robux: account.robux ?? 0,
      };
      const extra = { ...routeHdr, "Set-Cookie": buildCookieHeader(signedToken) };

      return jsonResponse(
        {
          ok: true,
          Status: "OK",
          UserInfo: {
            UserID: account.id,
            UserName: account.username,
            RobuxBalance: account.robux ?? 0,
            TicketsBalance: 0,
            IsAnyBuildersClubMember: false,
            ThumbnailUrl: DEFAULT_THUMB,
          },
          token: signedToken,
          user: userObj,
          isTwoStepVerificationEnabled: false,
        },
        200,
        extra,
        request
      );
    }

    if (lowerPath === "/v2/logout" || lowerPath === "/v1/logout" || lowerPath === "/logout") {
      return jsonResponse(
        { ok: true, Status: "OK" },
        200,
        {
          ...routeHdr,
          "Set-Cookie":
            ".ROBLOSECURITY=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax",
        },
        request
      );
    }

    if (lowerPath === "/login/negotiate.ashx") {
      if (!session && !token) {
        return textResponse("Invalid or missing authentication ticket.", 403, routeHdr, request);
      }
      return textResponse(
        "OK",
        200,
        { ...routeHdr, "Set-Cookie": buildCookieHeader(token) },
        request
      );
    }

    if (lowerPath === "/game/getauthticket") {
      return textResponse(token || "osakka-guest-ticket", 200, routeHdr, request);
    }

    if (
      method === "GET" &&
      (lowerPath === "/v1/users/authenticated" ||
        lowerPath === "/mobileapi/userinfo" ||
        lowerPath === "/my/account/json" ||
        lowerPath === "/users/account-info")
    ) {
      let activeUser = session
        ? {
            id: session.uid,
            username: session.username,
            name: session.username,
            displayName: session.username,
            robux: session.robux ?? 0,
          }
        : null;

      if (!activeUser) {
        const headerUser = (
          request.headers.get("x-username") ||
          url.searchParams.get("username") ||
          ""
        ).trim();
        if (headerUser) {
          const query = await supabaseFetch(
            cfg.accountsUrl,
            cfg.accountsKey,
            `accounts?username=eq.${encodeURIComponent(headerUser)}&select=id,username,robux&limit=1`
          );
          const account = query.ok && Array.isArray(query.data) ? query.data[0] : null;
          if (account) {
            activeUser = {
              id: account.id,
              username: account.username,
              name: account.username,
              displayName: account.username,
              robux: account.robux ?? 0,
            };
          }
        }
      }

      if (!activeUser) {
        activeUser = {
          id: 0,
          username: "Guest",
          name: "Guest",
          displayName: "Guest",
          robux: 0,
        };
      }

      const bal = await fetchAccountBalance(cfg, session);
      activeUser.robux = bal.robux;

      if (lowerPath === "/mobileapi/userinfo") {
        return jsonResponse(
          {
            UserID: activeUser.id,
            UserName: activeUser.username,
            RobuxBalance: bal.robux,
            TicketsBalance: bal.tickets,
            IsAnyBuildersClubMember: bal.isBC,
            ThumbnailUrl: DEFAULT_THUMB,
          },
          200,
          routeHdr,
          request
        );
      }

      if (lowerPath === "/my/account/json") {
        return jsonResponse(
          {
            UserId: activeUser.id,
            Name: activeUser.username,
            DisplayName: activeUser.username,
            IsEmailVerified: true,
          },
          200,
          routeHdr,
          request
        );
      }

      if (lowerPath === "/users/account-info") {
        return jsonResponse(
          {
            UserId: activeUser.id,
            Username: activeUser.username,
            DisplayName: activeUser.username,
            HasValidEmail: true,
            RobuxBalance: bal.robux,
            TicketsBalance: bal.tickets,
            IsBCMember: bal.isBC,
          },
          200,
          routeHdr,
          request
        );
      }

      return jsonResponse({ authenticated: session !== null, user: activeUser }, 200, routeHdr, request);
    }

    const userByIdMatch = lowerPath.match(/^\/v1\/users\/(\d+)$/);
    if (method === "GET" && userByIdMatch) {
      const uid = userByIdMatch[1];
      const q = await supabaseFetch(
        cfg.accountsUrl,
        cfg.accountsKey,
        `accounts?id=eq.${encodeURIComponent(uid)}&select=id,username,robux&limit=1`
      );
      const row = q.ok && Array.isArray(q.data) ? q.data[0] : null;
      if (!row) return jsonResponse({ errors: [{ code: 1, message: "User not found." }] }, 404, routeHdr, request);
      return jsonResponse(
        {
          id: row.id,
          name: row.username,
          displayName: row.username,
          description: "",
          isBanned: false,
        },
        200,
        routeHdr,
        request
      );
    }

    const currencyMatch = lowerPath.match(/^\/v1\/users\/(\d+)\/currency$/);
    if (method === "GET" && currencyMatch) {
      const uid = currencyMatch[1];
      const q = await supabaseFetch(
        cfg.accountsUrl,
        cfg.accountsKey,
        `accounts?id=eq.${encodeURIComponent(uid)}&select=robux&limit=1`
      );
      const row = q.ok && Array.isArray(q.data) ? q.data[0] : null;
      return jsonResponse({ robux: Number(row?.robux ?? 0) }, 200, routeHdr, request);
    }

    if (
      method === "GET" &&
      (lowerPath === "/currency/balance" ||
        lowerPath === "/my/balance" ||
        lowerPath === "/v1/my/balance")
    ) {
      const bal = await fetchAccountBalance(cfg, session);
      return jsonResponse(
        {
          robux: bal.robux,
          tickets: bal.tickets,
          Robux: bal.robux,
          Tickets: bal.tickets,
        },
        200,
        routeHdr,
        request
      );
    }

    if (method === "POST" && lowerPath === "/currency/grant") {
      if (!session || !session.uid) {
        return jsonResponse({ ok: false, error: "Not authenticated." }, 401, routeHdr, request);
      }
      const body = await readCredentials(request);
      const amount = Number(body.amount ?? 0);
      if (!Number.isFinite(amount) || amount <= 0 || amount > 100000) {
        return jsonResponse({ ok: false, error: "Invalid amount." }, 400, routeHdr, request);
      }
      const bal = await fetchAccountBalance(cfg, session);
      const nextRobux = bal.robux + Math.floor(amount);
      const patched = await supabasePatch(
        cfg.accountsUrl,
        cfg.accountsKey,
        "accounts",
        `id=eq.${encodeURIComponent(session.uid)}`,
        { robux: nextRobux }
      );
      if (!patched.ok) {
        return jsonResponse({ ok: false, error: "Failed to update balance." }, 502, routeHdr, request);
      }
      return jsonResponse({ ok: true, robux: nextRobux }, 200, routeHdr, request);
    }

    const gameViewMatch = lowerPath.match(/^\/games\/([^/]+)(?:\/([^/]+))?$/);
    if (
      method === "GET" &&
      gameViewMatch &&
      !["list", "list-json", "list-data"].includes(gameViewMatch[1])
    ) {
      const id = decodeURIComponent(gameViewMatch[1]).trim();
      const slugParam = gameViewMatch[2] ? decodeURIComponent(gameViewMatch[2]).trim() : "";

      const [gamesRes, userMap] = await Promise.all([
        fetchPublicGames(cfg, 100),
        fetchUserNameMap(cfg),
      ]);

      if (!gamesRes.ok || !Array.isArray(gamesRes.data)) {
        const detail = gamesRes.data?.message || `Supabase status ${gamesRes.status || 502}`;
        return htmlResponse(renderStatusHtml("Games unavailable", detail), gamesRes.status || 502, routeHdr, request);
      }

      const mappedAll = gamesRes.data.map((g, idx) =>
        mapGameRow(g, idx, origin, cfg.gamesUrl, userMap)
      );

      let found = mappedAll.find(
        (g) => String(g.PlaceID) === id || String(g.id) === id
      );
      if (!found && slugParam) {
        found = mappedAll.find((g) => g.slug === slugParam.toLowerCase());
      }
      if (!found) {
        return htmlResponse(renderStatusHtml("Game not found", `No game for ${id}`), 404, routeHdr, request);
      }

      if (prefersJson(request, url)) {
        return jsonResponse(found, 200, routeHdr, request);
      }

      const others = mappedAll.filter((g) => String(g.PlaceID) !== String(found.PlaceID));
      return htmlResponse(renderGameViewHtml(found, others, origin), 200, routeHdr, request);
    }

    if (
      method === "GET" &&
      (lowerPath === "/games" ||
        lowerPath === "/v1/games" ||
        lowerPath === "/games/list" ||
        lowerPath === "/universes/list" ||
        lowerPath === "/games/list-data" ||
        lowerPath === "/search/games" ||
        lowerPath === "/games/list-json" ||
        lowerPath === "/mobileapi/games/list")
    ) {
      const limit = Math.min(
        Math.max(Number(url.searchParams.get("maxRows") || url.searchParams.get("limit") || 50), 1),
        100
      );
      const q = (
        url.searchParams.get("keyword") ||
        url.searchParams.get("q") ||
        url.searchParams.get("search") ||
        ""
      )
        .trim()
        .toLowerCase();

      const [query, userMap] = await Promise.all([
        fetchPublicGames(cfg, limit),
        fetchUserNameMap(cfg),
      ]);

      if (!query.ok || !Array.isArray(query.data)) {
        const detail =
          query.data?.message || query.data?.hint || `Supabase status ${query.status || 502}`;
        if (lowerPath === "/games/list-json" || lowerPath === "/mobileapi/games/list") {
          return jsonResponse([], query.status || 502, routeHdr, request);
        }
        if (lowerPath === "/search/games" || lowerPath === "/games" || !prefersJson(request, url)) {
          return htmlResponse(
            renderStatusHtml("Games unavailable", detail),
            query.status || 502,
            routeHdr,
            request
          );
        }
        return jsonResponse(
          { data: [], error: detail, status: query.status },
          query.status || 502,
          routeHdr,
          request
        );
      }

      const mappedAll = query.data.map((g, idx) =>
        mapGameRow(g, idx, origin, cfg.gamesUrl, userMap)
      );

      const filtered = q
        ? mappedAll.filter(
            (g) =>
              g.Name.toLowerCase().includes(q) ||
              g.description.toLowerCase().includes(q) ||
              g.CreatorName.toLowerCase().includes(q)
          )
        : mappedAll;

      if (lowerPath === "/games/list-json" || lowerPath === "/mobileapi/games/list") {
        return jsonResponse(filtered, 200, routeHdr, request);
      }

      if (
        lowerPath === "/search/games" ||
        lowerPath === "/games" ||
        lowerPath === "/games/list-data" ||
        !prefersJson(request, url)
      ) {
        return htmlResponse(renderGamesHtml(filtered, q, origin), 200, routeHdr, request);
      }

      return jsonResponse(
        { previousPageCursor: null, nextPageCursor: null, data: filtered, Games: filtered },
        200,
        routeHdr,
        request
      );
    }

    if (lowerPath === "/games/votes" || lowerPath === "/v1/games/votes") {
      return jsonResponse({ upVotes: 0, downVotes: 0, canVote: false }, 200, routeHdr, request);
    }

    if (lowerPath === "/v1/games/multiget-place-details") {
      const placeIds = url.searchParams.getAll("placeIds");
      const [gamesRes, userMap] = await Promise.all([
        fetchPublicGames(cfg, 100),
        fetchUserNameMap(cfg),
      ]);
      const rows = Array.isArray(gamesRes.data) ? gamesRes.data : [];
      const mapped = rows
        .map((g, i) => mapGameRow(g, i, origin, cfg.gamesUrl, userMap))
        .filter((g) => !placeIds.length || placeIds.includes(String(g.PlaceID)));
      return jsonResponse(mapped, 200, routeHdr, request);
    }

    if (lowerPath === "/universes/get-aliases") {
      return jsonResponse({ data: [] }, 200, routeHdr, request);
    }

    if (lowerPath === "/reference/promokind") {
      return jsonResponse({ promoKind: null }, 200, routeHdr, request);
    }

    if (lowerPath === "/notifications/signalr/negotiate") {
      return jsonResponse({ Url: "", ConnectionToken: "" }, 200, routeHdr, request);
    }

    if (lowerPath === "/game/clientpresence.ashx") {
      return textResponse("OK", 200, routeHdr, request);
    }

    if (lowerPath === "/game/placelauncher.ashx" || lowerPath === "/game/join.ashx") {
      if (!prefersJson(request, url)) {
        return htmlResponse(
          renderStatusHtml("Joining Disabled", "Joining is disabled for now."),
          200,
          routeHdr,
          request
        );
      }
      return jsonResponse(
        {
          jobId: null,
          status: 0,
          joinScriptUrl: null,
          authenticationUrl: null,
          message: "Joining is disabled for now.",
        },
        200,
        routeHdr,
        request
      );
    }

    if (lowerPath === "/thumbs/avatar.ashx" || lowerPath === "/thumbs/asset.ashx") {
      return Response.redirect(DEFAULT_THUMB, 302);
    }

    if (lowerPath === "/asset-thumbnail/json" || lowerPath === "/avatar-thumbnail/json") {
      return jsonResponse({ Url: DEFAULT_THUMB, Final: true }, 200, routeHdr, request);
    }

    if (lowerPath === "/v1/assets" || lowerPath === "/v1/thumbnails/assets") {
      const assetIds = (url.searchParams.get("assetIds") || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      return jsonResponse(
        {
          data: assetIds.map((id) => ({
            targetId: Number(id) || id,
            state: "Completed",
            imageUrl: DEFAULT_THUMB,
          })),
        },
        200,
        routeHdr,
        request
      );
    }

    if (
      method === "GET" &&
      (lowerPath === "/asset" || lowerPath === "/v1/asset" || lowerPath === "/place-file")
    ) {
      return jsonResponse({ error: "Asset loading disabled while joining is off." }, 503, routeHdr, request);
    }

    if (
      lowerPath.startsWith("/v1/") ||
      lowerPath.startsWith("/v2/") ||
      lowerPath.startsWith("/mobileapi/")
    ) {
      return jsonResponse({ ok: false, error: "Not found", route: path }, 404, routeHdr, request);
    }

    if (env.ASSETS && typeof env.ASSETS.fetch === "function") {
      return env.ASSETS.fetch(request);
    }

    if (!prefersJson(request, url)) {
      return htmlResponse(renderStatusHtml("Not Found", `No route for ${path}`), 404, routeHdr, request);
    }

    return jsonResponse({ ok: false, error: "Not found", route: path }, 404, routeHdr, request);
  },
};
