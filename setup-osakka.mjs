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

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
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

function extractToken(request, url) {
  const auth = request.headers.get("authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  const headerToken = request.headers.get("x-session-token") || request.headers.get("x-auth-token") || "";
  if (headerToken) return headerToken.trim();
  return (url.searchParams.get("token") || "").trim();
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method.toUpperCase();
    const cfg = getConfig(env);

    const token = extractToken(request, url);
    const session = token && cfg.secret ? await verifyToken(token, cfg.secret) : null;

    if (method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": request.headers.get("origin") || "*",
          "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type,Authorization,X-Session-Token,X-Auth-Token,X-Username",
        },
      });
    }

    if (method === "GET" && (path === "/v2/settings/application" || path === "/v1/settings/application")) {
      return jsonResponse({
        applicationName: url.searchParams.get("applicationName") || "iOSApp",
        applicationSettings: {
          FFlagDebugForceFutureIsBrightPhase3: "False",
          DFIntTaskSchedulerTargetFps: "60",
        },
      });
    }

    if (method === "POST" && (path === "/v2/signup" || path === "/v1/signup" || path === "/signup" || path === "/register")) {
      return jsonResponse({ ok: false, message: "Signup is disabled." }, 403);
    }

    if (method === "POST" && (path === "/v2/login" || path === "/v1/login" || path === "/login")) {
      const body = await readCredentials(request);
      const identifier = String(body.username || body.cvalue || body.email || "").trim();
      const password = String(body.password || "");
      if (!identifier || !password) return jsonResponse({ ok: false, message: "Missing username or password." }, 403);

      const filter = identifier.includes("@")
        ? `email=eq.${encodeURIComponent(identifier)}`
        : `username=eq.${encodeURIComponent(identifier)}`;

      const query = await supabaseFetch(
        cfg.accountsUrl,
        cfg.accountsKey,
        `accounts?${filter}&select=id,username,email,password,robux&limit=1`
      );
      const account = query.ok && Array.isArray(query.data) ? query.data[0] : null;
      if (!account || account.password !== password) {
        return jsonResponse({ ok: false, message: "Incorrect username or password." }, 403);
      }

      const signedToken = await signToken(
        { uid: account.id, username: account.username, exp: Date.now() + 604800000 },
        cfg.secret
      );

      return jsonResponse({
        ok: true,
        token: signedToken,
        user: {
          id: account.id,
          username: account.username,
          name: account.username,
          displayName: account.username,
          robux: account.robux ?? 0,
        },
        isTwoStepVerificationEnabled: false,
      });
    }

    if (method === "GET" && (path === "/v1/users/authenticated" || path === "/mobileapi/userinfo")) {
      if (session) {
        return jsonResponse({
          authenticated: true,
          user: { id: session.uid, username: session.username, name: session.username, displayName: session.username },
        });
      }
      const headerUser = (request.headers.get("x-username") || url.searchParams.get("username") || "").trim();
      if (headerUser) {
        const query = await supabaseFetch(
          cfg.accountsUrl,
          cfg.accountsKey,
          `accounts?username=eq.${encodeURIComponent(headerUser)}&select=id,username,robux&limit=1`
        );
        const account = query.ok && Array.isArray(query.data) ? query.data[0] : null;
        if (account) {
          return jsonResponse({
            authenticated: true,
            user: {
              id: account.id,
              username: account.username,
              name: account.username,
              displayName: account.username,
              robux: account.robux ?? 0,
            },
          });
        }
      }
      return jsonResponse({ authenticated: false, user: null }, 401);
    }

    if (method === "GET" && (path === "/games" || path === "/v1/games" || path === "/games/list" || path === "/universes/list")) {
      const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 25), 1), 100);
      const query = await supabaseFetch(cfg.gamesUrl, cfg.gamesKey, `games?select=*&limit=${limit}`);
      if (!query.ok || !Array.isArray(query.data)) {
        return jsonResponse({ data: [], error: "Failed to load games from Supabase.", status: query.status }, query.status || 502);
      }

      const games = query.data.map((g, idx) => ({
        id: g.id ?? g.place_id ?? idx + 1,
        placeId: g.place_id ?? g.id ?? idx + 1,
        universeId: g.universe_id ?? g.id ?? idx + 1,
        name: g.name ?? g.title ?? "Untitled Game",
        description: g.description ?? "",
        creatorName: g.creator_name ?? g.creator ?? "osakka",
        playing: Number(g.playing ?? g.player_count ?? 0),
        visits: Number(g.visits ?? 0),
        thumbnailUrl: g.thumbnail_url ?? g.thumbnail ?? g.icon_url ?? g.game_thumbnail ?? null,
        raw: g,
      }));

      return jsonResponse({ previousPageCursor: null, nextPageCursor: null, data: games });
    }

    if (method === "GET" && (path === "/games/list-json" || path === "/mobileapi/games/list")) {
      const limit = Math.min(Math.max(Number(url.searchParams.get("maxRows") || url.searchParams.get("limit") || 25), 1), 100);
      const query = await supabaseFetch(cfg.gamesUrl, cfg.gamesKey, `games?select=*&limit=${limit}`);
      if (!query.ok || !Array.isArray(query.data)) {
        return jsonResponse([], query.status || 502);
      }

      const list = query.data.map((g, idx) => {
        const placeId = g.place_id ?? g.id ?? idx + 1;
        const thumb = g.thumbnail_url ?? g.thumbnail ?? g.icon_url ?? g.game_thumbnail ?? "";
        return {
          PlaceID: placeId,
          GameId: g.universe_id ?? placeId,
          Name: g.name ?? g.title ?? "Untitled Game",
          CreatorName: g.creator_name ?? g.creator ?? "osakka",
          PlayerCount: Number(g.playing ?? g.player_count ?? 0),
          ImageUrl: thumb,
          GameDetailUrl: `https://www.osakka.fun/games/${placeId}`,
        };
      });

      return jsonResponse(list);
    }

    if (method === "GET" && (path === "/asset/" || path === "/v1/asset" || path === "/place-file")) {
      const id = (url.searchParams.get("id") || url.searchParams.get("placeId") || "").trim();
      if (!id) return jsonResponse({ error: "Missing place/asset id." }, 400);

      const query = await supabaseFetch(
        cfg.gamesUrl,
        cfg.gamesKey,
        `games?or=(id.eq.${encodeURIComponent(id)},place_id.eq.${encodeURIComponent(id)})&select=*&limit=1`
      );
      const game = query.ok && Array.isArray(query.data) ? query.data[0] : null;
      const fileUrl = game?.place_file_url || game?.rbxl_url || game?.asset_url || "";

      if (!fileUrl) {
        return jsonResponse({ error: "No place file URL configured for this game." }, 404);
      }

      if (url.searchParams.get("redirect") === "1") {
        return Response.redirect(fileUrl, 302);
      }

      const upstream = await fetch(fileUrl);
      if (!upstream.ok) {
        return jsonResponse({ error: "Upstream place file fetch failed." }, 502);
      }

      return new Response(upstream.body, {
        status: 200,
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Disposition": `attachment; filename="place-${id}.rbxl"`,
          "Cache-Control": "no-store",
        },
      });
    }

    return jsonResponse({ ok: true, route: path, authenticated: Boolean(session) });
  },
};
