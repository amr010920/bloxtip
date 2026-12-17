function luaString(val) {
  return JSON.stringify(String(val ?? ""));
}

export function buildJoinLua({ host, port, playerName, userId, lobbyId }) {
  return `local SERVER_HOST = ${luaString(host || "127.0.0.1")}
local SERVER_PORT = ${Number(port) || 53640}
local PLAYER_NAME = ${luaString(playerName || "Player")}
local USER_ID = ${Number(userId) || 0}
local LOBBY_ID = ${luaString(lobbyId || "lobby_101")}

local function tryCall(fn, ...)
  local ok, res = pcall(fn, ...)
  if not ok then
    print("bloxtip join err: " .. tostring(res))
    return nil
  end
  return res
end

local players = game:GetService("Players")
local runService = game:GetService("RunService")

local player = players.LocalPlayer
if not player then
  player = tryCall(function() return players:CreateLocalPlayer(USER_ID) end)
end
if not player then
  player = tryCall(function() return players:createLocalPlayer(USER_ID) end)
end
if player and PLAYER_NAME ~= "" then
  tryCall(function() player.Name = PLAYER_NAME end)
end

if not tryCall(function() runService:Run() end) then
  tryCall(function() runService:run() end)
end

local netClient = tryCall(function() return game:GetService("NetworkClient") end)
if netClient then
  local connected = tryCall(function()
    return netClient:PlayerConnect(USER_ID, SERVER_HOST, SERVER_PORT)
  end)
  if not connected then
    connected = tryCall(function()
      return netClient:Connect(SERVER_HOST, SERVER_PORT)
    end)
  end
  print("bloxtip join -> " .. SERVER_HOST .. ":" .. tostring(SERVER_PORT) .. " -> " .. tostring(connected))
end
`;
}

export async function handleJoin(request, env, url) {
  let host = url.searchParams.get("host") || "127.0.0.1";
  let port = Number(url.searchParams.get("port") || 53640);
  let lobbyId = url.searchParams.get("lobby_id") || "lobby_101";
  const serverId = url.searchParams.get("server_id");
  const playerName = url.searchParams.get("player") || "Player";
  const userId = Number(url.searchParams.get("user_id") || 0);

  if (serverId && env.SUPABASE_URL && env.SUPABASE_KEY) {
    const query = `${env.SUPABASE_URL}/rest/v1/servers_live?id=eq.${encodeURIComponent(serverId)}&select=*`;
    const res = await fetch(query, {
      headers: {
        apikey: env.SUPABASE_KEY,
        Authorization: `Bearer ${env.SUPABASE_KEY}`
      }
    });
    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows) && rows[0]) {
        host = rows[0].host || host;
        port = Number(rows[0].port || port);
        lobbyId = rows[0].lobby_id || lobbyId;
      }
    }
  }

  const wantsLua = url.searchParams.get("format") === "lua" || url.pathname.endsWith(".lua");
  return new Response(
    wantsLua
      ? buildJoinLua({ host, port, playerName, userId, lobbyId })
      : JSON.stringify({
          ok: true,
          target: { host, port, lobby_id: lobbyId },
          lua: buildJoinLua({ host, port, playerName, userId, lobbyId })
        }),
    {
      headers: {
        "Content-Type": wantsLua ? "text/plain; charset=utf-8" : "application/json",
        "Access-Control-Allow-Origin": "*"
      }
    }
  );
}
