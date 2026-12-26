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

const CSRF_TOKEN = "osakka-csrf-2016";
const DEFAULT_THUMB =
  "https://raw.githubusercontent.com/amr010920/bloxtip/refs/heads/images/more/defaultgamethumbnail.png";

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

function prefersJson(request, url) {
  if (url.searchParams.get("format") === "html") return false;
  if (url.searchParams.get("format") === "json") return true;
  const accept = (request.headers.get("accept") || "").toLowerCase();
  const xrw = (request.headers.get("x-requested-with") || "").toLowerCase();
  if (accept.includes("application/json") || xrw.includes("xmlhttprequest")) return true;
  return false;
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
  const cookieToken = getCookie(request, ".ROBLOSECURITY");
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
  const accountsUrl = (env.SUPABASE_URL || _d(_u)).replace(/\/+$/g, "");
  const accountsKey = env.SUPABASE_SERVICE_KEY || env.SUPABASE_ANON_KEY || _d(_k);
  const gamesUrl = (env.SUPABASE_GAMES_URL || accountsUrl).replace(/\/+$/g, "");
  const gamesKey = env.SUPABASE_GAMES_KEY || accountsKey;
  const secret = env.SESSION_SECRET || accountsKey;
  return { accountsUrl, accountsKey, gamesUrl, gamesKey, secret };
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

async function fetchGamesWithFallback(cfg, limit = 50) {
  const targets = [
    { url: cfg.gamesUrl, key: cfg.gamesKey },
    { url: cfg.accountsUrl, key: cfg.accountsKey },
    { url: _d(_u), key: _d(_k) },
  ];
  const seen = new Set();
  let last = { ok: false, status: 502, data: null };
  for (const t of targets) {
    if (!t.url || !t.key) continue;
    const sig = `${t.url}|${t.key}`;
    if (seen.has(sig)) continue;
    seen.add(sig);
    const res = await supabaseFetch(t.url, t.key, `games?select=*&limit=${limit}`);
    last = res;
    if (res.ok && Array.isArray(res.data)) return res;
  }
  return last;
}

async function findGameRowWithFallback(cfg, id) {
  const trimmed = String(id ?? "").trim();
  const isNum = /^\d+$/.test(trimmed);
  const targets = [
    { url: cfg.gamesUrl, key: cfg.gamesKey },
    { url: cfg.accountsUrl, key: cfg.accountsKey },
    { url: _d(_u), key: _d(_k) },
  ];
  const seen = new Set();
  let last = { ok: false, status: 404, data: null, row: null };

  for (const t of targets) {
    if (!t.url || !t.key) continue;
    const sig = `${t.url}|${t.key}`;
    if (seen.has(sig)) continue;
    seen.add(sig);

    const filter = isNum
      ? `or=(id.eq.${encodeURIComponent(trimmed)},place_id.eq.${encodeURIComponent(trimmed)})`
      : `id.eq.${encodeURIComponent(trimmed)}`;

    let res = await supabaseFetch(t.url, t.key, `games?${filter}&select=*&limit=1`);
    if (res.ok && Array.isArray(res.data) && res.data[0]) {
      return { ...res, row: res.data[0] };
    }

    const all = await supabaseFetch(t.url, t.key, `games?select=*&limit=100`);
    if (all.ok && Array.isArray(all.data)) {
      const hit = all.data.find((g, i) =>
        [g.id, g.place_id, g.universe_id, String(i + 1)]
          .filter((v) => v !== undefined && v !== null)
          .map((v) => String(v))
          .includes(trimmed)
      );
      if (hit) return { ...all, row: hit };
      last = { ...all, row: null };
    } else {
      last = { ...res, row: null };
    }
  }
  return last;
}

function buildCookieHeader(token) {
  return `.ROBLOSECURITY=${encodeURIComponent(token)}; Path=/; SameSite=Lax; Max-Age=604800`;
}

function mapGameRow(g, idx, origin) {
  const placeId = g.place_id ?? g.id ?? idx + 1;
  const thumb =
    g.thumbnail_url ?? g.thumbnail ?? g.icon_url ?? g.game_thumbnail ?? DEFAULT_THUMB;
  return {
    id: placeId,
    placeId,
    PlaceID: placeId,
    universeId: g.universe_id ?? placeId,
    GameId: g.universe_id ?? placeId,
    name: g.name ?? g.title ?? "Untitled Game",
    Name: g.name ?? g.title ?? "Untitled Game",
    description: g.description ?? "",
    creatorName: g.creator_name ?? g.creator ?? "osakka",
    CreatorName: g.creator_name ?? g.creator ?? "osakka",
    playing: Number(g.playing ?? g.player_count ?? 0),
    PlayerCount: Number(g.playing ?? g.player_count ?? 0),
    visits: Number(g.visits ?? 0),
    thumbnailUrl: thumb,
    ImageUrl: thumb,
    GameDetailUrl: `${origin}/games/${placeId}`,
  };
}

function renderGamesHtml(games, q, origin) {
  const cards = games
    .map(
      (g) => `
      <a class="card" href="${origin}/games/${encodeURIComponent(g.PlaceID)}">
        <img src="${escapeHtml(g.ImageUrl)}" alt="${escapeHtml(g.Name)}" />
        <div class="title">${escapeHtml(g.Name)}</div>
        <div class="meta">by ${escapeHtml(g.CreatorName)} · ${g.PlayerCount} playing</div>
      </a>`
    )
    .join("");

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Games</title>
<style>
  body { margin:0; font-family:Arial,sans-serif; background:#e6e9ef; color:#1c222b; }
  header { background:#1f3a60; color:#fff; padding:10px 12px; display:flex; gap:8px; }
  input { flex:1; padding:8px; border:1px solid #9aa7b8; border-radius:0; }
  button { padding:8px 12px; background:#2b6cb0; color:#fff; border:0; border-radius:0; }
  .grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; padding:10px; }
  .card { display:block; text-decoration:none; color:inherit; background:#fff; border:1px solid #c6cfd9; padding:6px; }
  .card img { width:100%; aspect-ratio:16/10; object-fit:cover; display:block; background:#cfd6df; }
  .title { font-weight:700; font-size:14px; margin-top:6px; }
  .meta { font-size:12px; color:#526071; margin-top:2px; }
</style>
</head>
<body>
  <header>
    <form method="get" action="/search/games" style="display:flex;gap:8px;width:100%">
      <input name="q" value="${escapeHtml(q)}" placeholder="Search games..." />
      <button type="submit">Search</button>
    </form>
  </header>
  <div class="grid">${cards || "<p style='padding:12px'>No games found.</p>"}</div>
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
<body style="font-family:Arial,sans-serif;margin:0;padding:16px;background:#e6e9ef;color:#1c222b">
  <div style="background:#fff;border:1px solid #c6cfd9;padding:14px">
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

      if (lowerPath === "/mobileapi/userinfo") {
        return jsonResponse(
          {
            UserID: activeUser.id,
            UserName: activeUser.username,
            RobuxBalance: activeUser.robux ?? 0,
            TicketsBalance: 0,
            IsAnyBuildersClubMember: false,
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
            RobuxBalance: activeUser.robux ?? 0,
            TicketsBalance: 0,
            IsBCMember: false,
          },
          200,
          routeHdr,
          request
        );
      }

      return jsonResponse({ authenticated: session !== null, user: activeUser }, 200, routeHdr, request);
    }

    if (method === "GET" && lowerPath === "/currency/balance") {
      return jsonResponse({ robux: session?.robux ?? 0, tickets: 0 }, 200, routeHdr, request);
    }

    const gameMatch = lowerPath.match(/^\/games\/([^/]+)$/);
    if (method === "GET" && gameMatch) {
      const id = decodeURIComponent(gameMatch[1]).trim();
      const lookup = await findGameRowWithFallback(cfg, id);
      if (!lookup.row) {
        const detail =
          lookup.data?.message || lookup.data?.hint || `Supabase status ${lookup.status}`;
        return htmlResponse(
          renderStatusHtml("Game not found", `${id} — ${detail}`),
          lookup.status === 400 ? 400 : 404,
          routeHdr,
          request
        );
      }
      const g = mapGameRow(lookup.row, 0, origin);
      return htmlResponse(
        `<!doctype html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${escapeHtml(g.Name)}</title></head><body style="font-family:Arial,sans-serif;margin:0;padding:12px;background:#e6e9ef"><div style="background:#fff;border:1px solid #c6cfd9;padding:12px"><img src="${escapeHtml(g.ImageUrl)}" style="width:100%;max-height:220px;object-fit:cover"/><h2 style="margin:10px 0 4px">${escapeHtml(g.Name)}</h2><div style="color:#526071">by ${escapeHtml(g.CreatorName)} · ${g.PlayerCount} playing</div><p>${escapeHtml(g.description)}</p><p style="padding:8px;background:#f1f5f9;border:1px solid #cbd5e1">Joining is disabled for now.</p><a href="/games">Back to games</a></div></body></html>`,
        200,
        routeHdr,
        request
      );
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

      const query = await fetchGamesWithFallback(cfg, limit);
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

      const filtered = q
        ? query.data.filter((g) =>
            String(g.name ?? g.title ?? "").toLowerCase().includes(q)
          )
        : query.data;

      const mapped = filtered.map((g, idx) => mapGameRow(g, idx, origin));

      if (lowerPath === "/games/list-json" || lowerPath === "/mobileapi/games/list") {
        return jsonResponse(mapped, 200, routeHdr, request);
      }

      if (
        lowerPath === "/search/games" ||
        lowerPath === "/games" ||
        lowerPath === "/games/list-data" ||
        !prefersJson(request, url)
      ) {
        return htmlResponse(renderGamesHtml(mapped, q, origin), 200, routeHdr, request);
      }

      return jsonResponse(
        { previousPageCursor: null, nextPageCursor: null, data: mapped, Games: mapped },
        200,
        routeHdr,
        request
      );
    }

    if (lowerPath === "/games/votes") {
      return jsonResponse({ upVotes: 0, downVotes: 0, canVote: false }, 200, routeHdr, request);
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

    if (
      lowerPath === "/game/placelauncher.ashx" ||
      lowerPath === "/game/join.ashx"
    ) {
      if (!prefersJson(request, url)) {
        return htmlResponse(renderStatusHtml("Joining Disabled", "Joining is disabled for now."), 200, routeHdr, request);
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

    if (
      lowerPath === "/asset-thumbnail/json" ||
      lowerPath === "/avatar-thumbnail/json"
    ) {
      return jsonResponse({ Url: DEFAULT_THUMB, Final: true }, 200, routeHdr, request);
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
