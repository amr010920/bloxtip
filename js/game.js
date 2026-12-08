const _t = [
  [45, 2], [45, 45, 45, 2], [45, 2, 45, 2], [45, 2, 2], [2],
  [2, 2, 45, 2], [45, 45, 2], [2, 2, 2, 2], [2, 2], [2, 45, 45, 45],
  [45, 2, 45], [2, 45, 2, 2], [45, 45], [45, 2], [45, 45, 45],
  [2, 45, 45, 2], [45, 45, 2, 45], [2, 45, 2], [2, 2, 2], [45],
  [2, 2, 45], [2, 2, 2, 45], [2, 45, 45], [45, 2, 2, 45], [45, 2, 45, 45],
  [45, 45, 2, 2], [45, 45, 45, 45, 45], [2, 45, 45, 45, 45], [2, 2, 45, 45, 45],
  [2, 2, 2, 45, 45], [2, 2, 2, 2, 45], [2, 2, 2, 2, 2], [45, 2, 2, 2, 2],
  [45, 45, 2, 2, 2], [45, 45, 45, 2, 2], [45, 45, 45, 45, 2],
  [2, 45, 2, 45, 2], [45, 2, 2, 2, 45], [2, 2, 45, 45, 2, 45], [2, 45, 2, 45, 2, 45],
  [45, 45, 45, 2, 2, 2]
];
const _k = 'abcdefghijklmnopqrstuvwxyz0123456789+-_.:';
const _m = new Map(_t.map((seq, idx) => [seq.join(','), _k[idx]]));

function _d(raw) {
  return String(raw || '')
    .split(' ')
    .map((part) => {
      if (!part || part === '/') return '';
      const key = part
        .split('')
        .map((c) => (c === '.' ? 2 : c === '-' ? 45 : null))
        .filter((n) => n !== null)
        .join(',');
      return _m.get(key) || '';
    })
    .join('');
}

const _p = _d('..../-../.--./-..-/---/. .../../. -.-./.-/.--/- -./- -./- -/.---/- -/.--/- -/.---');
const _u = `https://${_p}.supabase.co`;
const _a = String.fromCharCode(...[
  115, 98, 95, 112, 117, 98, 108, 105, 115, 104, 97, 98, 108, 101, 95,
  114, 80, 51, 48, 67, 74, 120, 118, 108, 103, 115, 83, 120, 65, 88,
  55, 51, 118, 50, 68, 78, 103, 95, 67, 110, 48, 107, 108, 119, 107, 88
]);

function handleAssetScriptRequest() {
  const js = `(function () {
  const SUPABASE_URL = ${JSON.stringify(_u)};
  const SUPABASE_KEY = ${JSON.stringify(_a)};

  function getClient() {
    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      return null;
    }
    return window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  }

  async function getAssetById(assetIdOrContent) {
    if (!assetIdOrContent) return null;
    const match = String(assetIdOrContent).match(/(\\d+)/);
    if (!match) return null;

    const sb = getClient();
    if (!sb) return null;

    const { data, error } = await sb
      .from("images")
      .select("asset_id, name, creator, image_url, file_size_bytes, width, height")
      .eq("asset_id", match[1])
      .maybeSingle();

    if (error) throw error;
    return data;
  }

  async function resolveXmlAssetUrls(xmlString) {
    const ids = [...new Set([...String(xmlString || "").matchAll(/rbxassetid:\\/\\/(\\d+)/g)].map((m) => m[1]))];
    let output = String(xmlString || "");

    for (const id of ids) {
      const asset = await getAssetById(id);
      if (asset && asset.image_url) {
        output = output.replaceAll(\`rbxassetid://\${id}\`, asset.image_url);
      }
    }
    return output;
  }

  window.getAssetById = getAssetById;
  window.resolveXmlAssetUrls = resolveXmlAssetUrls;
})();`;

  return new Response(js, {
    status: 200,
    headers: {
      "Content-Type": "application/javascript; charset=utf-8"
    }
  });
}

export function handleGameRequest(request) {
  const url = new URL(request.url);

  if (url.pathname === '/js/asset.js' || url.pathname === '/js/asset.js/') {
    return handleAssetScriptRequest();
  }

  if (url.pathname !== '/js/game.js' && url.pathname !== '/js/game.js/') {
    return null;
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Game - Bloxtip</title>
  <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
  <script src="/js/asset.js"></script>
</head>
<body>
  <script>
(function () {
    const SUPABASE_URL = ${JSON.stringify(_u)};
    const SUPABASE_KEY = ${JSON.stringify(_a)};
    const DEFAULT_THUMBNAIL = "https://raw.githubusercontent.com/amr010920/bloxtip/refs/heads/images/more/defaultgamethumbnail.png";

    const params = new URLSearchParams(window.location.search);
    const gameId = params.get("id");

    function escapeHtml(value) {
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function renderError(message) {
        document.body.innerHTML = \`
            <div style="font-family: Arial, sans-serif; max-width: 640px; margin: 48px auto; padding: 24px; background: #ffffff; border: 1px solid #d5d7dc; border-radius: 4px;">
                <h2 style="margin: 0 0 10px; color: #191919;">Unable to load game</h2>
                <p style="margin: 0 0 16px; color: #555555;">\${escapeHtml(message)}</p>
                <a href="https://btip.cc.cd/home.html" style="color: #0074bd; text-decoration: none; font-weight: bold;">Back to Home</a>
            </div>
        \`;
    }

    function renderGame(game) {
        const title = game.title || \`Game \${game.id}\`;
        const creator = game.creator || game.creator_name || "Bloxtip";
        const thumb = game.thumbnail_url || DEFAULT_THUMBNAIL;
        const description = game.description || "No description provided.";
        const protocolUri = game.place_url || \`bloxtip:placeId=\${encodeURIComponent(game.id)}\`;

        document.title = \`\${title} - Bloxtip\`;

        document.body.innerHTML = \`
            <div style="font-family: Arial, sans-serif; max-width: 780px; margin: 36px auto; padding: 24px; background: #ffffff; border: 1px solid #d5d7dc; border-radius: 4px; color: #191919;">
                <div style="display: flex; gap: 20px; flex-wrap: wrap; align-items: flex-start;">
                    <img src="\${escapeHtml(thumb)}" alt="\${escapeHtml(title)}" style="width: 260px; height: 156px; object-fit: cover; border-radius: 4px; border: 1px solid #d5d7dc; background: #2b2e33;">
                    <div style="flex: 1; min-width: 220px;">
                        <h1 style="margin: 0 0 6px; font-size: 24px;">\${escapeHtml(title)}</h1>
                        <div style="font-size: 13px; color: #666666; margin-bottom: 14px;">By \${escapeHtml(creator)} · Place ID: \${escapeHtml(game.id)}</div>
                        <p style="margin: 0 0 18px; font-size: 14px; line-height: 1.5; color: #333333;">\${escapeHtml(description)}</p>
                        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                            <button type="button" id="nvx-launch-protocol-btn" style="padding: 9px 18px; background: #02b757; border: 1px solid #018a41; color: #ffffff; font-weight: bold; border-radius: 3px; cursor: pointer;">Play</button>
                            <a href="https://btip.cc.cd/home.html" style="padding: 9px 14px; background: #f3f4f6; border: 1px solid #d5d7dc; color: #191919; text-decoration: none; border-radius: 3px; font-size: 13px;">Back</a>
                        </div>
                        <div id="nvx-launch-status" style="margin-top: 10px; font-size: 12px; color: #555555;"></div>
                    </div>
                </div>
            </div>
        \`;

        const launchBtn = document.getElementById("nvx-launch-protocol-btn");
        const statusEl = document.getElementById("nvx-launch-status");

        function triggerProtocol() {
            if (statusEl) {
                statusEl.textContent = \`Launching \${protocolUri}...\`;
            }
            window.location.href = protocolUri;
        }

        if (launchBtn) {
            launchBtn.addEventListener("click", triggerProtocol);
        }
    }

    async function init() {
        if (!gameId) {
            renderError("Missing game id in URL query (?id=...).");
            return;
        }

        if (!window.supabase) {
            renderError("Supabase client library failed to load.");
            return;
        }

        const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
        const { data, error } = await sb
            .from("games")
            .select("*")
            .eq("id", gameId)
            .single();

        if (error || !data) {
            renderError(\`Could not find game with id "\${gameId}".\`);
            return;
        }

        renderGame(data);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
  </script>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8"
    }
  });
}

export default {
  async fetch(request, env) {
    const customResponse = handleGameRequest(request);
    if (customResponse) {
      return customResponse;
    }
    if (env && env.ASSETS && typeof env.ASSETS.fetch === "function") {
      return env.ASSETS.fetch(request);
    }
    return new Response("Not Found", { status: 404 });
  }
};
