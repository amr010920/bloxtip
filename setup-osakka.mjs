import forbidden from "./hide.json";

const SUPABASE = "https://hdpxjesfeawnntjzttwj.supabase.co";
const PUBLIC_KEY = "sb_publishable_rP30CJxvlgsSxAX73v2DNg_Cn0klwkX";
const LOGO = "https://raw.githubusercontent.com/amr010920/bloxtip/refs/heads/images/more/Untitled-removebg-preview.png";
const WEEK = 604800;
const enc = new TextEncoder();

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-CSRF-TOKEN": "osaka-csrf-2016", ...headers },
  });

const text = (body, status = 200, headers = {}) =>
  new Response(body, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", ...headers } });

const fail = (message, status) => json({ ok: false, Status: "Error", message }, status);

const clean = (p) =>
  decodeURIComponent(p).toLowerCase().replace(/\\/g, "/").replace(/\/+/g, "/").replace(/\.html$/, "").replace(/\/$/, "");

function isForbidden(pathname) {
  let path;
  try { path = clean(pathname); } catch { return true; }
  return forbidden.some((f) => (f.endsWith("/") ? (path + "/").startsWith(clean(f) + "/") : path === clean(f)));
}

const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const hmac = (secret) => crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);

async function signToken(account, secret) {
  const payload = b64(enc.encode(JSON.stringify({ uid: account.id, username: account.username, exp: Date.now() + WEEK * 1000 })));
  return `${payload}.${b64(await crypto.subtle.sign("HMAC", await hmac(secret), enc.encode(payload)))}`;
}

async function readToken(token, secret) {
  try {
    const [payload, sig] = token.split(".");
    if (!(await crypto.subtle.verify("HMAC", await hmac(secret), unb64(sig), enc.encode(payload)))) return null;
    const data = JSON.parse(new TextDecoder().decode(unb64(payload)));
    return Date.now() < data.exp ? data : null;
  } catch {
    return null;
  }
}

function getToken(request, url) {
  const auth = request.headers.get("authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  const cookie = /(?:^|;\s*)\.ROBLOSECURITY=([^;]+)/.exec(request.headers.get("cookie") || "");
  return cookie ? decodeURIComponent(cookie[1]) : url.searchParams.get("ticket") || url.searchParams.get("suggest") || "";
}

const cookie = (value, age) => `.ROBLOSECURITY=${value}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Lax`;

async function db(env, query, row) {
  const key = env.SUPABASE_SERVICE_KEY || env.SUPABASE_ANON_KEY || PUBLIC_KEY;
  const headers = { apikey: key, "Content-Type": "application/json", Prefer: "return=representation" };
  if (key.startsWith("eyJ") || key.startsWith("sb_publishable_")) headers.Authorization = `Bearer ${key}`;
  const res = await fetch(`${env.SUPABASE_URL || SUPABASE}/rest/v1/${query}`, {
    method: row ? "POST" : "GET",
    headers,
    body: row ? JSON.stringify(row) : undefined,
  });
  if (!res.ok) console.log("SUPABASE", res.status, await res.clone().text());
  return res.ok ? res.json() : null;
}

async function credentials(request) {
  const body = await request.text();
  try { return JSON.parse(body) || {}; } catch { return Object.fromEntries(new URLSearchParams(body)); }
}

const userInfo = (a) => ({
  UserID: a.id,
  UserName: a.username,
  RobuxBalance: a.robux ?? 0,
  TicketsBalance: 0,
  IsAnyBuildersClubMember: false,
  ThumbnailUrl: LOGO,
});

async function loggedIn(account, secret) {
  const token = await signToken(account, secret);
  return json({ ok: true, Status: "OK", UserInfo: userInfo(account), token, isTwoStepVerificationEnabled: false }, 200, {
    "Set-Cookie": cookie(token, WEEK),
  });
}

const game = (g, origin) => ({
  PlaceID: g.id,
  placeId: g.id,
  universeId: g.id,
  Name: g.title || "Untitled Game",
  CreatorName: g.creator_name || g.creator || "osaka",
  description: g.description || "",
  votes: g.votes || 0,
  visits: g.visits || 0,
  PlayerCount: 0,
  ImageUrl: /^https?:\/\//i.test(g.thumbnail_url || "") ? g.thumbnail_url : LOGO,
  GameDetailUrl: `${origin}/games/${g.id}`,
});

const escapeHtml = (v) => String(v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const gamePage = (g) =>
  new Response(
    `<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(g.Name)} - osaka</title><body style="font-family:Arial;margin:16px;text-align:center"><img src="${escapeHtml(g.ImageUrl)}" style="max-width:100%"><h2>${escapeHtml(g.Name)}</h2><p>By ${escapeHtml(g.CreatorName)}</p><a href="/games/start?placeid=${Number(g.PlaceID)}" style="display:block;padding:16px;background:#02b757;color:#fff;border-radius:6px;text-decoration:none;font-size:20px">Play</a><p>${escapeHtml(g.description)}</p></body>`,
    { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }
  );

const COLUMNS = "id,title,creator,creator_name,description,votes,visits,thumbnail_url";

function fromSite(request) {
  const origin = new URL(request.url).origin;
  const dest = request.headers.get("sec-fetch-dest");
  if (dest) {
    return request.headers.get("sec-fetch-site") === "same-origin" && ["script", "style", "image", "font", "empty"].includes(dest);
  }
  return (request.headers.get("referer") || "").startsWith(origin + "/");
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = url.origin;
    const path = url.pathname.toLowerCase().replace(/(.)\/+$/, "$1");
    const method = request.method;

    if (url.hostname.startsWith("ecsv2.")) return text("");
    if (isForbidden(url.pathname) && !fromSite(request)) return text("Forbidden", 403);

    if (path === "/setting/quietget/iosappsettings" || path === "/setting/quietget/clientappsettings") {
      return json({ DFIntTaskSchedulerTargetFps: "60", FFlagUseLuaMemoryPool: "False" });
    }
    if (path === "/mobileapi/check-app-version") return json({ data: { UpgradeAction: "None" } });
    if (path === "/mobileapi/device-token") return json({ success: true });
    if (path === "/mobileapi/logout") return json({ success: true }, 200, { "Set-Cookie": cookie("", 0) });

    const isLogin = method === "POST" && ["/mobileapi/login", "/v1/login", "/v2/login", "/login"].includes(path);
    const isSignup = method === "POST" && ["/mobileapi/signup", "/v1/signup", "/v2/signup", "/signup"].includes(path);

    const token = getToken(request, url);
    const session = token && env.SESSION_SECRET ? await readToken(token, env.SESSION_SECRET) : null;

    if (isLogin || isSignup) {
      if (!env.SESSION_SECRET) return fail("SESSION_SECRET is not set.", 500);
      const body = await credentials(request);
      const username = String(body.username || body.Username || body.cvalue || "").trim();
      const password = String(body.password || body.Password || "");
      if (!/^[A-Za-z0-9_]{3,20}$/.test(username) || password.length < 4) return fail("Invalid username or password.", 403);

      const found = await db(env, `accounts?username=eq.${username}&select=id,username,password,robux&limit=1`);
      if (!found) return fail("Database error.", 502);
      if (isLogin) {
        return found[0] && found[0].password === password ? loggedIn(found[0], env.SESSION_SECRET) : fail("Invalid login.", 403);
      }
      if (found[0]) return fail("Username already exists.", 409);
      const created = await db(env, "accounts", { username, password, robux: 0 });
      return created?.[0] ? loggedIn(created[0], env.SESSION_SECRET) : fail("Could not create account.", 502);
    }

    if (["/mobileapi/userinfo", "/users/account-info", "/my/account/json", "/v1/users/authenticated", "/currency/balance", "/my/balance"].includes(path)) {
      if (!session) return fail("Not logged in.", 401);
      const rows = await db(env, `accounts?id=eq.${encodeURIComponent(session.uid)}&select=id,username,robux&limit=1`);
      if (!rows?.[0]) return fail("Account not found.", 401);
      const a = rows[0];
      if (path === "/mobileapi/userinfo") return json(userInfo(a));
      return json({
        id: a.id, name: a.username, displayName: a.username,
        UserId: a.id, Username: a.username, Name: a.username, DisplayName: a.username,
        RobuxBalance: a.robux ?? 0, TicketsBalance: 0, robux: a.robux ?? 0, Robux: a.robux ?? 0,
        IsEmailVerified: true, HasValidEmail: true,
      });
    }

    if (path === "/login/negotiate.ashx") {
      return session ? text("OK", 200, { "Set-Cookie": cookie(token, WEEK) }) : text("Not logged in", 403);
    }
    if (path === "/game/getauthticket") return session ? text(token) : text("Not logged in", 403);
    if (path === "/game/visit.ashx" || path === "/game/presence.ashx") return json({ status: "OK" });

    const placeId = Number(url.searchParams.get("placeId") || url.searchParams.get("placeid") || 1) || 1;

    if (path === "/game/placelauncher.ashx") {
      if (!session) return text("Not logged in", 403);
      return json({
        jobId: `osaka-job-${placeId}`,
        status: 2,
        joinScriptUrl: `${origin}/game/join.ashx?placeId=${placeId}`,
        authenticationUrl: `${origin}/login/negotiate.ashx`,
        authenticationTicket: token,
        message: "Loading",
      });
    }

    if (path === "/game/join.ashx") {
      if (!session) return text("Not logged in", 403);
      return json({
        ClientPort: 0,
        MachineAddress: env.GAME_SERVER_IP || "127.0.0.1",
        ServerPort: Number(env.GAME_SERVER_PORT || 53640),
        PingUrl: "",
        PingInterval: 20,
        UserName: session.username,
        UserId: session.uid,
        SeleniumMode: false,
        SuperSafeChat: false,
        CharacterAppearance: `${origin}/v1/avatar-fetch?userId=${session.uid}`,
        ClientTicket: token,
        GameId: placeId,
        PlaceId: placeId,
        BaseUrl: `${origin}/`,
        ChatStyle: "ClassicAndBubble",
        AccountAge: 365,
        MembershipType: "None",
        IsRobloxPlace: false,
      });
    }

    if (path === "/v1/avatar-fetch") {
      return json({
        resolvedAvatarType: "R6",
        equippedGear: [],
        backpackGear: [],
        assetIds: [],
        bodyColors: { headColorId: 24, torsoColorId: 23, rightArmColorId: 24, leftArmColorId: 24, rightLegColorId: 119, leftLegColorId: 119 },
        scales: { height: 1, width: 1, head: 1, depth: 1, proportion: 0, bodyType: 0 },
      });
    }

    if (path === "/thumbs/avatar.ashx") return Response.redirect(LOGO, 302);
    if (path === "/asset" && url.searchParams.get("id")) {
      return Response.redirect(`${env.SUPABASE_URL || SUPABASE}/storage/v1/object/public/develop-assets/${encodeURIComponent(url.searchParams.get("id"))}`, 302);
    }
    if (/^\/v1\/users\/\d+\/friends$/.test(path)) return json({ data: [] });

    if (path === "/games/list-json" || path === "/games/list-data") {
      const q = (url.searchParams.get("q") || url.searchParams.get("keyword") || "").toLowerCase();
      const rows = await db(env, `games?select=${COLUMNS}&order=id.asc&limit=100`);
      if (!rows) return fail("Database error.", 502);
      const games = rows.map((g) => game(g, origin)).filter((g) => g.Name.toLowerCase().includes(q));
      return json({ games, Games: games });
    }

    const match = /^\/games\/(\d+)(\/[^/]*)?$/.exec(path);
    if (match) {
      const rows = await db(env, `games?id=eq.${match[1]}&select=${COLUMNS}&limit=1`);
      return rows?.[0] ? gamePage(game(rows[0], origin)) : text("Game not found", 404);
    }

    console.log("PASS", method, url.hostname, url.pathname);
    const asset = await env.ASSETS.fetch(request);
    if (!isForbidden(url.pathname)) return asset;
    const response = new Response(asset.body, asset);
    response.headers.set("Cache-Control", "no-store");
    return response;
  },
};
