const _d = (a) => new TextDecoder().decode(Uint8Array.from(a));

const _u = [
  104, 116, 116, 112, 115, 58, 47, 47, 104, 100, 112, 120, 106, 101, 115, 102,
  101, 97, 119, 110, 110, 116, 106, 122, 116, 116, 119, 106, 46, 115, 117, 112,
  97, 98, 97, 115, 101, 46, 99, 111, 109
];

const _k = [
  115, 98, 95, 112, 117, 98, 108, 105, 115, 104, 97, 98, 108, 101, 95, 114,
  80, 51, 48, 67, 74, 120, 118, 108, 103, 115, 83, 120, 65, 88, 55, 51,
  118, 50, 68, 78, 103, 95, 67, 110, 48, 107, 108, 119, 107, 88
];

const LOGO_URL =
  "https://raw.githubusercontent.com/amr010920/novrex/refs/heads/da-website/N-11-22-2026%20(1).png";
const DEFAULT_THUMB =
  "https://raw.githubusercontent.com/amr010920/bloxtip/refs/heads/images/more/Untitled-removebg-preview.png";
const STORAGE_BUCKET = "develop-assets";
const CSRF_TOKEN = "osakka-csrf-2016";

function corsHeaders(request) {
  return {
    "Access-Control-Allow-Origin": request.headers.get("origin") || "*",
    "Access-Control-Allow-Methods": "GET,POST,PATCH,OPTIONS",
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
  for (const part of cookieHeader.split(";")) {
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
  const serverIp = env.GAME_SERVER_IP || "127.0.0.1";
  const serverPort = Number(env.GAME_SERVER_PORT || 53640);
  return {
    accountsUrl,
    accountsKey,
    gamesUrl,
    gamesKey,
    secret,
    hiddenUrl,
    hiddenKey,
    serverIp,
    serverPort,
  };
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

    for (const q of [
      `games?select=*&is_public=eq.true&order=id.asc&limit=${limit}`,
      `games?select=*&limit=${limit}`,
    ]) {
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
  const res = await supabaseFetch(cfg.accountsUrl, cfg.accountsKey, "accounts?select=id,username&limit=200");
  if (res.ok && Array.isArray(res.data)) {
    for (const u of res.data) {
      if (!u.username) continue;
      if (u.id !== undefined && u.id !== null) map.set(String(u.id), String(u.username));
      map.set(String(u.username), String(u.username));
    }
  }
  return map;
}

async function fetchAccountBalance(cfg, session) {
  if (!session || !session.uid) return { robux: 0, tickets: 0, isBC: false };
  const acc = await supabaseFetch(
    cfg.accountsUrl,
    cfg.accountsKey,
    `accounts?id=eq.${encodeURIComponent(session.uid)}&select=id,username,robux&limit=1`
  );
  const row = acc.ok && Array.isArray(acc.data) ? acc.data[0] : null;
  return { robux: Number(row?.robux ?? session.robux ?? 0), tickets: 0, isBC: false };
}

function buildCookieHeader(token) {
  return `.ROBLOSECURITY=${encodeURIComponent(token)}; Path=/; SameSite=Lax; Max-Age=604800`;
}

function mapGameRow(g, idx, origin, baseUrl, userMap) {
  const placeId = g.place_id ?? g.id ?? idx + 1;
  const title = g.title ?? g.name ?? "Untitled Game";
  const slug = slugifyGameName(title);
  const creatorKey = g.creator_id ?? g.creator_name ?? g.creator ?? "osakka";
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

function renderTopbar(activeUser, q = "") {
  const userChip = activeUser && activeUser.id
    ? `<span class="nvx-session-pill">${escapeHtml(activeUser.username)}</span>`
    : `<a href="/login" class="nvx-auth-link-btn">Log In</a><a href="/signup" class="nvx-auth-link-btn">Sign Up</a>`;

  return `
  <div id="header" class="navbar-fixed-top rbx-header" role="navigation">
    <div class="nvx-topbar-inner">
      <a class="nvx-brand" href="/games">
        <img src="${LOGO_URL}" alt="osakka" class="nvx-logo-img">
      </a>
      <nav class="nvx-nav-links">
        <a href="/games">Games</a>
        <a href="/catalog">Catalog</a>
        <a href="/develop">Create</a>
        <a href="/robux">Currency</a>
      </nav>
      <form class="nvx-search-form" method="get" action="/search/games">
        <input name="q" value="${escapeHtml(q)}" placeholder="Search" maxlength="120" autocomplete="off">
        <button type="submit">Search</button>
      </form>
      <div class="nvx-nav-session">${userChip}</div>
    </div>
  </div>`;
}

const SHARED_NVX_CSS = `
  body { margin:0; font-family:Arial,Helvetica,sans-serif; background:#e3e5e8; color:#191919; padding-top:46px; }
  .rbx-header { position:fixed; top:0; left:0; right:0; z-index:1000; height:40px; background:#0074bd; border-bottom:1px solid #005d98; }
  .nvx-topbar-inner { max-width:1180px; height:100%; margin:0 auto; padding:0 12px; display:flex; align-items:center; gap:14px; }
  .nvx-brand { display:inline-flex; align-items:center; text-decoration:none; }
  .nvx-logo-img { height:26px; width:auto; display:block; }
  .nvx-nav-links { display:flex; align-items:center; gap:14px; }
  .nvx-nav-links a { color:#ffffff; text-decoration:none; font-size:13px; font-weight:700; }
  .nvx-search-form { margin-left:auto; display:flex; align-items:center; gap:6px; }
  .nvx-search-form input { height:26px; width:170px; padding:0 8px; border:1px solid #cbd5e1; border-radius:4px; background:#ffffff; color:#191919; font-size:12px; }
  .nvx-search-form button { height:26px; padding:0 10px; border:1px solid rgba(255,255,255,0.35); border-radius:4px; background:rgba(255,255,255,0.16); color:#ffffff; font-size:12px; font-weight:700; cursor:pointer; }
  .nvx-nav-session { display:inline-flex; align-items:center; gap:8px; }
  .nvx-session-pill { background:rgba(0,162,255,0.28); border:1px solid #7dd3fc; color:#ffffff; padding:3px 8px; border-radius:4px; font-size:12px; font-weight:700; }
  .nvx-auth-link-btn { color:#ffffff; font-size:12px; font-weight:600; padding:3px 8px; border-radius:4px; border:1px solid rgba(255,255,255,0.35); text-decoration:none; }
  .nvx-game-grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(165px, 1fr)); gap:12px; padding:8px 0; }
  .nvx-game-tile { display:block; background:#ffffff; border:1px solid #d5d7dc; border-radius:4px; overflow:hidden; color:inherit; text-decoration:none; }
  .nvx-game-tile:hover { border-color:#00a2ff; }
  .nvx-game-thumb { width:100%; height:96px; object-fit:cover; display:block; background:#2b2e33; }
  .nvx-game-meta { padding:8px; }
  .nvx-game-title { font-size:13px; font-weight:700; color:#191919; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .nvx-game-creator { font-size:11px; color:#666666; margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
`;

function renderGamesHtml(games, q, activeUser) {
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
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=0" />
<title>Games - osakka</title>
<link href="${LOGO_URL}" rel="icon">
<style>
${SHARED_NVX_CSS}
  .nvx-wrap { max-width:1040px; margin:12px auto; padding:0 12px; }
  .nvx-page-title { margin:0 0 10px; font-size:24px; font-weight:700; color:#191919; }
  .nvx-panel { background:#ffffff; border:1px solid #d5d7dc; border-radius:4px; padding:12px; }
  .nvx-panel h3 { margin:0 0 8px; font-size:16px; color:#191919; }
  .nvx-empty-note { padding:10px 4px; font-size:13px; color:#666666; }
</style>
</head>
<body>
  ${renderTopbar(activeUser, q)}
  <div class="nvx-wrap">
    <h1 class="nvx-page-title">Games</h1>
    <div class="nvx-panel">
      <h3>${q ? `Results for "${escapeHtml(q)}"` : "All Games"}</h3>
      <div class="nvx-game-grid">${cards || '<div class="nvx-empty-note">No public games found.</div>'}</div>
    </div>
  </div>
</body>
</html>`;
}

function renderGameViewHtml(g, others, origin, activeUser) {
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
<link href="${LOGO_URL}" rel="icon">
<style>
${SHARED_NVX_CSS}
  .nvx-wrap { max-width:970px; margin:12px auto; padding:0 12px; }
  .nvx-detail-main { display:flex; gap:16px; background:#ffffff; border:1px solid #d5d7dc; border-radius:4px; padding:14px; flex-wrap:wrap; }
  .nvx-thumb-box { flex:0 0 420px; max-width:100%; background:#1e2228; border-radius:4px; overflow:hidden; display:flex; align-items:flex-start; justify-content:center; padding-top:10px; }
  .nvx-detail-thumb { width:100%; max-height:230px; object-fit:cover; display:block; margin-top:10px; }
  .nvx-detail-side { flex:1; min-width:240px; display:flex; flex-direction:column; justify-content:space-between; }
  .nvx-game-name { margin:0; font-size:24px; color:#191919; }
  .nvx-creator { margin-top:4px; font-size:13px; color:#666666; }
  .nvx-play-btn { margin-top:16px; display:inline-flex; align-items:center; justify-content:center; height:54px; max-width:340px; width:100%; background:#00b06f; border:1px solid #009960; color:#ffffff; border-radius:6px; font-size:19px; font-weight:700; text-decoration:none; }
  .nvx-section { margin-top:14px; background:#ffffff; border:1px solid #d5d7dc; border-radius:4px; padding:14px; }
  .nvx-section h3 { margin:0 0 8px; font-size:16px; color:#191919; }
  .nvx-desc { margin:0; white-space:pre-wrap; font-size:13px; color:#333333; }
</style>
</head>
<body>
  ${renderTopbar(activeUser, "")}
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
        <a class="nvx-play-btn" href="${origin}/game/placelauncher.ashx?placeId=${encodeURIComponent(g.PlaceID)}">Play</a>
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

function renderStatusHtml(title, message, activeUser, backHref = "/games") {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(title)} - osakka</title>
<style>
${SHARED_NVX_CSS}
  .nvx-box { max-width:640px; margin:20px auto; background:#ffffff; border:1px solid #d5d7dc; border-radius:4px; padding:16px; }
</style>
</head>
<body>
  ${renderTopbar(activeUser, "")}
  <div class="nvx-box">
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
    const activeUser = session
      ? { id: session.uid, username: session.username, robux: session.robux ?? 0 }
      : { id: 0, username: "Guest", robux: 0 };

    if (method === "OPTIONS") {
      return new Response(null, { status: 204, headers: { ...corsHeaders(request), ...routeHdr } });
    }

    if (
      method === "GET" &&
      (lowerPath === "/setting/quietget/iosappsettings" ||
        lowerPath === "/setting/quietget/clientappsettings" ||
        lowerPath === "/v2/settings/application" ||
        lowerPath === "/v1/settings/application")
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

    if (lowerPath === "/mobileapi/device-token" || lowerPath === "/v1/push-notifications/set-device-token") {
      return jsonResponse({ success: true }, 200, routeHdr, request);
    }

    if (
      method === "POST" &&
      (lowerPath === "/mobileapi/signup" ||
        lowerPath === "/v2/signup" ||
        lowerPath === "/v1/signup" ||
        lowerPath === "/signup" ||
        lowerPath === "/register")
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
          { ok: false, Status: "Error", message: "Could not create account." },
          created.status || 500,
          routeHdr,
          request
        );
      }

      const account = created.data[0];
      const signedToken = await signToken(
        { uid: account.id, username: account.username, robux: account.robux ?? 0, exp: Date.now() + 604800000 },
        cfg.secret
      );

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
          user: { id: account.id, username: account.username, robux: account.robux ?? 0 },
        },
        200,
        { ...routeHdr, "Set-Cookie": buildCookieHeader(signedToken) },
        request
      );
    }

    if (
      method === "POST" &&
      (lowerPath === "/mobileapi/login" ||
        lowerPath === "/v2/login" ||
        lowerPath === "/v1/login" ||
        lowerPath === "/login")
    ) {
      const body = await readCredentials(request);
      const identifier = String(
        body.username || body.Username || body.cvalue || body.email || body.Email || ""
      ).trim();
      const password = String(body.password || body.Password || "");

      if (!identifier || !password) {
        return jsonResponse({ ok: false, Status: "Error", message: "Missing credentials." }, 403, routeHdr, request);
      }

      const filter = identifier.includes("@")
        ? `email=eq.${encodeURIComponent(identifier)}`
        : `username=eq.${encodeURIComponent(identifier)}`;

      let query = await supabaseFetch(cfg.accountsUrl, cfg.accountsKey, `accounts?${filter}&select=*&limit=1`);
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
        return jsonResponse({ ok: false, Status: "Error", message: "Invalid login." }, 403, routeHdr, request);
      }

      const signedToken = await signToken(
        { uid: account.id, username: account.username, robux: account.robux ?? 0, exp: Date.now() + 604800000 },
        cfg.secret
      );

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
          user: { id: account.id, username: account.username, robux: account.robux ?? 0 },
          isTwoStepVerificationEnabled: false,
        },
        200,
        { ...routeHdr, "Set-Cookie": buildCookieHeader(signedToken) },
        request
      );
    }

    if (lowerPath === "/login/negotiate.ashx") {
      if (!session) {
        return textResponse("Invalid or missing authentication ticket.", 403, routeHdr, request);
      }
      return textResponse("OK", 200, { ...routeHdr, "Set-Cookie": buildCookieHeader(token) }, request);
    }

    if (lowerPath === "/game/getauthticket") {
      return textResponse(session ? token : "osakka-guest-ticket", 200, routeHdr, request);
    }

    if (lowerPath === "/game/visit.ashx" || lowerPath === "/game/presence.ashx") {
      return jsonResponse({ status: "OK", userId: activeUser.id }, 200, routeHdr, request);
    }

    if (lowerPath === "/game/placelauncher.ashx") {
      const placeId = url.searchParams.get("placeId") || "1";
      const payload = {
        jobId: `osakka-job-${placeId}`,
        status: 2,
        joinScriptUrl: `${origin}/game/join.ashx?placeId=${encodeURIComponent(placeId)}&userId=${encodeURIComponent(activeUser.id)}`,
        authenticationUrl: `${origin}/login/negotiate.ashx`,
        authenticationTicket: session ? token : "guest",
        message: "Loading",
      };
      return jsonResponse(payload, 200, routeHdr, request);
    }

    if (lowerPath === "/game/join.ashx") {
      const placeId = Number(url.searchParams.get("placeId") || 1);
      const script = {
        ClientPort: 0,
        MachineAddress: cfg.serverIp,
        ServerPort: cfg.serverPort,
        PingUrl: "",
        PingInterval: 20,
        UserName: activeUser.username,
        SeleniumMode: false,
        UserId: activeUser.id,
        SuperSafeChat: false,
        CharacterAppearance: `${origin}/v1/avatar-fetch?userId=${encodeURIComponent(activeUser.id)}`,
        ClientTicket: session ? token : "",
        GameId: placeId,
        PlaceId: placeId,
        BaseUrl: `${origin}/`,
        ChatStyle: "ClassicAndBubble",
        AccountAge: 365,
        MembershipType: "None",
        IsRobloxPlace: false,
      };
      return jsonResponse(script, 200, routeHdr, request);
    }

    if (lowerPath === "/v1/avatar-fetch") {
      return jsonResponse(
        {
          resolvedAvatarType: "R6",
          equippedGear: [],
          backpackGear: [],
          assetIds: [],
          bodyColors: {
            headColorId: 24,
            torsoColorId: 23,
            rightArmColorId: 24,
            leftArmColorId: 24,
            rightLegColorId: 119,
            leftLegColorId: 119,
          },
          scales: { height: 1, width: 1, head: 1, depth: 1, proportion: 0, bodyType: 0 },
        },
        200,
        routeHdr,
        request
      );
    }

    if (lowerPath === "/thumbs/avatar.ashx") {
      return Response.redirect(DEFAULT_THUMB, 302);
    }

    if (lowerPath === "/asset") {
      const assetId = url.searchParams.get("id") || "";
      if (!assetId) return textResponse("Missing id", 400, routeHdr, request);
      const objUrl = `${cfg.accountsUrl}/storage/v1/object/public/${STORAGE_BUCKET}/${encodeURIComponent(assetId)}`;
      return Response.redirect(objUrl, 302);
    }

    const friendsMatch = lowerPath.match(/^\/v1\/users\/(\d+)\/friends$/);
    if (method === "GET" && friendsMatch) {
      return jsonResponse({ data: [] }, 200, routeHdr, request);
    }

    if (
      method === "GET" &&
      (lowerPath === "/mobileapi/userinfo" ||
        lowerPath === "/users/account-info" ||
        lowerPath === "/my/account/json" ||
        lowerPath === "/v1/users/authenticated")
    ) {
      const bal = await fetchAccountBalance(cfg, session);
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
      if (lowerPath === "/my/account/json") {
        return jsonResponse(
          { UserId: activeUser.id, Name: activeUser.username, DisplayName: activeUser.username, IsEmailVerified: true },
          200,
          routeHdr,
          request
        );
      }
      return jsonResponse({ authenticated: session !== null, user: { ...activeUser, robux: bal.robux } }, 200, routeHdr, request);
    }

    const currencyMatch = lowerPath.match(/^\/v1\/users\/(\d+)\/currency$/);
    if (method === "GET" && currencyMatch) {
      const q = await supabaseFetch(
        cfg.accountsUrl,
        cfg.accountsKey,
        `accounts?id=eq.${encodeURIComponent(currencyMatch[1])}&select=robux&limit=1`
      );
      const row = q.ok && Array.isArray(q.data) ? q.data[0] : null;
      return jsonResponse({ robux: Number(row?.robux ?? 0) }, 200, routeHdr, request);
    }

    if (method === "GET" && (lowerPath === "/currency/balance" || lowerPath === "/my/balance")) {
      const bal = await fetchAccountBalance(cfg, session);
      return jsonResponse({ robux: bal.robux, tickets: bal.tickets, Robux: bal.robux, Tickets: bal.tickets }, 200, routeHdr, request);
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

    if (
      method === "GET" &&
      (lowerPath === "/games" ||
        lowerPath === "/games/list-json" ||
        lowerPath === "/games/list-data" ||
        lowerPath === "/search/games")
    ) {
      const q = (url.searchParams.get("q") || url.searchParams.get("keyword") || "").trim().toLowerCase();
      const [gamesRes, userMap] = await Promise.all([fetchPublicGames(cfg, 100), fetchUserNameMap(cfg)]);
      const rows = gamesRes.ok && Array.isArray(gamesRes.data) ? gamesRes.data : [];
      const mapped = rows
        .map((g, i) => mapGameRow(g, i, origin, cfg.gamesUrl, userMap))
        .filter((g) => !q || g.Name.toLowerCase().includes(q) || g.CreatorName.toLowerCase().includes(q));

      if (lowerPath === "/games/list-json" || lowerPath === "/games/list-data" || prefersJson(request, url)) {
        return jsonResponse({ games: mapped, Games: mapped }, 200, routeHdr, request);
      }
      return htmlResponse(renderGamesHtml(mapped, q, activeUser), 200, routeHdr, request);
    }

    const gameViewMatch = lowerPath.match(/^\/games\/([^/]+)(?:\/([^/]+))?$/);
    if (
      method === "GET" &&
      gameViewMatch &&
      !["list", "list-json", "list-data"].includes(gameViewMatch[1])
    ) {
      const id = decodeURIComponent(gameViewMatch[1]).trim();
      const slugParam = gameViewMatch[2] ? decodeURIComponent(gameViewMatch[2]).trim() : "";

      const [gamesRes, userMap] = await Promise.all([fetchPublicGames(cfg, 100), fetchUserNameMap(cfg)]);
      if (!gamesRes.ok || !Array.isArray(gamesRes.data)) {
        return htmlResponse(
          renderStatusHtml("Unavailable", "Could not load games from Supabase.", activeUser),
          502,
          routeHdr,
          request
        );
      }

      const mapped = gamesRes.data.map((g, i) => mapGameRow(g, i, origin, cfg.gamesUrl, userMap));
      const found =
        mapped.find((g) => String(g.placeId) === id || String(g.id) === id || g.slug === id) ||
        (slugParam ? mapped.find((g) => g.slug === slugParam) : null);

      if (!found) {
        return htmlResponse(renderStatusHtml("Not Found", "Game not found.", activeUser), 404, routeHdr, request);
      }

      if (prefersJson(request, url)) {
        return jsonResponse({ game: found }, 200, routeHdr, request);
      }

      const others = mapped.filter((g) => String(g.placeId) !== String(found.placeId));
      return htmlResponse(renderGameViewHtml(found, others, origin, activeUser), 200, routeHdr, request);
    }

    return jsonResponse({ error: "Not found", path: lowerPath }, 404, routeHdr, request);
  },
};
