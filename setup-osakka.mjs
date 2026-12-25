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
  return (url.searchParams.get("token") || url.searchParams.get("suggest") || "").trim();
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

function buildCookieHeader(token) {
  return `.ROBLOSECURITY=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800`;
}

function defaultAvatarUrl(origin) {
  return "https://raw.githubusercontent.com/amr010920/bloxtip/refs/heads/images/more/defaultgamethumbnail.png";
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

    const token = extractToken(request, url);
    const session = token && cfg.secret ? await verifyToken(token, cfg.secret) : null;

    if (method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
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
        return jsonResponse(settings, 200, {}, request);
      }
      return jsonResponse(
        {
          applicationName: url.searchParams.get("applicationName") || "iOSApp",
          applicationSettings: settings,
        },
        200,
        {},
        request
      );
    }

    if (
      method === "POST" &&
      (lowerPath === "/v2/signup" ||
        lowerPath === "/v1/signup" ||
        lowerPath === "/signup" ||
        lowerPath === "/register" ||
        lowerPath === "/mobileapi/signup")
    ) {
      return jsonResponse({ ok: false, message: "Signup is disabled." }, 403, {}, request);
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
        return jsonResponse({ ok: false, message: "Missing username or password." }, 403, {}, request);
      }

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
        return jsonResponse(
          { ok: false, message: "Incorrect username or password." },
          403,
          {},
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

      const extra = { "Set-Cookie": buildCookieHeader(signedToken) };

      if (lowerPath === "/mobileapi/login") {
        return jsonResponse(
          {
            Status: "OK",
            UserInfo: {
              UserID: account.id,
              UserName: account.username,
              RobuxBalance: account.robux ?? 0,
              TicketsBalance: 0,
              IsAnyBuildersClubMember: false,
              ThumbnailUrl: defaultAvatarUrl(origin),
            },
            token: signedToken,
            user: userObj,
          },
          200,
          extra,
          request
        );
      }

      return jsonResponse(
        {
          ok: true,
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
      if (!session) {
        return textResponse("Invalid or missing authentication ticket.", 403, {}, request);
      }
      return textResponse("OK", 200, { "Set-Cookie": buildCookieHeader(token) }, request);
    }

    if (
      method === "GET" &&
      (lowerPath === "/v1/users/authenticated" ||
        lowerPath === "/mobileapi/userinfo" ||
        lowerPath === "/my/account/json")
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
        return jsonResponse({ authenticated: false, user: null }, 401, {}, request);
      }

      if (lowerPath === "/mobileapi/userinfo") {
        return jsonResponse(
          {
            UserID: activeUser.id,
            UserName: activeUser.username,
            RobuxBalance: activeUser.robux ?? 0,
            TicketsBalance: 0,
            IsAnyBuildersClubMember: false,
            ThumbnailUrl: defaultAvatarUrl(origin),
          },
          200,
          {},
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
          {},
          request
        );
      }

      return jsonResponse({ authenticated: true, user: activeUser }, 200, {}, request);
    }

    if (method === "GET" && lowerPath === "/currency/balance") {
      return jsonResponse({ robux: session?.robux ?? 0, tickets: 0 }, 200, {}, request);
    }

    if (
      method === "GET" &&
      (lowerPath === "/games" ||
        lowerPath === "/v1/games" ||
        lowerPath === "/games/list" ||
        lowerPath === "/universes/list")
    ) {
      const limit = Math.min(Math.max(Number(url.searchParams.get("limit") || 25), 1), 100);
      const query = await supabaseFetch(cfg.gamesUrl, cfg.gamesKey, `games?select=*&limit=${limit}`);
      if (!query.ok || !Array.isArray(query.data)) {
        return jsonResponse(
          { data: [], error: "Failed to load games from Supabase.", status: query.status },
          query.status || 502,
          {},
          request
        );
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

      return jsonResponse({ previousPageCursor: null, nextPageCursor: null, data: games }, 200, {}, request);
    }

    if (
      method === "GET" &&
      (lowerPath === "/games/list-json" || lowerPath === "/mobileapi/games/list")
    ) {
      const limit = Math.min(
        Math.max(Number(url.searchParams.get("maxRows") || url.searchParams.get("limit") || 25), 1),
        100
      );
      const query = await supabaseFetch(cfg.gamesUrl, cfg.gamesKey, `games?select=*&limit=${limit}`);
      if (!query.ok || !Array.isArray(query.data)) {
        return jsonResponse([], query.status || 502, {}, request);
      }

      const list = query.data.map((g, idx) => {
        const placeId = g.place_id ?? g.id ?? idx + 1;
        const thumb =
          g.thumbnail_url ?? g.thumbnail ?? g.icon_url ?? g.game_thumbnail ?? defaultAvatarUrl(origin);
        return {
          PlaceID: placeId,
          GameId: g.universe_id ?? placeId,
          Name: g.name ?? g.title ?? "Untitled Game",
          CreatorName: g.creator_name ?? g.creator ?? "osakka",
          PlayerCount: Number(g.playing ?? g.player_count ?? 0),
          ImageUrl: thumb,
          GameDetailUrl: `${origin}/games/${placeId}`,
        };
      });

      return jsonResponse(list, 200, {}, request);
    }

    if (lowerPath === "/game/placelauncher.ashx") {
      const placeId = (url.searchParams.get("placeId") || url.searchParams.get("placeid") || "1").trim();
      const jobId = `osakka-${placeId}-2016`;
      const joinUrl = `${origin}/Game/Join.ashx?placeId=${encodeURIComponent(placeId)}&jobId=${encodeURIComponent(jobId)}`;
      return jsonResponse(
        {
          jobId,
          status: 2,
          joinScriptUrl: joinUrl,
          authenticationUrl: `${origin}/Login/Negotiate.ashx`,
          authenticationTicket: token || "",
          message: null,
        },
        200,
        {},
        request
      );
    }

    if (lowerPath === "/game/join.ashx") {
      const placeId = Number(url.searchParams.get("placeId") || 1);
      const userId = Number(session?.uid || 1);
      const userName = String(session?.username || "Guest");
      const joinScript = {
        ClientPort: 0,
        MachineAddress: url.hostname,
        ServerPort: 53640,
        PingUrl: "",
        PingInterval: 120,
        UserName: userName,
        SeleniumTestMode: false,
        UserId: userId,
        SuperSafeChat: false,
        CharacterAppearance: "",
        ClientTicket: "",
        GameId: String(url.searchParams.get("jobId") || `osakka-${placeId}-2016`),
        PlaceId: placeId,
        MeasurementUrl: "",
        WaitingForCharacterGuid: "00000000-0000-0000-0000-000000000000",
        BaseUrl: `${origin}/`,
        ChatStyle: "ClassicAndBubble",
        VendorId: 0,
        ScreenShotInfo: "",
        VideoInfo: "",
        CreatorId: 1,
        CreatorTypeEnum: "User",
        MembershipType: "None",
        AccountAge: 365,
        CookieStoreFirstTimePlayKey: "rbx_evt_ftp",
        CookieStoreFiveMinutePlayKey: "rbx_evt_fmp",
        CookieStoreEnabled: true,
        IsRobloxPlace: false,
        GenerateTeleportJoin: false,
        IsUnknownOrUnder13: false,
        SessionId: "",
        DataCenterId: 0,
        UniverseId: placeId,
        BrowserTrackerId: 0,
        UsePortraitMode: false,
        FollowUserId: 0,
      };
      return textResponse(`--rbxsig%osakka%\r\n${JSON.stringify(joinScript)}`, 200, {}, request);
    }

    if (lowerPath === "/thumbs/avatar.ashx" || lowerPath === "/thumbs/asset.ashx") {
      return Response.redirect(defaultAvatarUrl(origin), 302);
    }

    if (
      method === "GET" &&
      (lowerPath === "/asset" || lowerPath === "/v1/asset" || lowerPath === "/place-file")
    ) {
      const id = (url.searchParams.get("id") || url.searchParams.get("placeId") || "").trim();
      if (!id) return jsonResponse({ error: "Missing place/asset id." }, 400, {}, request);

      const query = await supabaseFetch(
        cfg.gamesUrl,
        cfg.gamesKey,
        `games?or=(id.eq.${encodeURIComponent(id)},place_id.eq.${encodeURIComponent(id)})&select=*&limit=1`
      );
      const game = query.ok && Array.isArray(query.data) ? query.data[0] : null;
      const fileUrl = game?.place_file_url || game?.rbxl_url || game?.asset_url || "";

      if (!fileUrl) {
        return jsonResponse({ error: "No place file URL configured for this game." }, 404, {}, request);
      }

      if (url.searchParams.get("redirect") === "1") {
        return Response.redirect(fileUrl, 302);
      }

      const upstream = await fetch(fileUrl);
      if (!upstream.ok) {
        return jsonResponse({ error: "Upstream place file fetch failed." }, 502, {}, request);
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

    if (
      lowerPath.startsWith("/v1/") ||
      lowerPath.startsWith("/v2/") ||
      lowerPath.startsWith("/mobileapi/")
    ) {
      return jsonResponse({ ok: false, error: "Not found", route: path }, 404, {}, request);
    }

    if (env.ASSETS && typeof env.ASSETS.fetch === "function") {
      return env.ASSETS.fetch(request);
    }

    return jsonResponse({ ok: false, error: "Not found", route: path }, 404, {}, request);
  },
};
