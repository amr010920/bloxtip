async function queryAccounts(env, queryString) {
  const baseUrl = env.SUPABASE_URL.replace(/\/+$/, "");
  const endpoint = `${baseUrl}/rest/v1/accounts?${queryString}`;
  const res = await fetch(endpoint, {
    headers: {
      apikey: env.SUPABASE_KEY,
      Authorization: `Bearer ${env.SUPABASE_KEY}`,
      "Content-Type": "application/json"
    }
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error(`[SUPABASE ERROR] accounts: ${res.status} ${errText}`);
    return null;
  }

  return res.json();
}

function jsonResponse(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...extraHeaders
    }
  });
}

function getCookieValue(request, name) {
  const cookieHeader = request.headers.get("Cookie") || "";
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${escaped}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const host = url.hostname.toLowerCase();
    const path = url.pathname;

    console.log(`[CLIENT] ${request.method} ${host}${path}${url.search}`);

    // 1. Client settings / mobile app version checks
    if (path.includes("/v1/settings/") || path.includes("/mobileapi/check-app-version")) {
      return jsonResponse({
        applicationSettings: {},
        data: { UpgradeAction: "None" }
      });
    }

    // 2. Login endpoint (POST /v2/login or /mobileapi/login)
    if ((path === "/v2/login" || path === "/mobileapi/login") && request.method === "POST") {
      let username = "";
      let password = "";

      const contentType = request.headers.get("Content-Type") || "";
      if (contentType.includes("application/json")) {
        const body = await request.json().catch(() => ({}));
        username = (body.username || body.cvalue || "").trim();
        password = body.password || "";
      } else {
        const form = await request.formData().catch(() => null);
        if (form) {
          username = String(form.get("username") || form.get("cvalue") || "").trim();
          password = String(form.get("password") || "");
        }
      }

      if (!username || !password) {
        return jsonResponse({ errors: [{ code: 1, message: "Incorrect username or password." }] }, 403);
      }

      const rows = await queryAccounts(
        env,
        `select=id,username,password,robux&username=eq.${encodeURIComponent(username)}&limit=1`
      );

      if (!rows || rows.length === 0 || rows[0].password !== password) {
        return jsonResponse({ errors: [{ code: 1, message: "Incorrect username or password." }] }, 403);
      }

      const account = rows[0];
      const sessionCookie = `.ROBLOSECURITY=${encodeURIComponent(account.username)}; Path=/; Domain=.btip.cc.cd; HttpOnly; Secure; SameSite=None`;

      return jsonResponse(
        {
          user: {
            id: account.id,
            name: account.username,
            displayName: account.username
          },
          twoStepVerificationData: null,
          isBanned: false
        },
        200,
        { "Set-Cookie": sessionCookie }
      );
    }

    // 3. Authenticated user / mobile userinfo check
    if (path === "/v1/users/authenticated" || path.includes("/mobileapi/userinfo")) {
      const savedUsername = getCookieValue(request, ".ROBLOSECURITY");
      if (!savedUsername) {
        return jsonResponse(
          { errors: [{ code: 0, message: "Authorization has been denied for this request." }] },
          401
        );
      }

      const rows = await queryAccounts(
        env,
        `select=id,username,robux&username=eq.${encodeURIComponent(savedUsername)}&limit=1`
      );

      if (!rows || rows.length === 0) {
        return jsonResponse(
          { errors: [{ code: 0, message: "Authorization has been denied for this request." }] },
          401
        );
      }

      const account = rows[0];
      return jsonResponse({
        id: account.id,
        UserID: account.id,
        name: account.username,
        UserName: account.username,
        displayName: account.username,
        RobuxBalance: account.robux ?? 0,
        TicketsBalance: 0,
        IsAnyBuildersClubMember: false,
        ThumbnailUrl: ""
      });
    }

    // 4. Lookup user profile by ID (/v1/users/:id)
    const userIdMatch = path.match(/^\/v1\/users\/(\d+)$/);
    if (userIdMatch && request.method === "GET") {
      const userId = userIdMatch[1];
      const rows = await queryAccounts(
        env,
        `select=id,username,description,created_at&id=eq.${encodeURIComponent(userId)}&limit=1`
      );

      if (!rows || rows.length === 0) {
        return jsonResponse({ errors: [{ code: 3, message: "The user id is invalid." }] }, 404);
      }

      const account = rows[0];
      return jsonResponse({
        id: account.id,
        name: account.username,
        displayName: account.username,
        description: account.description || "",
        created: account.created_at || "2020-01-01T00:00:00.000Z",
        isBanned: false
      });
    }

    // Fallback logger for any additional routes the 2020 client hits
    return jsonResponse({
      ok: true,
      host,
      path,
      message: "Unhandled endpoint logged"
    });
  }
};
