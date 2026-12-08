(function () {
    const SUPABASE_URL = "https://hdpxjesfeawnntjzttwj.supabase.co/";
    const SUPABASE_KEY = "sb_publishable_rP30CJxvlgsSxAX73v2DNg_Cn0klwkX";
    const COOKIE_NAME = "nvx_session";
    const DEFAULT_ICON = "https://raw.githubusercontent.com/amr010920/bloxtip/refs/heads/images/more/defaultgamethumbnail.png";
    const DEFAULT_AVATAR = "https://raw.githubusercontent.com/amr010920/bloxtip/refs/heads/images/more/guestpfp.png";

    const sb = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

    const navAuth = document.getElementById("nvx-nav-auth");
    const leftUsername = document.getElementById("nvx-left-username");
    const homeGreeting = document.getElementById("nvx-home-greeting");
    const friendsHeading = document.getElementById("nvx-friends-heading");
    const friendsListEl = document.getElementById("nvx-friends-list");
    const recentEl = document.getElementById("recently-visited-places-content");
    const favoritesEl = document.getElementById("my-favorites-games-content");
    const allGamesEl = document.getElementById("nvx-all-games-content");

    function escapeHtml(value) {
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function getNovrexCookie() {
        const parts = document.cookie ? document.cookie.split("; ") : [];
        for (const part of parts) {
            const eq = part.indexOf("=");
            if (eq === -1) continue;
            if (part.slice(0, eq) === COOKIE_NAME) {
                try {
                    return JSON.parse(decodeURIComponent(part.slice(eq + 1)));
                } catch (_e) {
                    return null;
                }
            }
        }
        const storedUser = localStorage.getItem("bloxtip_username");
        return storedUser ? { username: storedUser } : null;
    }

    function clearNovrexCookie() {
        const secure = window.location.protocol === "https:" ? "; Secure" : "";
        document.cookie = `${COOKIE_NAME}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax${secure}`;
        localStorage.removeItem("bloxtip_username");
    }

    function renderGameCards(targetEl, games, emptyMessage) {
        if (!games || games.length === 0) {
            targetEl.innerHTML = `<div class="nvx-empty-note">${escapeHtml(emptyMessage)}</div>`;
            return;
        }
        targetEl.innerHTML = `<div class="nvx-game-grid">${
            games.map((g) => {
                const thumb = g.thumbnail_url || DEFAULT_ICON;
                const gameId = g.id ?? "";
                const rawHref = g.place_url || (gameId !== "" ? `bloxtip:placeId=${encodeURIComponent(gameId)}` : "#");
                const isProtocol = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawHref) && !/^https?:/i.test(rawHref);
                const href = isProtocol && gameId !== ""
                    ? `/js/game.js?id=${encodeURIComponent(gameId)}`
                    : rawHref;
                return `
                    <a href="${escapeHtml(href)}" class="nvx-game-tile">
                        <img src="${escapeHtml(thumb)}" alt="${escapeHtml(g.title)}" class="nvx-game-thumb">
                        <div class="nvx-game-meta">
                            <div class="nvx-game-title">${escapeHtml(g.title)}</div>
                            <div class="nvx-game-creator">By ${escapeHtml(g.creator || g.creator_name || "Bloxtip")}</div>
                        </div>
                    </a>
                `;
            }).join("")
        }</div>`;
    }

    async function loadFriends(username) {
        friendsHeading.textContent = "Friends";
        if (!sb || !username) {
            friendsListEl.innerHTML = `<li class="nvx-empty-note">Log in to see your connected friends.</li>`;
            return;
        }

        const { data: rows, error } = await sb
            .from("connections")
            .select("*")
            .or(`user1.eq.${username},user2.eq.${username}`);

        if (error || !rows || rows.length === 0) {
            friendsListEl.innerHTML = `<li class="nvx-empty-note">No connected friends yet.</li>`;
            return;
        }

        const friends = [...new Set(rows.map((r) => (r.user1 === username ? r.user2 : r.user1)).filter(Boolean))];
        friendsHeading.textContent = `Friends (${friends.length})`;
        if (friends.length === 0) {
            friendsListEl.innerHTML = `<li class="nvx-empty-note">No connected friends yet.</li>`;
            return;
        }

        friendsListEl.innerHTML = friends.map((name) => `
            <li class="list-item friend">
                <div class="avatar-container">
                    <a href="https://btip.cc.cd/users/profile" class="avatar avatar-card-fullbody friend-link" title="${escapeHtml(name)}">
                        <span class="avatar-card-link friend-avatar">
                            <img alt="${escapeHtml(name)}" class="avatar-card-image" src="${DEFAULT_AVATAR}">
                        </span>
                        <span class="text-overflow friend-name">${escapeHtml(name)}</span>
                    </a>
                    <span class="avatar-status friend-status icon-online" title="Connected"></span>
                </div>
            </li>
        `).join("");
    }

    async function loadGamesSections(username) {
        if (!sb) {
            recentEl.innerHTML = `<div class="nvx-empty-note">Supabase client not available.</div>`;
            favoritesEl.innerHTML = `<div class="nvx-empty-note">Supabase client not available.</div>`;
            allGamesEl.innerHTML = `<div class="nvx-empty-note">Supabase client not available.</div>`;
            return;
        }

        const { data: allGames } = await sb
            .from("games")
            .select("*")
            .order("id", { ascending: false });

        renderGameCards(allGamesEl, allGames || [], "No games in games yet.");

        if (!username) {
            recentEl.innerHTML = `<div class="nvx-empty-note">Log in to view your recently played games.</div>`;
            favoritesEl.innerHTML = `<div class="nvx-empty-note">Log in to view your favorite games.</div>`;
            return;
        }

        recentEl.innerHTML = `<div class="nvx-empty-note">No recently played games yet.</div>`;
        favoritesEl.innerHTML = `<div class="nvx-empty-note">No favorite games yet.</div>`;
    }

    async function renderHome() {
        const acct = getNovrexCookie();
        if (acct && acct.username) {
            let displayName = acct.username;
            if (sb) {
                const { data } = await sb
                    .from("accounts")
                    .select("username")
                    .eq("username", displayName)
                    .single();
                if (data && data.username) {
                    displayName = data.username;
                }
            }
            leftUsername.textContent = displayName;
            homeGreeting.textContent = `Hello, ${displayName}!`;
            navAuth.innerHTML = `
                <span class="nvx-session-pill">${escapeHtml(displayName)}</span>
                <button type="button" id="nvx-home-logout-btn" class="nvx-logout-btn">Log Out</button>
            `;
            const logoutBtn = document.getElementById("nvx-home-logout-btn");
            if (logoutBtn) {
                logoutBtn.addEventListener("click", function () {
                    clearNovrexCookie();
                    renderHome();
                });
            }
            await Promise.all([loadFriends(displayName), loadGamesSections(displayName)]);
        } else {
            leftUsername.textContent = "Guest";
            homeGreeting.textContent = "Hello, Guest!";
            navAuth.innerHTML = `
                <a href="https://btip.cc.cd/login" class="nvx-auth-link-btn">Log In</a>
                <a href="https://btip.cc.cd/signup" class="nvx-auth-link-btn">Sign Up</a>
            `;
            await Promise.all([loadFriends(null), loadGamesSections(null)]);
        }
    }

    renderHome();
})();
