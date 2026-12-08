(function () {
  const _p = [104, 100, 112, 120, 106, 101, 115, 102, 101, 97, 119, 110, 110, 116, 106, 122, 116, 116, 119, 106];
  const _k = [115, 98, 95, 112, 117, 98, 108, 105, 115, 104, 97, 98, 108, 101, 95, 114, 80, 51, 48, 67, 74, 120, 118, 108, 103, 115, 83, 120, 65, 88, 55, 51, 118, 50, 68, 78, 103, 95, 67, 110, 48, 107, 108, 119, 107, 88];
  const _d = (codes) => String.fromCharCode.apply(null, codes);

  const SUPABASE_URL = "https://" + _d(_p) + ".supabase.co";
  const SUPABASE_KEY = _d(_k);
  const DEFAULT_THUMBNAIL = "https://raw.githubusercontent.com/amr010920/bloxtip/refs/heads/images/more/defaultgamethumbnail.png";

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderError(message) {
    if (typeof document === "undefined" || !document.body) return;
    document.body.innerHTML =
      '<div style="font-family: Arial, sans-serif; max-width: 640px; margin: 48px auto; padding: 24px; background: #ffffff; border: 1px solid #d5d7dc; border-radius: 4px;">' +
        '<h2 style="margin: 0 0 10px; color: #191919;">Unable to load game</h2>' +
        '<p style="margin: 0 0 16px; color: #555555;">' + escapeHtml(message) + "</p>" +
        '<a href="https://btip.cc.cd/home.html" style="color: #0074bd; text-decoration: none; font-weight: bold;">Back to Home</a>' +
      "</div>";
  }

  function renderGame(game) {
    if (typeof document === "undefined" || !document.body) return;

    const title = game.title || ("Game " + game.id);
    const creator = game.creator || game.creator_name || "Bloxtip";
    const thumb = game.thumbnail_url || DEFAULT_THUMBNAIL;
    const description = game.description || "No description provided.";
    const protocolUri = game.place_url || ("bloxtip:placeId=" + encodeURIComponent(game.id));

    document.title = title + " - Bloxtip";

    document.body.innerHTML =
      '<div style="font-family: Arial, sans-serif; max-width: 780px; margin: 36px auto; padding: 24px; background: #ffffff; border: 1px solid #d5d7dc; border-radius: 4px; color: #191919;">' +
        '<div style="display: flex; gap: 20px; flex-wrap: wrap; align-items: flex-start;">' +
          '<img src="' + escapeHtml(thumb) + '" alt="' + escapeHtml(title) + '" style="width: 260px; height: 156px; object-fit: cover; border-radius: 4px; border: 1px solid #d5d7dc; background: #2b2e33;">' +
          '<div style="flex: 1; min-width: 220px;">' +
            '<h1 style="margin: 0 0 6px; font-size: 24px;">' + escapeHtml(title) + "</h1>" +
            '<div style="font-size: 13px; color: #666666; margin-bottom: 14px;">By ' + escapeHtml(creator) + " · Place ID: " + escapeHtml(game.id) + "</div>" +
            '<p style="margin: 0 0 18px; font-size: 14px; line-height: 1.5; color: #333333;">' + escapeHtml(description) + "</p>" +
            '<div style="display: flex; gap: 10px; flex-wrap: wrap;">' +
              '<button type="button" id="nvx-launch-protocol-btn" style="padding: 9px 18px; background: #02b757; border: 1px solid #018a41; color: #ffffff; font-weight: bold; border-radius: 3px; cursor: pointer;">Play</button>' +
              '<a href="https://btip.cc.cd/home.html" style="padding: 9px 14px; background: #f3f4f6; border: 1px solid #d5d7dc; color: #191919; text-decoration: none; border-radius: 3px; font-size: 13px;">Back</a>' +
            "</div>" +
            '<div id="nvx-launch-status" style="margin-top: 10px; font-size: 12px; color: #555555;"></div>' +
          "</div>" +
        "</div>" +
      "</div>";

    const launchBtn = document.getElementById("nvx-launch-protocol-btn");
    const statusEl = document.getElementById("nvx-launch-status");

    if (launchBtn) {
      launchBtn.addEventListener("click", function () {
        if (statusEl) {
          statusEl.textContent = "Launching " + protocolUri + "...";
        }
        if (typeof window !== "undefined") {
          window.location.href = protocolUri;
        }
      });
    }
  }

  async function init() {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const gameId = params.get("id");

    if (!gameId) {
      renderError("Missing game id in URL query (?id=...).");
      return;
    }

    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      renderError("Supabase client library failed to load.");
      return;
    }

    try {
      const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
      const result = await sb
        .from("games")
        .select("*")
        .eq("id", gameId)
        .single();

      if (result.error || !result.data) {
        renderError('Could not find game with id "' + gameId + '".');
        return;
      }

      renderGame(result.data);
    } catch (err) {
      renderError("Failed to load game data.");
    }
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", init);
    } else {
      init();
    }
  }
})();
