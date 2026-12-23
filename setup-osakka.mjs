const CF_API = "https://api.cloudflare.com/client/v4";
const {
  CF_TOKEN,
  CF_ACCOUNT_ID,
  CF_ZONE_ID,
  SUPABASE_URL = "https://hdpxjesfeawnntjzttwj.supabase.co",
  SUPABASE_ANON_KEY = "sb_publishable_rP30CJxvlgsSxAX73v2DNg_Cn0klwkX",
  SUPABASE_SERVICE_KEY = "",
} = process.env;

const WORKER_NAME = "osakka-api";
const HOSTS = [
  "www.osakka.fun",
  "api.osakka.fun",
  "auth.osakka.fun",
  "m.osakka.fun",
  "assetgame.osakka.fun",
  "clientsettings.api.osakka.fun",
];

const WORKER_CODE = `
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.toLowerCase();

    if (path.includes("signup") || path.includes("register")) {
      return new Response(JSON.stringify({ errors: [{ message: "Signup disabled" }] }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (request.method === "POST" && (path.endsWith("/v2/login") || path.endsWith("/v1/login") || path.includes("/login"))) {
      const body = await request.json().catch(() => ({}));
      const identifier = String(body.username || body.cvalue || body.email || "").trim();
      const password = String(body.password || "");

      if (!identifier || !password) {
        return new Response(JSON.stringify({ errors: [{ code: 1, message: "Missing credentials." }] }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }

      const filter = identifier.includes("@")
        ? "email=eq." + encodeURIComponent(identifier)
        : "username=eq." + encodeURIComponent(identifier);

      const apiKey = env.SUPABASE_SERVICE_KEY || env.SUPABASE_ANON_KEY;
      const queryUrl = env.SUPABASE_URL + "/rest/v1/accounts?" + filter + "&select=id,username,email,password,robux,two_factor_enabled&limit=1";

      const dbRes = await fetch(queryUrl, {
        headers: {
          apikey: apiKey,
          Authorization: "Bearer " + apiKey,
        },
      });

      const rows = await dbRes.json().catch(() => []);
      const account = Array.isArray(rows) ? rows[0] : null;

      // Expects a hashed password in production; swap in timing-safe hash verification instead of plain ===
      if (!account || account.password !== password) {
        return new Response(JSON.stringify({
          errors: [{ code: 1, message: "Incorrect username or password." }],
        }), { status: 403, headers: { "Content-Type": "application/json" } });
      }

      const token = btoa(JSON.stringify({ id: account.id, u: account.username, exp: Date.now() + 86400000 }));
      return new Response(JSON.stringify({
        user: {
          id: account.id,
          name: account.username,
          displayName: account.username,
          robux: account.robux ?? 0,
        },
        isTwoStepVerificationEnabled: Boolean(account.two_factor_enabled),
      }), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Set-Cookie": ".ROBLOSECURITY=" + encodeURIComponent(token) + "; Domain=.osakka.fun; Path=/; HttpOnly; SameSite=Lax",
        },
      });
    }

    return new Response(JSON.stringify({ ok: true, host: url.hostname, path: url.pathname }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  },
};
`;

async function uploadWorker() {
  const bindings = [
    { type: "plain_text", name: "SUPABASE_URL", text: SUPABASE_URL },
    { type: "plain_text", name: "SUPABASE_ANON_KEY", text: SUPABASE_ANON_KEY },
  ];
  if (SUPABASE_SERVICE_KEY) {
    bindings.push({ type: "secret_text", name: "SUPABASE_SERVICE_KEY", text: SUPABASE_SERVICE_KEY });
  }

  const form = new FormData();
  form.append(
    "metadata",
    JSON.stringify({
      main_module: "worker.js",
      compatibility_date: "2026-01-01",
      bindings,
    })
  );
  form.append("worker.js", new Blob([WORKER_CODE], { type: "application/javascript+module" }), "worker.js");

  const res = await fetch(`${CF_API}/accounts/${CF_ACCOUNT_ID}/workers/scripts/${WORKER_NAME}`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${CF_TOKEN}` },
    body: form,
  });
  const data = await res.json();
  if (!data.success) throw new Error(`Worker upload failed: ${JSON.stringify(data.errors)}`);
}

async function attachDomains() {
  for (const hostname of HOSTS) {
    const res = await fetch(`${CF_API}/accounts/${CF_ACCOUNT_ID}/workers/domains`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${CF_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        hostname,
        service: WORKER_NAME,
        zone_id: CF_ZONE_ID,
      }),
    });
    const data = await res.json();
    if (!data.success) throw new Error(`Domain ${hostname} failed: ${JSON.stringify(data.errors)}`);
    console.log("Attached:", hostname);
  }
}

await uploadWorker();
await attachDomains();
