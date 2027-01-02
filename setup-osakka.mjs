import forbidden from "./hide.json";

const clean = (p) =>
  decodeURIComponent(p).toLowerCase().replace(/\\/g, "/").replace(/\/+/g, "/")
    .replace(/\.html$/, "").replace(/\/$/, "");

function isForbidden(pathname) {
  let path;
  try { path = clean(pathname); } catch { return true; }
  return forbidden.some((f) =>
    f.endsWith("/") ? (path + "/").startsWith(clean(f) + "/") : path === clean(f));
}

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

const LOGO_URL =
  "https://raw.githubusercontent.com/amr010920/bloxtip/refs/heads/images/more/Untitled-removebg-preview.png";
const DEFAULT_THUMB = LOGO_URL;
const STORAGE_BUCKET = "develop-assets";
const CSRF_TOKEN = "osaka-csrf-2016";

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

function redirectResponse(location, extraHeaders = {}, request = null) {
  return new Response(null, {
    status: 302,
    headers: {
      Location: location,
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

function normalizeKey(v) {
  return String(v ?? "").trim().toLowerCase();
}

function prefersJson(request, url) {
  if (url.searchParams.get("format") === "json") return true;
  if (url.searchParams.get("format") === "html") return false;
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
  const gamesTable = env.SUPABASE_GAMES_TABLE || "games";
  const accountsTable = env.SUPABASE_ACCOUNTS_TABLE || "accounts";
  const secret = env.SESSION_SECRET || accountsKey;
  const serverIp = env.GAME_SERVER_IP || "127.0.0.1";
  const serverPort = Number(env.GAME_SERVER_PORT || 53640);
  return {
    accountsUrl,
    accountsKey,
    gamesUrl,
    gamesKey,
    gamesTable,
    accountsTable,
    secret,
    hiddenUrl,
    hiddenKey,
    serverIp,
    serverPort,
  };
}

async function supabaseQuery(baseUrl, apiKey, pathAndQuery, method = "GET", body = null, prefer = "return=representation") {
  if (!baseUrl || !apiKey) return { ok: false, status: 500, data: null };
  const headers = {
    apikey: apiKey,
    Authorization: `Bearer ${apiKey}`,
    Accept: "application/json",
  };
  if (body !== null) {
    headers["Content-Type"] = "application/json";
    headers.Prefer = prefer;
  }
  const res = await fetch(`${baseUrl}/rest/v1/${pathAndQuery}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}

async function supabaseFetch(baseUrl, apiKey, pathAndQuery) {
  return supabaseQuery(baseUrl, apiKey, pathAndQuery, "GET");
}

async function supabaseInsert(baseUrl, apiKey, table, row) {
  return supabaseQuery(baseUrl, apiKey, table, "POST", row);
}

async function supabasePatch(baseUrl, apiKey, table, filter, patchObj) {
  return supabaseQuery(baseUrl, apiKey, `${table}?${filter}`, "PATCH", patchObj);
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

async function fetchPublicGames(cfg, limit = 100) {
  const targets = [
    { base: cfg.gamesUrl, key: cfg.gamesKey, table: cfg.gamesTable },
    { base: cfg.accountsUrl, key: cfg.accountsKey, table: "games" },
    { base: cfg.hiddenUrl, key: cfg.hiddenKey, table: "games" },
  ];
  const seen = new Set();

  for (const t of targets) {
    if (!t.base || !t.key) continue;
    const sig = `${t.base}|${t.key}|${t.table}`;
    if (seen.has(sig)) continue;
    seen.add(sig);

    const res = await supabaseFetch(t.base, t.key, `${t.table}?select=*&order=id.asc&limit=${limit}`);
    if (res.ok && Array.isArray(res.data)) {
      return { ok: true, status: 200, data: res.data, baseUrl: t.base };
    }
  }
  return { ok: false, status: 502, data: [], baseUrl: cfg.gamesUrl };
}

async function fetchGameDirect(cfg, id) {
  const cleanId = String(id || "").trim();
  if (!cleanId || !/^-?\d+$/.test(cleanId)) return null;
  const encoded = encodeURIComponent(cleanId);

  const targets = [
    { base: cfg.gamesUrl, key: cfg.gamesKey, table: cfg.gamesTable },
    { base: cfg.accountsUrl, key: cfg.accountsKey, table: "games" },
    { base: cfg.hiddenUrl, key: cfg.hiddenKey, table: "games" },
  ];

  for (const t of targets) {
    if (!t.base || !t.key) continue;
    const res = await supabaseFetch(t.base, t.key, `${t.table}?select=*&id=eq.${encoded}&limit=1`);
    if (res.ok && Array.isArray(res.data) && res.data[0]) {
      return { row: res.data[0], baseUrl: t.base };
    }
  }
  return null;
}

async function fetchUserNameMap(cfg) {
  const map = new Map();
  const res = await supabaseFetch(
    cfg.accountsUrl,
    cfg.accountsKey,
    `${cfg.accountsTable}?select=id,username&limit=250`
  );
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
    `${cfg.accountsTable}?id=eq.${encodeURIComponent(session.uid)}&select=id,username,robux&limit=1`
  );
  const row = acc.ok && Array.isArray(acc.data) ? acc.data[0] : null;
  return { robux: Number(row?.robux ?? session.robux ?? 0), tickets: 0, isBC: false };
}

function buildCookieHeader(token) {
  return `.ROBLOSECURITY=${encodeURIComponent(token)}; Path=/; SameSite=Lax; Max-Age=604800`;
}

function formatDateLabel(raw) {
  if (!raw) return "N/A";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw);
  return `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;
}

function mapGameRow(g, idx, origin, baseUrl, userMap) {
  const placeId = g.id ?? idx + 1;
  const title = g.title ?? "Untitled Game";
  const slug = slugifyGameName(title);
  const creatorKey = g.creator ?? g.creator_name ?? "osaka";
  const creatorName =
    g.creator_name ||
    (userMap && userMap.get(String(creatorKey))) ||
    String(creatorKey);
  const thumb = resolveThumb(g.thumbnail_url, baseUrl);
  const pathUrl = `/games/${encodeURIComponent(placeId)}/${encodeURIComponent(slug)}`;

  return {
    exists: true,
    id: placeId,
    placeId,
    PlaceID: placeId,
    universeId: placeId,
    GameId: placeId,
    name: title,
    Name: title,
    slug,
    description: g.description ?? "",
    creatorId: creatorKey,
    creatorName,
    CreatorName: creatorName,
    playing: 0,
    PlayerCount: 0,
    favorites: 0,
    votes: Number(g.votes ?? 0),
    visits: Number(g.visits ?? 0),
    version: g.version ?? "",
    year: g.year ?? null,
    fileUrl: g.file_url ?? "",
    placeUrl: g.place_url ?? "",
    xml: g.xml ?? "",
    maxPlayers: 12,
    createdAt: formatDateLabel(g.created_at),
    updatedAt: formatDateLabel(g.created_at),
    thumbnailUrl: thumb,
    ImageUrl: thumb,
    GameDetailUrl: `${origin}/game?id=${encodeURIComponent(placeId)}`,
    RedirectUrl: `${origin}${pathUrl}`,
    playUrl: `${origin}/play?id=${encodeURIComponent(placeId)}`,
    url: pathUrl,
  };
}

function findGameByIdOrSlug(mapped, id, slugParam = "") {
  const cleanId = normalizeKey(id);
  const cleanSlug = normalizeKey(slugParam);
  if (!cleanId && !cleanSlug) return null;

  const byId = mapped.find(
    (g) =>
      normalizeKey(g.placeId) === cleanId ||
      normalizeKey(g.id) === cleanId ||
      normalizeKey(g.slug) === cleanId
  );
  if (byId) return byId;

  if (cleanSlug) {
    return mapped.find((g) => normalizeKey(g.slug) === cleanSlug) || null;
  }
  return null;
}

function renderGamePageHtml(game, others, origin, activeUser, isFound = true) {
  const recItems = (others || []).slice(0, 6);
  const recHtml = recItems
    .map(
      (item) => `<li class="list-item game-card game-tile"><div class="game-card-container"><a href="${escapeHtml(item.url)}" class="game-card-link"><div class="game-card-thumb-container"><img class="game-card-thumb" src="${escapeHtml(item.ImageUrl)}" alt="${escapeHtml(item.Name)}"></div><div class="game-card-name game-name-title">${escapeHtml(item.Name)}</div><div class="game-card-info"><span class="info-label icon-votes-gray"></span> <span class="info-label vote-percentage-label">${escapeHtml(item.votes ?? 0)}</span> <span class="info-label icon-playing-counts-gray"></span> <span class="info-label playing-counts-label">${escapeHtml(item.visits ?? 0)}</span></div></a></div></li>`
    )
    .join("");

  const authNav =
    activeUser && activeUser.id
      ? `<li class="signup-button-container"><a id="sign-up-button" class="rbx-navbar-signup nav-menu-title signup-button" href="/users/${encodeURIComponent(activeUser.id)}/profile">${escapeHtml(activeUser.username)}</a></li>`
      : `<li class="signup-button-container"><a id="sign-up-button" class="rbx-navbar-signup nav-menu-title signup-button" href="/signup">Sign Up</a></li>`;

  const playHref = `${origin}/play?id=${encodeURIComponent(game.PlaceID)}`;
  const statusBanner = isFound
    ? ""
    : `<div class="alert alert-warning" style="margin:12px 0;">This game ID was not found in Supabase.</div>`;

  return `<html><head data-machine-id="WEB1085">
<title>${escapeHtml(game.Name)} - osaka</title>
<meta http-equiv="X-UA-Compatible" content="IE=edge,requiresActiveX=true">
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" type="image/png" href="${LOGO_URL}">
<meta name="author" content="Roblox Corporation">
<meta name="description" content="${escapeHtml(game.description)}">
<meta name="keywords" content="free games,online games,building games,virtual worlds,free mmo,gaming cloud,physics engine">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@ROBLOX">
<meta name="twitter:title" content="Game - osaka">
<meta name="twitter:description" content="${escapeHtml(game.description)}">
<meta name="locale-data" data-language-code="en_us" data-language-name="English">
<meta name="device-meta" data-device-type="computer" data-is-in-app="false" data-is-desktop="true" data-is-phone="false" data-is-tablet="false" data-is-console="false" data-is-android-app="false" data-is-ios-app="false" data-is-uwp-app="false" data-is-xbox-app="false" data-is-amazon-app="false" data-is-win32-app="false" data-is-studio="false" data-is-game-client-browser="false" data-is-ios-device="false" data-is-android-device="false" data-is-universal-app="false" data-app-type="unknown">
<meta name="environment-meta" data-is-testing-site="false">
<meta id="roblox-display-names" data-enabled="false">
<meta name="page-meta" data-internal-page-name="GameDetail">
<link href="/favicon.ico" rel="icon">
<link rel="stylesheet" data-bundlename="StyleGuide" href="https://css.rbxcdn.com/eae0f5d559667d422bdd7831e146a36df0295fc3998748ee6484a5126571b0cc.css">
<link rel="stylesheet" data-bundlename="Thumbnails" href="https://css.rbxcdn.com/872e08cfb833578ce262269ca0c40e46d6888d5abb201cf238fe00f9abfba826.css">
<link rel="stylesheet" data-bundlename="Navigation" href="https://css.rbxcdn.com/55fa3b0a5ad997f19b79f249d1afa081732324ec65a083d000968cbd0f80d484.css">
<link rel="stylesheet" data-bundlename="Footer" href="https://css.rbxcdn.com/55b250e8473888792f885d898973a13692fb22157baf61aaffa62ce4545f3408.css">
<link rel="canonical" href="${escapeHtml(origin + game.url)}">
<link rel="stylesheet" href="https://static.rbxcdn.com/css/leanbase___3678d89e5ec3f4d8c65d863691f31de2_m.css/fetch">
<link rel="stylesheet" href="https://static.rbxcdn.com/css/page___78268e0ded45d15e44f3f4f6a506c9b5_m.css/fetch">
<link rel="stylesheet" data-bundlename="Captcha" href="https://css.rbxcdn.com/ac68f7b9c22c31c6a73551a5a0cefd58c9436c457e2817922cfea665cb2893dd.css">
<link rel="stylesheet" data-bundlename="GameBadges" href="https://css.rbxcdn.com/db13003862c0b002c3401c68cc1e8b6a81ad4c087e1d64b13e06dc303553528a.css">
<link rel="stylesheet" data-bundlename="SocialLinksJumbotron" href="https://css.rbxcdn.com/95486eb68116a28cd1c423e3d50696872e5ca1268671267b52c54554bf09cb75.css">
<link rel="stylesheet" data-bundlename="RobuxIcon" href="https://css.rbxcdn.com/2f599b9e9ca20ee3c155684adbf1cdcb7220bab681b55b4505123a0c34e81969.css">
<link rel="stylesheet" data-bundlename="Login" href="https://css.rbxcdn.com/e0bcc553b7b9a1dd061c6ade9b1da1fcd7a10d3c86940c321b8823d97689038a.css">
<style>
.carousel-thumb { width: 100%; height: 100%; object-fit: cover; }
.game-description { white-space: pre-wrap; word-wrap: break-word; font-family: inherit; background: transparent; border: none; padding: 0; margin: 0; }
#MultiplayerVisitButton {
  display: block;
  width: 100%;
  max-width: 340px;
}
#MultiplayerVisitButton .btn-common-play-game-lg,
#MultiplayerVisitButton a.btn-common-play-game-lg {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  min-width: 100%;
  height: 60px;
  min-height: 60px;
  padding: 0 20px;
  background-color: #00b06f;
  border: 1px solid #009960;
  border-radius: 8px;
  color: #ffffff;
  font-size: 20px;
  font-weight: 700;
  line-height: 1;
  text-decoration: none;
  box-sizing: border-box;
  cursor: pointer;
}
#MultiplayerVisitButton a.btn-common-play-game-lg:hover {
  background-color: #009e63;
}
#MultiplayerVisitButton .icon-play-game {
  display: inline-block;
  flex-shrink: 0;
}
.navbar-brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  text-decoration: none;
}
.navbar-brand .icon-logo-r {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  font-size: 0;
  line-height: 0;
}
.nv-voting-vertical {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}
.nv-vote-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.nv-vote-bar-wrap {
  width: 100%;
  min-width: 110px;
}
.nv-vote-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: 0;
  padding: 2px;
  cursor: pointer;
  text-decoration: none;
  color: inherit;
}
.nv-vote-trigger.active {
  color: #00b06f;
}
#header.rbx-header,
.rbx-header {
  background-color: #0074BD !important;
  border-color: #0074BD !important;
}
#header.rbx-header a,
#header.rbx-header .nav-menu-title,
#header.rbx-header .text-header,
#header.rbx-header .rbx-navbar-signup,
#header.rbx-header .input-addon-btn,
#header.rbx-header .icon-nav-search {
  color: #ffffff !important;
}
.navbar-brand {
  display: inline-flex;
  align-items: center;
  padding: 4px 8px;
  text-decoration: none;
}
.nv-topbar-logo {
  display: block;
  height: 30px;
  width: auto;
  object-fit: contain;
}
</style>
</head>
<body id="rbx-body" class="rbx-body light-theme gotham-font" data-performance-relative-value="0.005" data-internal-page-name="GameDetail" data-send-event-percentage="0">
<div id="wrap" class="wrap no-gutter-ads logged-out" data-gutter-ads-enabled="false">
<div id="navigation-container" class="light-theme gotham-font">
  <div id="header" class="navbar-fixed-top rbx-header" role="navigation">
    <div class="container-fluid">
      <div class="rbx-navbar-header">
        <div class="navbar-header">
          <a class="navbar-brand" href="/home"><img class="nv-topbar-logo" src="${LOGO_URL}" alt="osaka"></a>
        </div>
      </div>
      <ul class="nav rbx-navbar hidden-xs hidden-sm col-md-5 col-lg-4">
        <li class="cursor-pointer"><a class="font-header-2 nav-menu-title text-header" href="/games">Games</a></li>
        <li class="cursor-pointer"><a class="font-header-2 nav-menu-title text-header" href="/catalog">Avatar Shop</a></li>
        <li class="cursor-pointer"><a class="font-header-2 nav-menu-title text-header" href="/develop">Create</a></li>
        <li class="cursor-pointer"><a class="font-header-2 nav-menu-title text-header" href="/robux">Robux</a></li>
      </ul>
      <div id="navbar-universal-search" class="navbar-left navbar-search col-xs-5 col-sm-6 col-md-2 col-lg-3" role="search">
        <div class="input-group">
          <input type="text" id="navbar-search-input" class="form-control input-field" placeholder="Search" maxlength="120" autocomplete="off">
          <div class="input-group-btn">
            <button id="navbar-search-btn" class="input-addon-btn" type="submit"><span class="icon-nav-search"></span></button>
          </div>
        </div>
      </div>
      <div class="navbar-right rbx-navbar-right">
        <ul class="nav navbar-right rbx-navbar-right-nav">
          ${authNav}
        </ul>
      </div>
    </div>
  </div>
</div>

<div class="container-main" id="container-main">
  <div class="content">
    ${statusBanner}
    <div id="game-detail-page" class="row page-content inline-social" data-place-id="${escapeHtml(game.PlaceID)}" data-game-exists="${isFound ? "true" : "false"}">
      <div class="col-xs-12 section-content game-main-content remove-panel follow-button-enabled">
        <div class="game-thumb-container">
          <div id="carousel-game-details" class="carousel slide" data-ride="carousel" data-is-video-autoplayed-on-ready="true" data-is-mobile="false">
            <div class="carousel-inner" role="listbox"><div class="item active"><span><img class="carousel-thumb" src="${escapeHtml(game.ImageUrl)}" alt="${escapeHtml(game.Name)}"></span></div></div>
            <a class="left carousel-control" href="#carousel-game-details" role="button" data-slide="prev">
              <span class="icon-carousel-left" aria-hidden="true"></span>
              <span class="sr-only">Previous</span>
            </a>
            <a class="right carousel-control" href="#carousel-game-details" role="button" data-slide="next">
              <span class="icon-carousel-right" aria-hidden="true"></span>
              <span class="sr-only">Next</span>
            </a>
          </div>
        </div>

        <div class="game-calls-to-action">
          <div class="game-title-container">
            <h2 class="game-name" title="${escapeHtml(game.Name)}">${escapeHtml(game.Name)}</h2>
            <div class="game-creator"><span class="text-label">By</span> <a class="text-name" href="/users/${escapeHtml(game.creatorId)}/profile">${escapeHtml(game.CreatorName)}</a></div>
          </div>

          <div class="game-buttons-container">
            <div class="border-top border-bottom game-play-buttons" data-autoplay="false">
              <div class="game-play-button-container">
                <div id="MultiplayerVisitButton" class="VisitButton VisitButtonPlayGLI" placeid="${escapeHtml(game.PlaceID)}" data-action="play" data-is-membership-level-ok="true" data-user-id="${escapeHtml(activeUser.id)}" data-universe-id="${escapeHtml(game.GameId)}" style="display: inline-flex !important; visibility: visible !important; opacity: 1 !important;">
                  <a class="btn-common-play-game-lg" href="${escapeHtml(playHref)}" style="display: inline-flex !important; visibility: visible !important; opacity: 1 !important;"><span class="icon-play-game"></span>Play</a>
                </div>
              </div>
            </div>

            <ul class="favorite-follow-vote-share">
              <li class="game-favorite-button-container">
                <div class="tooltip-container" data-toggle="tooltip" data-original-title="Add to Favorites">
                  <div class="favorite-button">
                    <a id="toggle-game-favorite" data-toggle-url="/favorite/toggle" data-assetid="${escapeHtml(game.PlaceID)}" data-isguest="${activeUser.id ? "False" : "True"}" data-signin-url="/login">
                      <div id="game-favorite-icon" class="icon-favorite"></div>
                      <div id="game-favorite-icon-label" class="icon-label">Favorite</div>
                    </a>
                  </div>
                </div>
              </li>
              <li class="game-follow-button-container">
                <div class="tooltip-container" data-toggle="tooltip" data-original-title="">
                  <div class="follow-button">
                    <a id="toggle-game-follow" data-universe-id="${escapeHtml(game.GameId)}" data-is-guest="${activeUser.id ? "false" : "true"}" data-signin-url="/login" data-user-id="${escapeHtml(activeUser.id)}">
                      <div id="game-follow-icon" class="icon-follow-game"></div>
                      <div id="game-follow-icon-label" class="icon-label">Follow</div>
                    </a>
                  </div>
                </div>
              </li>
              <li id="voting-container" class="voting-panel">
                <div class="voting-details nv-voting-vertical">
                  <div class="vote-button-container nv-vote-row">
                    <a id="nv-upvote-btn" class="upvote nv-vote-trigger" role="button" tabindex="0" aria-label="Upvote" href="javascript:void(0)"><span class="icon-thumbs-up"></span></a>
                    <span id="nv-up-count" class="vote-count">${escapeHtml(game.votes ?? 0)}</span>
                  </div>
                  <div class="vote-bar-container nv-vote-bar-wrap">
                    <div class="vote-bar"><div id="nv-vote-bar" class="vote-bar-fill" style="width:0%;"></div></div>
                  </div>
                  <div class="vote-button-container nv-vote-row nv-vote-row-down">
                    <a id="nv-downvote-btn" class="downvote nv-vote-trigger" role="button" tabindex="0" aria-label="Downvote" href="javascript:void(0)"><span class="icon-thumbs-down"></span></a>
                    <span id="nv-down-count" class="vote-down-count vote-count">0</span>
                  </div>
                </div>
              </li>
              <li class="social-media-share"></li>
            </ul>
          </div>
        </div>
      </div>

      <div class="col-xs-12 rbx-tabs-horizontal" data-place-id="${escapeHtml(game.PlaceID)}">
        <ul id="horizontal-tabs" class="nav nav-tabs" role="tablist">
          <li id="tab-about" class="rbx-tab tab-about active"><a class="rbx-tab-heading" href="#about"><span class="text-lead">About</span></a></li>
          <li id="tab-store" class="rbx-tab tab-store"><a class="rbx-tab-heading" href="#store"><span class="text-lead">Store</span></a></li>
          <li id="tab-game-instances" class="rbx-tab tab-game-instances"><a class="rbx-tab-heading" href="#game-instances"><span class="text-lead">Servers</span></a></li>
        </ul>

        <div class="tab-content rbx-tab-content">
          <div class="tab-pane active" id="about">
            <div class="section game-about-container">
              <div class="container-header"><h3>Description</h3></div>
              <div class="section-content remove-panel">
                <pre class="text game-description linkify">${escapeHtml(game.description)}</pre>
                <ul class="border-top border-bottom game-stats-container follow-button-enabled">
                  <li class="game-stat"><p class="text-label text-overflow font-caption-header">Playing</p><p class="text-lead font-caption-body wait-for-i18n-format-render">${escapeHtml(game.playing)}</p></li>
                  <li class="game-stat"><p class="text-label text-overflow font-caption-header">Votes</p><p class="text-lead font-caption-body wait-for-i18n-format-render">${escapeHtml(game.votes ?? 0)}</p></li>
                  <li class="game-stat"><p class="text-label text-overflow font-caption-header">Visits</p><p id="game-visit-count" class="text-lead font-caption-body wait-for-i18n-format-render" title="${escapeHtml(game.visits)}">${escapeHtml(game.visits)}</p></li>
                  <li class="game-stat"><p class="text-label text-overflow font-caption-header">Created</p><p class="text-lead font-caption-body">${escapeHtml(game.createdAt)}</p></li>
                  <li class="game-stat"><p class="text-label text-overflow font-caption-header">Year</p><p class="text-lead font-caption-body">${escapeHtml(game.year ?? "N/A")}</p></li>
                  <li class="game-stat"><p class="text-label text-overflow font-caption-header">Version</p><p class="text-lead font-caption-body">${escapeHtml(game.version || "N/A")}</p></li>
                  <li class="game-stat"><p class="text-label text-overflow font-caption-header">Genre</p><p class="text-lead"><a class="text-name" href="/games">All</a></p></li>
                  <li class="game-stat"><p class="text-label text-overflow font-caption-header">Allowed Gear</p><p class="text-lead font-caption-body stat-gears">None</p></li>
                </ul>
                <div class="game-stat-footer"><span class="game-report-abuse"><a class="text-report abuse-report-modal" href="/report-abuse">Report Abuse</a></span></div>
              </div>
            </div>

            <div id="rbx-private-servers" class="stack" data-placeid="${escapeHtml(game.PlaceID)}" data-universeid="${escapeHtml(game.GameId)}" data-place-name="${escapeHtml(game.Name)}" data-creator-name="osaka">
              <div class="container-header"><h3>Private Servers</h3></div>
              <div class="create-server-banner section-content remove-panel">
                <div class="create-server-banner-text text">
                  <span class="play-with-others-text">Play this game with friends and other people you invite.<br>See all your private servers in the <a class="text-link" href="#game-instances">Servers</a> tab.</span>
                </div>
              </div>
            </div>

            <div id="game-badges-container"><game-badges-list universe-id="${escapeHtml(game.GameId)}"></game-badges-list></div>

            <div id="my-recommended-games" class="container-list games-detail">
              <div class="container-header"><h3>Recommended Games</h3></div>
              <ul class="hlist game-cards">${recHtml}</ul>
            </div>
          </div>

          <div class="tab-pane store" id="store">
            <div id="rbx-game-passes" class="container-list game-dev-store game-passes">
              <div class="container-header"><h3>Passes</h3></div>
              <ul id="rbx-passes-container" class="hlist store-cards gear-passes-container"></ul>
            </div>
            <div id="rbx-game-gear" class="container-list game-dev-store game-gear">
              <div class="container-header"><h3>Gear for this game</h3></div>
              <ul id="rbx-gear-container" class="hlist store-cards gear-passes-container rbx-gear-container"></ul>
            </div>
          </div>

          <div class="tab-pane game-instances" id="game-instances">
            <div class="col-xs-12 section-content-off">There are currently no running games.</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>

<footer class="container-footer" id="footer-container"></footer>
</div>
</body></html>`;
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
        `${cfg.accountsTable}?username=eq.${encodeURIComponent(username)}&select=id&limit=1`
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

      let created = await supabaseInsert(cfg.accountsUrl, cfg.accountsKey, cfg.accountsTable, insertRow);
      if (!created.ok && email) {
        delete insertRow.email;
        created = await supabaseInsert(cfg.accountsUrl, cfg.accountsKey, cfg.accountsTable, insertRow);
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

      let query = await supabaseFetch(
        cfg.accountsUrl,
        cfg.accountsKey,
        `${cfg.accountsTable}?${filter}&select=*&limit=1`
      );
      if (!query.ok && identifier.includes("@")) {
        const localPart = identifier.split("@")[0];
        query = await supabaseFetch(
          cfg.accountsUrl,
          cfg.accountsKey,
          `${cfg.accountsTable}?username=eq.${encodeURIComponent(localPart)}&select=*&limit=1`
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
      return textResponse(session ? token : "osaka-guest-ticket", 200, routeHdr, request);
    }

    if (lowerPath === "/game/visit.ashx" || lowerPath === "/game/presence.ashx") {
      return jsonResponse({ status: "OK", userId: activeUser.id }, 200, routeHdr, request);
    }

    if (lowerPath === "/game/placelauncher.ashx") {
      const placeId = url.searchParams.get("placeId") || "5";
      return jsonResponse(
        {
          jobId: `osaka-job-${placeId}`,
          status: 2,
          joinScriptUrl: `${origin}/game/join.ashx?placeId=${encodeURIComponent(placeId)}&userId=${encodeURIComponent(activeUser.id)}`,
          authenticationUrl: `${origin}/login/negotiate.ashx`,
          authenticationTicket: session ? token : "guest",
          message: "Loading",
        },
        200,
        routeHdr,
        request
      );
    }

    if (lowerPath === "/game/join.ashx") {
      const placeId = Number(url.searchParams.get("placeId") || 5);
      return jsonResponse(
        {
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
        },
        200,
        routeHdr,
        request
      );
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
        `${cfg.accountsTable}?id=eq.${encodeURIComponent(currencyMatch[1])}&select=robux&limit=1`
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
        cfg.accountsTable,
        `id=eq.${encodeURIComponent(session.uid)}`,
        { robux: nextRobux }
      );
      if (!patched.ok) {
        return jsonResponse({ ok: false, error: "Failed to update balance." }, 502, routeHdr, request);
      }
      return jsonResponse({ ok: true, robux: nextRobux }, 200, routeHdr, request);
    }

    if (method === "GET" && (lowerPath === "/games/list-json" || lowerPath === "/games/list-data")) {
      const q = (url.searchParams.get("q") || url.searchParams.get("keyword") || "").trim().toLowerCase();
      const [gamesRes, userMap] = await Promise.all([fetchPublicGames(cfg, 100), fetchUserNameMap(cfg)]);
      const baseUrl = gamesRes.baseUrl || cfg.gamesUrl;
      const rows = gamesRes.ok && Array.isArray(gamesRes.data) ? gamesRes.data : [];
      const mapped = rows
        .map((g, i) => mapGameRow(g, i, origin, baseUrl, userMap))
        .filter((g) => !q || g.Name.toLowerCase().includes(q) || g.CreatorName.toLowerCase().includes(q));
      return jsonResponse({ games: mapped, Games: mapped }, 200, routeHdr, request);
    }

    if (method === "GET" && lowerPath === "/game") {
      const id = (url.searchParams.get("id") || url.searchParams.get("placeId") || "").trim();
      if (!id) {
        return jsonResponse({ exists: false, error: "Missing game id." }, 400, routeHdr, request);
      }

      const [gamesRes, userMap] = await Promise.all([fetchPublicGames(cfg, 100), fetchUserNameMap(cfg)]);
      if (!gamesRes.ok || !Array.isArray(gamesRes.data)) {
        return jsonResponse({ exists: false, error: "Supabase games query failed." }, 502, routeHdr, request);
      }

      const baseUrl = gamesRes.baseUrl || cfg.gamesUrl;
      const mapped = gamesRes.data.map((g, i) => mapGameRow(g, i, origin, baseUrl, userMap));
      let found = findGameByIdOrSlug(mapped, id);

      if (!found) {
        const direct = await fetchGameDirect(cfg, id);
        if (direct && direct.row) {
          found = mapGameRow(direct.row, 0, origin, direct.baseUrl || baseUrl, userMap);
        }
      }

      if (!found) {
        if (prefersJson(request, url)) {
          return jsonResponse({ exists: false, error: "Game not found." }, 404, routeHdr, request);
        }
        const fallback = {
          exists: false,
          id,
          placeId: id,
          PlaceID: id,
          GameId: id,
          name: "Game Not Found",
          Name: "Game Not Found",
          slug: slugifyGameName(`game-${id}`),
          description: "",
          creatorId: "0",
          creatorName: "osaka",
          CreatorName: "osaka",
          playing: 0,
          favorites: 0,
          votes: 0,
          visits: 0,
          version: "N/A",
          year: "N/A",
          createdAt: "N/A",
          updatedAt: "N/A",
          ImageUrl: DEFAULT_THUMB,
          url: `/game?id=${encodeURIComponent(id)}`,
        };
        return htmlResponse(renderGamePageHtml(fallback, mapped, origin, activeUser, false), 404, routeHdr, request);
      }

      if (prefersJson(request, url)) {
        return jsonResponse({ exists: true, game: found, redirectUrl: `${origin}${found.url}` }, 200, routeHdr, request);
      }

      const others = mapped.filter((g) => String(g.PlaceID) !== String(found.PlaceID));
      return htmlResponse(renderGamePageHtml(found, others, origin, activeUser, true), 200, routeHdr, request);
    }

    const gameRouteMatch = lowerPath.match(/^\/games\/([^/]+)(?:\/([^/]+))?$/);
    if (
      method === "GET" &&
      gameRouteMatch &&
      !["list", "list-json", "list-data"].includes(gameRouteMatch[1])
    ) {
      const id = decodeURIComponent(gameRouteMatch[1]).trim();
      const slugParam = gameRouteMatch[2] ? decodeURIComponent(gameRouteMatch[2]).trim() : "";

      const [gamesRes, userMap] = await Promise.all([fetchPublicGames(cfg, 100), fetchUserNameMap(cfg)]);
      if (!gamesRes.ok || !Array.isArray(gamesRes.data)) {
        return jsonResponse({ exists: false, error: "Supabase games query failed." }, 502, routeHdr, request);
      }

      const baseUrl = gamesRes.baseUrl || cfg.gamesUrl;
      const mapped = gamesRes.data.map((g, i) => mapGameRow(g, i, origin, baseUrl, userMap));
      let found = findGameByIdOrSlug(mapped, id, slugParam);

      if (!found) {
        const direct = await fetchGameDirect(cfg, id);
        if (direct && direct.row) {
          found = mapGameRow(direct.row, 0, origin, direct.baseUrl || baseUrl, userMap);
        }
      }

      if (!found) {
        if (prefersJson(request, url)) {
          return jsonResponse({ exists: false, error: "Game not found." }, 404, routeHdr, request);
        }
        const fallback = {
          exists: false,
          id,
          placeId: id,
          PlaceID: id,
          GameId: id,
          name: "Game Not Found",
          Name: "Game Not Found",
          slug: slugParam || slugifyGameName(`game-${id}`),
          description: "",
          creatorId: "0",
          creatorName: "osaka",
          CreatorName: "osaka",
          playing: 0,
          favorites: 0,
          votes: 0,
          visits: 0,
          version: "N/A",
          year: "N/A",
          createdAt: "N/A",
          updatedAt: "N/A",
          ImageUrl: DEFAULT_THUMB,
          url: `/games/${encodeURIComponent(id)}`,
        };
        return htmlResponse(renderGamePageHtml(fallback, mapped, origin, activeUser, false), 404, routeHdr, request);
      }

      if (prefersJson(request, url)) {
        return jsonResponse(
          {
            exists: true,
            game: found,
            redirectUrl: `${origin}${found.url}`,
            playUrl: `${origin}/play?id=${encodeURIComponent(found.PlaceID)}`,
          },
          200,
          routeHdr,
          request
        );
      }

      if (!slugParam) {
        const qs = url.search ? url.search : "";
        return redirectResponse(`${origin}${found.url}${qs}`, routeHdr, request);
      }

      const others = mapped.filter((g) => String(g.PlaceID) !== String(found.PlaceID));
      return htmlResponse(renderGamePageHtml(found, others, origin, activeUser, true), 200, routeHdr, request);
    }

    return jsonResponse({ error: "Not found", path: lowerPath }, 404, routeHdr, request);
  },
};
