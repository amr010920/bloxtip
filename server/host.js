function luaString(val) {
  return JSON.stringify(String(val ?? ""));
}

export function buildHostLua({ port, mapPath, lobbyId, year }) {
  return `local SERVER_PORT = ${Number(port) || 53640}
local MAP_PATH = ${luaString(mapPath || "")}
local LOBBY_ID = ${luaString(lobbyId || "lobby_101")}
local CLIENT_YEAR = ${luaString(year || "2013")}

local function tryCall(fn, ...)
  local ok, res = pcall(fn, ...)
  if not ok then
    print("bloxtip host err: " .. tostring(res))
    return nil
  end
  return res
end

if MAP_PATH ~= "" then
  tryCall(function() game:Load(MAP_PATH) end)
end

local runService = game:GetService("RunService")
if not tryCall(function() runService:Run() end) then
  tryCall(function() runService:run() end)
end

local netServer = tryCall(function() return game:GetService("NetworkServer") end)
if netServer then
  local started = tryCall(function() return netServer:Start(SERVER_PORT) end)
  if not started then
    started = tryCall(function() return netServer:start(SERVER_PORT) end)
  end
  print("bloxtip host started on port " .. tostring(SERVER_PORT) .. " -> " .. tostring(started))
end

local players = game:GetService("Players")
players.PlayerAdded:connect(function(plr)
  print("bloxtip player joined: " .. tostring(plr and plr.Name))
  pcall(function()
    if plr then plr:LoadCharacter() end
  end)
end)

while true do
  wait(5)
end
`;
}

export async function handleHost(request, env, url) {
  let payload = {};
  if (request.method === "POST") {
    try {
      payload = await request.json();
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
        status: 400,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*"
        }
      });
    }
  }

  const host = payload.host || url.searchParams.get("host") || "127.0.0.1";
  const port = Number(payload.port || url.searchParams.get("port") || 53640);
  const year = payload.year || url.searchParams.get("year") || "2013";
  const mapPath = payload.map || url.searchParams.get("map") || "";
  const lobbyId = payload.lobby_id || url.searchParams.get("lobby_id") || `lobby_${port}`;
  const serverName = payload.name || url.searchParams.get("name") || `Server (${year})`;

  if (request.method === "POST" && env.SUPABASE_URL && env.SUPABASE_KEY) {
    await fetch(`${env.SUPABASE_URL}/rest/v1/servers_live`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: env.SUPABASE_KEY,
        Authorization: `Bearer ${env.SUPABASE_KEY}`,
        Prefer: "return=minimal"
      },
      body: JSON.stringify({
        name: serverName,
        host,
        port,
        year,
        lobby_id: lobbyId
      })
    });
  }

  const wantsLua = url.searchParams.get("format") === "lua" || url.pathname.endsWith(".lua");
  if (wantsLua) {
    return new Response(buildHostLua({ port, mapPath, lobbyId, year }), {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Access-Control-Allow-Origin": "*"
      }
    });
  }

  return new Response(
    JSON.stringify({
      ok: true,
      server: { name: serverName, host, port, year, lobby_id: lobbyId },
      lua: buildHostLua({ port, mapPath, lobbyId, year })
    }),
    {
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*"
      }
    }
  );
}
