(function () {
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
    return raw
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
  const _a = _d('.../—/..-.--/.--./..-/-.../.-../../.../..../.-/-.../.-.././-.-./---/.---/-..-/.--/.../-.-./...-/- -/.---/..---/-../-.--./--./..-.--/- -./---/- -.-/.--../.-../.--/- -/- -/..-./- -/- -/- -'.replace(/—/g, '-...'));
  const _b = 'images';
  const _c = 'nvx_session';

  const _i1 = 'https://raw.githubusercontent.com/amr010920/bloxtip/refs/heads/images/more/defaultgamethumbnail.png';
  const _i2 = 'https://raw.githubusercontent.com/amr010920/bloxtip/refs/heads/images/more/guestpfp.png';
  const _kb = 5;
  const _mb = 15;
  const _max = _mb * 1024 * 1024;

  const _s = window.supabase ? window.supabase.createClient(_u, _a) : null;

  function _e(v) {
    return String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function _gc() {
    const parts = document.cookie ? document.cookie.split('; ') : [];
    for (const part of parts) {
      const eq = part.indexOf('=');
      if (eq === -1) continue;
      if (part.slice(0, eq) === _c) {
        try {
          return JSON.parse(decodeURIComponent(part.slice(eq + 1)));
        } catch (_e) {
          return null;
        }
      }
    }
    const storedUser = localStorage.getItem('bloxtip_username');
    return storedUser ? { username: storedUser } : null;
  }

  function _cc() {
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${_c}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax${secure}`;
    localStorage.removeItem('bloxtip_username');
  }

  function _gu(fallback = null) {
    const acct = _gc();
    return (acct && acct.username) || localStorage.getItem('bloxtip_username') || fallback;
  }

  let _rx = 0;

  async function initCatalog() {
    const grid = document.getElementById('catalog-grid');
    if (!grid || !_s) return;

    await fetchUserData();
    await fetchCatalogItems();
  }

  async function fetchUserData() {
    const currentUser = _gu('testbloxtip');
    const robuxEl = document.getElementById('user-robux');
    if (!_s || !robuxEl) return;

    const { data } = await _s
      .from('accounts')
      .select('robux')
      .eq('username', currentUser)
      .single();

    if (data) {
      _rx = data.robux || 0;
      robuxEl.textContent = _rx;
    }
  }

  async function fetchCatalogItems() {
    const grid = document.getElementById('catalog-grid');
    if (!grid || !_s) return;

    const currentUser = _gu('testbloxtip');
    const { data: items, error } = await _s
      .from('catalog_items')
      .select('*')
      .order('id', { ascending: false });

    if (error || !items || items.length === 0) {
      grid.innerHTML = `<p style="color: #777; grid-column: 1 / -1; text-align: center;">No catalog items available.</p>`;
      return;
    }

    const { data: userInventory } = await _s
      .from('inventory')
      .select('item_name')
      .eq('user_id', currentUser);

    const ownedItemNames = new Set((userInventory || []).map((i) => i.item_name));

    grid.innerHTML = items
      .map((item) => {
        const isOwned = ownedItemNames.has(item.name);
        const safeName = _e(item.name);
        const safeCreator = _e(item.creator);
        const safeImg = _e(item.image_url);
        const jsName = String(item.name).replace(/'/g, "\\'");
        const jsCat = String(item.category).replace(/'/g, "\\'");
        const jsImg = String(item.image_url).replace(/'/g, "\\'");

        return `
          <div class="item-card">
            <div>
              <div class="item-img-wrap">
                <img src="${safeImg}" class="item-img" alt="${safeName}">
              </div>
              <div class="item-title">${safeName}</div>
              <div class="item-creator">By ${safeCreator}</div>
            </div>
            <div>
              <div class="item-price-row">
                <img src="https://raw.githubusercontent.com/amr010920/bloxtip/refs/heads/images/more/ROBUX_icon_3F19%2529.webp" style="width:14px; height:14px;">
                <span>${item.price}</span>
              </div>
              ${
                isOwned
                  ? `<button class="buy-btn" style="background:#888; cursor:default;" disabled>Owned</button>`
                  : `<button class="buy-btn" onclick="buyItem('${jsName}', ${item.price}, '${jsCat}', '${jsImg}')">Buy</button>`
              }
            </div>
          </div>
        `;
      })
      .join('');
  }

  async function buyItem(itemName, price, category, imageUrl) {
    if (!_s) return;
    const currentUser = _gu('testbloxtip');

    if (_rx < price) {
      alert('You do not have enough Robux to purchase this item!');
      return;
    }

    if (!confirm(`Are you sure you want to buy '${itemName}' for ${price} Robux?`)) return;

    const newBalance = _rx - price;
    const { error: updateError } = await _s
      .from('accounts')
      .update({ robux: newBalance })
      .eq('username', currentUser);

    if (updateError) {
      alert('Purchase failed during checkout.');
      return;
    }

    const { error: invError } = await _s.from('inventory').insert([
      {
        user_id: currentUser,
        item_name: itemName,
        category: category,
        image_url: imageUrl,
        is_equipped: false,
      },
    ]);

    if (invError) {
      alert('Failed to add item to your inventory.');
      return;
    }

    alert(`Successfully purchased '${itemName}'!`);
    initCatalog();
  }

  function _rg(targetEl, games, emptyMessage) {
    if (!targetEl) return;
    if (!games || games.length === 0) {
      targetEl.innerHTML = `<div class="nvx-empty-note">${_e(emptyMessage)}</div>`;
      return;
    }
    targetEl.innerHTML = `<div class="nvx-game-grid">${games
      .map((g) => {
        const thumb = g.thumbnail_url || _i1;
        const gameId = g.id ?? '';
        const rawHref =
          g.place_url || (gameId !== '' ? `bloxtip:placeId=${encodeURIComponent(gameId)}` : '#');
        const isProtocol =
          /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawHref) && !/^https?:/i.test(rawHref);
        const href =
          isProtocol && gameId !== '' ? `/js/game.js?id=${encodeURIComponent(gameId)}` : rawHref;

        return `
          <a href="${_e(href)}" class="nvx-game-tile">
            <img src="${_e(thumb)}" alt="${_e(g.title)}" class="nvx-game-thumb">
            <div class="nvx-game-meta">
              <div class="nvx-game-title">${_e(g.title)}</div>
              <div class="nvx-game-creator">By ${_e(g.creator || g.creator_name || 'Bloxtip')}</div>
            </div>
          </a>
        `;
      })
      .join('')}</div>`;
  }

  async function _lf(username) {
    const friendsHeading = document.getElementById('nvx-friends-heading');
    const friendsListEl = document.getElementById('nvx-friends-list');
    if (!friendsHeading || !friendsListEl) return;

    friendsHeading.textContent = 'Friends';
    if (!_s || !username) {
      friendsListEl.innerHTML = `<li class="nvx-empty-note">Log in to see your connected friends.</li>`;
      return;
    }

    const { data: rows, error } = await _s
      .from('connections')
      .select('*')
      .or(`user1.eq.${username},user2.eq.${username}`);

    if (error || !rows || rows.length === 0) {
      friendsListEl.innerHTML = `<li class="nvx-empty-note">No connected friends yet.</li>`;
      return;
    }

    const friends = [
      ...new Set(rows.map((r) => (r.user1 === username ? r.user2 : r.user1)).filter(Boolean)),
    ];
    friendsHeading.textContent = `Friends (${friends.length})`;

    if (friends.length === 0) {
      friendsListEl.innerHTML = `<li class="nvx-empty-note">No connected friends yet.</li>`;
      return;
    }

    friendsListEl.innerHTML = friends
      .map(
        (name) => `
          <li class="list-item friend">
            <div class="avatar-container">
              <a href="https://btip.cc.cd/users/profile" class="avatar avatar-card-fullbody friend-link" title="${_e(name)}">
                <span class="avatar-card-link friend-avatar">
                  <img alt="${_e(name)}" class="avatar-card-image" src="${_i2}">
                </span>
                <span class="text-overflow friend-name">${_e(name)}</span>
              </a>
              <span class="avatar-status friend-status icon-online" title="Connected"></span>
            </div>
          </li>
        `
      )
      .join('');
  }

  async function _lg(username) {
    const recentEl = document.getElementById('recently-visited-places-content');
    const favoritesEl = document.getElementById('my-favorites-games-content');
    const allGamesEl = document.getElementById('nvx-all-games-content');

    if (!recentEl && !favoritesEl && !allGamesEl) return;

    if (!_s) {
      if (recentEl) recentEl.innerHTML = `<div class="nvx-empty-note">Supabase client not available.</div>`;
      if (favoritesEl) favoritesEl.innerHTML = `<div class="nvx-empty-note">Supabase client not available.</div>`;
      if (allGamesEl) allGamesEl.innerHTML = `<div class="nvx-empty-note">Supabase client not available.</div>`;
      return;
    }

    if (allGamesEl) {
      const { data: allGames } = await _s
        .from('games')
        .select('*')
        .order('id', { ascending: false });

      _rg(allGamesEl, allGames || [], 'No games in games yet.');
    }

    if (!username) {
      if (recentEl) recentEl.innerHTML = `<div class="nvx-empty-note">Log in to view your recently played games.</div>`;
      if (favoritesEl) favoritesEl.innerHTML = `<div class="nvx-empty-note">Log in to view your favorite games.</div>`;
      return;
    }

    if (recentEl) recentEl.innerHTML = `<div class="nvx-empty-note">No recently played games yet.</div>`;
    if (favoritesEl) favoritesEl.innerHTML = `<div class="nvx-empty-note">No favorite games yet.</div>`;
  }

  async function renderHome() {
    const navAuth = document.getElementById('nvx-nav-auth');
    const leftUsername = document.getElementById('nvx-left-username');
    const homeGreeting = document.getElementById('nvx-home-greeting');

    const isHomePage =
      navAuth ||
      leftUsername ||
      homeGreeting ||
      document.getElementById('nvx-friends-list') ||
      document.getElementById('nvx-all-games-content');

    if (!isHomePage) return;

    const acct = _gc();
    if (acct && acct.username) {
      let displayName = acct.username;
      if (_s) {
        const { data } = await _s
          .from('accounts')
          .select('username')
          .eq('username', displayName)
          .single();
        if (data && data.username) {
          displayName = data.username;
        }
      }

      if (leftUsername) leftUsername.textContent = displayName;
      if (homeGreeting) homeGreeting.textContent = `Hello, ${displayName}!`;
      if (navAuth) {
        navAuth.innerHTML = `
          <span class="nvx-session-pill">${_e(displayName)}</span>
          <button type="button" id="nvx-home-logout-btn" class="nvx-logout-btn">Log Out</button>
        `;
        const logoutBtn = document.getElementById('nvx-home-logout-btn');
        if (logoutBtn) {
          logoutBtn.addEventListener('click', function () {
            _cc();
            renderHome();
          });
        }
      }
      await Promise.all([_lf(displayName), _lg(displayName)]);
    } else {
      if (leftUsername) leftUsername.textContent = 'Guest';
      if (homeGreeting) homeGreeting.textContent = 'Hello, Guest!';
      if (navAuth) {
        navAuth.innerHTML = `
          <a href="https://btip.cc.cd/login" class="nvx-auth-link-btn">Log In</a>
          <a href="https://btip.cc.cd/signup" class="nvx-auth-link-btn">Sign Up</a>
        `;
      }
      await Promise.all([_lf(null), _lg(null)]);
    }
  }

  let _lb = null;
  let _ld = { width: 0, height: 0 };

  function switchTab(tab, event) {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.section-form').forEach((f) => f.classList.remove('active'));

    if (event && event.target) {
      event.target.classList.add('active');
    }
    const formEl = document.getElementById(`form-${tab}`);
    const errorBox = document.getElementById('error-box');
    if (formEl) formEl.classList.add('active');
    if (errorBox) errorBox.classList.remove('show');
  }

  function _rt(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target.result);
      reader.onerror = () => reject(new Error('Failed to read file contents.'));
      reader.readAsText(file);
    });
  }

  function _li(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Could not decode image file.'));
      };
      img.src = url;
    });
  }

  function _cb(canvas, quality) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Canvas compression failed.'));
            return;
          }
          resolve(blob);
        },
        'image/jpeg',
        quality
      );
    });
  }

  async function _ci(file, targetKB = _kb) {
    const img = await _li(file);
    const targetBytes = Math.max(512, targetKB * 1024);

    const maxDimSteps = [256, 192, 160, 128, 96, 64, 48];
    const qualities = [0.45, 0.3, 0.2, 0.12, 0.06, 0.02];

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { alpha: false });

    let bestBlob = null;
    let bestDims = { width: img.naturalWidth, height: img.naturalHeight };

    for (const maxDim of maxDimSteps) {
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const width = Math.max(16, Math.round(img.naturalWidth * scale));
      const height = Math.max(16, Math.round(img.naturalHeight * scale));

      canvas.width = width;
      canvas.height = height;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'low';
      ctx.drawImage(img, 0, 0, width, height);

      for (const q of qualities) {
        const blob = await _cb(canvas, q);
        bestBlob = blob;
        bestDims = { width, height };
        if (blob.size <= targetBytes) {
          return { blob, width, height };
        }
      }
    }

    return { blob: bestBlob, width: bestDims.width, height: bestDims.height };
  }

  async function previewCompressedImage() {
    const fileInput = document.getElementById('image-file');
    const box = document.getElementById('image-preview-box');
    const imgEl = document.getElementById('image-preview-img');
    const metaEl = document.getElementById('image-preview-meta');
    const errorBox = document.getElementById('error-box');

    if (!fileInput || !box || !imgEl || !metaEl) return;

    _lb = null;

    if (!fileInput.files || fileInput.files.length === 0) {
      box.classList.remove('show');
      return;
    }

    const file = fileInput.files[0];
    if (file.size > _max) {
      if (errorBox) {
        errorBox.textContent = `File size exceeds the ${_mb} MB limit.`;
        errorBox.classList.add('show');
      }
      box.classList.remove('show');
      return;
    }

    if (errorBox) errorBox.classList.remove('show');
    box.classList.add('show');
    metaEl.textContent = 'Compressing image...';

    try {
      const { blob, width, height } = await _ci(file, _kb);
      _lb = blob;
      _ld = { width, height };

      if (imgEl.dataset.objectUrl) {
        URL.revokeObjectURL(imgEl.dataset.objectUrl);
      }
      const objectUrl = URL.createObjectURL(blob);
      imgEl.dataset.objectUrl = objectUrl;
      imgEl.src = objectUrl;

      const origKB = (file.size / 1024).toFixed(1);
      const compKB = (blob.size / 1024).toFixed(2);
      metaEl.innerHTML = `
        <strong>Compressed:</strong> ${compKB} KB (from ${origKB} KB)<br>
        <strong>Dimensions:</strong> ${width}×${height} px (JPEG)
      `;
    } catch (err) {
      metaEl.textContent = 'Preview failed: ' + err.message;
    }
  }

  async function _ni() {
    const { data, error } = await _s.from('images').select('asset_id');

    if (error || !data || data.length === 0) {
      return '1';
    }

    let maxNum = 0;
    for (const row of data) {
      const parsed = parseInt(row.asset_id, 10);
      if (!Number.isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }

    return String(Math.max(maxNum, data.length) + 1);
  }

  async function getAssetById(assetIdOrContent) {
    if (!assetIdOrContent || !_s) return null;
    const match = String(assetIdOrContent).match(/(\d+)/);
    if (!match) return null;

    const cleanId = match[1];
    const { data, error } = await _s
      .from('images')
      .select('asset_id, name, creator, image_url, file_size_bytes, width, height')
      .eq('asset_id', cleanId)
      .maybeSingle();

    if (error) {
      throw error;
    }
    return data;
  }

  async function resolveXmlAssetUrls(xmlString) {
    const ids = [...new Set([...xmlString.matchAll(/rbxassetid:\/\/(\d+)/g)].map((m) => m[1]))];
    let output = xmlString;

    for (const id of ids) {
      const asset = await getAssetById(id);
      if (asset && asset.image_url) {
        output = output.replaceAll(`rbxassetid://${id}`, asset.image_url);
      }
    }
    return output;
  }

  async function publishImageAsset(event) {
    event.preventDefault();
    const name = document.getElementById('image-name').value.trim();
    const fileInput = document.getElementById('image-file');
    const errorBox = document.getElementById('error-box');
    const btn = document.getElementById('pub-image-btn');

    const savedUser = _gu();
    if (!savedUser) {
      alert('You must be logged in to upload an image!');
      window.location.href = '../login';
      return;
    }

    if (!fileInput.files || fileInput.files.length === 0) {
      alert('Please choose an image file.');
      return;
    }

    const file = fileInput.files[0];
    if (file.size > _max) {
      errorBox.textContent = `File size exceeds the ${_mb} MB limit.`;
      errorBox.classList.add('show');
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Compressing...';
    errorBox.classList.remove('show');

    try {
      const compressed = _lb
        ? { blob: _lb, ..._ld }
        : await _ci(file, _kb);

      btn.textContent = 'Assigning ID...';
      const assetId = await _ni();
      const safeUser = savedUser.replace(/[^a-zA-Z0-9_-]/g, '_');
      const storagePath = `studio_assets/${safeUser}/${assetId}.jpg`;

      btn.textContent = 'Uploading...';

      const { error: uploadError } = await _s.storage
        .from(_b)
        .upload(storagePath, compressed.blob, {
          contentType: 'image/jpeg',
          upsert: true,
        });

      if (uploadError) {
        throw uploadError;
      }

      const { data: publicUrlData } = _s.storage
        .from(_b)
        .getPublicUrl(storagePath);

      const publicUrl = publicUrlData && publicUrlData.publicUrl ? publicUrlData.publicUrl : '';

      btn.textContent = 'Saving...';

      const { error: dbError } = await _s.from('images').upsert(
        [
          {
            asset_id: assetId,
            name: name,
            creator: savedUser,
            image_url: publicUrl,
            storage_path: storagePath,
            bucket: _b,
            file_size_bytes: compressed.blob.size,
            width: compressed.width,
            height: compressed.height,
          },
        ],
        { onConflict: 'asset_id' }
      );

      if (dbError) {
        throw dbError;
      }

      document.getElementById('image-upload-form').reset();
      document.getElementById('image-preview-box').classList.remove('show');
      _lb = null;

      alert(`Image '${name}' uploaded with ID ${assetId}!`);
      btn.disabled = false;
      btn.textContent = 'Upload';
    } catch (err) {
      console.error('Image publish error:', err);
      errorBox.textContent = 'Failed to upload image: ' + (err.message || JSON.stringify(err));
      errorBox.classList.add('show');
      btn.disabled = false;
      btn.textContent = 'Upload';
    }
  }

  async function publishGame(event) {
    event.preventDefault();
    const title = document.getElementById('game-title').value.trim();
    const year = parseInt(document.getElementById('game-year').value, 10);
    const fileInput = document.getElementById('game-file');
    let thumbnail = document.getElementById('game-thumb').value.trim();
    const errorBox = document.getElementById('error-box');
    const btn = document.getElementById('pub-game-btn');

    const savedUser = _gu();
    if (!savedUser) {
      alert('You must be logged in to publish a game!');
      window.location.href = '../login';
      return;
    }

    if (!fileInput.files || fileInput.files.length === 0) {
      alert('Please select an .rbxl file to upload.');
      return;
    }

    const file = fileInput.files[0];

    if (file.size > _max) {
      errorBox.textContent = `File size exceeds the ${_mb} MB limit. Your file is ${(file.size / (1024 * 1024)).toFixed(2)} MB.`;
      errorBox.classList.add('show');
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Converting file to XML...';
    errorBox.classList.remove('show');

    if (!thumbnail) {
      thumbnail = _i1;
    }

    try {
      const xmlContent = await _rt(file);

      btn.textContent = 'Saving to Database...';

      const { data, error } = await _s
        .from('games')
        .insert([
          {
            title: title,
            year: year,
            creator: savedUser,
            thumbnail_url: thumbnail,
            xml: xmlContent,
            visits: 0,
          },
        ])
        .select();

      if (error) {
        throw error;
      }

      const newGameId = data && data[0] ? data[0].id : 'unknown';
      alert(`Game '${title}' (${year}) successfully published! Game ID: ${newGameId}`);
      window.location.href = '../';
    } catch (err) {
      console.error('Publish error:', err);
      errorBox.textContent = 'Failed to publish game: ' + (err.message || JSON.stringify(err));
      errorBox.classList.add('show');
      btn.disabled = false;
      btn.textContent = 'Publish Game';
    }
  }

  async function publishCatalogItem(event) {
    event.preventDefault();
    const name = document.getElementById('item-name').value.trim();
    const category = document.getElementById('item-category').value;
    const imageUrl = document.getElementById('item-img').value.trim();
    const price = parseInt(document.getElementById('item-price').value, 10) || 0;
    const errorBox = document.getElementById('error-box');
    const btn = document.getElementById('pub-item-btn');

    const savedUser = _gu();
    if (!savedUser) {
      alert('You must be logged in to create items!');
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Publishing Item...';

    const { error: catalogError } = await _s.from('catalog_items').insert([
      {
        name: name,
        creator: savedUser,
        category: category,
        image_url: imageUrl,
        price: price,
      },
    ]);

    if (catalogError) {
      errorBox.textContent = 'Failed to publish to catalog_items: ' + catalogError.message;
      errorBox.classList.add('show');
      btn.disabled = false;
      btn.textContent = 'Publish Item & Add to Inventory';
      return;
    }

    const { error: inventoryError } = await _s.from('inventory').insert([
      {
        user_id: savedUser,
        item_name: name,
        category: category,
        image_url: imageUrl,
        is_equipped: false,
      },
    ]);

    if (inventoryError) {
      console.warn('Failed to add to inventory directly:', inventoryError.message);
    }

    alert(`Item '${name}' successfully published to the catalog and added to your inventory!`);
    window.location.href = '../avatar';
  }

  async function publishToolboxItem(event) {
    event.preventDefault();
    const name = document.getElementById('toolbox-name').value.trim();
    const fileInput = document.getElementById('toolbox-file');
    const errorBox = document.getElementById('error-box');
    const btn = document.getElementById('pub-toolbox-btn');

    const savedUser = _gu();
    if (!savedUser) {
      alert('You must be logged in to publish to the toolbox!');
      window.location.href = '../login';
      return;
    }

    if (!fileInput.files || fileInput.files.length === 0) {
      alert('Please select a .rbxmx or .xml file to upload.');
      return;
    }

    const file = fileInput.files[0];
    if (file.size > _max) {
      errorBox.textContent = `File size exceeds the ${_mb} MB limit. Your file is ${(file.size / (1024 * 1024)).toFixed(2)} MB.`;
      errorBox.classList.add('show');
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Uploading...';
    errorBox.classList.remove('show');

    try {
      const xmlContent = await _rt(file);

      const { data, error } = await _s
        .from('toolbox')
        .insert([
          {
            name: name,
            creator: savedUser,
            xml: xmlContent,
          },
        ])
        .select();

      if (error) {
        throw error;
      }

      const newId = data && data[0] ? data[0].id : 'unknown';
      alert(`Toolbox item '${name}' published! ID: ${newId}`);
      window.location.href = '../';
    } catch (err) {
      console.error('Toolbox publish error:', err);
      errorBox.textContent = 'Toolbox publish failed: ' + (err.message || JSON.stringify(err));
      errorBox.classList.add('show');
      btn.disabled = false;
      btn.textContent = 'Publish to Toolbox';
    }
  }

  async function publishPlugin(event) {
    event.preventDefault();
    const name = document.getElementById('plugin-name').value.trim();
    const rawAssetId = document.getElementById('plugin-asset-id').value.trim();
    const fileInput = document.getElementById('plugin-file');
    const enabled = document.getElementById('plugin-enabled').checked;
    const errorBox = document.getElementById('error-box');
    const btn = document.getElementById('pub-plugin-btn');

    const savedUser = _gu();
    if (!savedUser) {
      alert('You must be logged in to publish a plugin!');
      window.location.href = '../login';
      return;
    }

    const pluginId = rawAssetId || String(Math.floor(100000000 + Math.random() * 900000000));
    let pluginSource = '';

    if (fileInput.files && fileInput.files.length > 0) {
      const file = fileInput.files[0];
      if (file.size > _max) {
        errorBox.textContent = `File size exceeds the ${_mb} MB limit. Your file is ${(file.size / (1024 * 1024)).toFixed(2)} MB.`;
        errorBox.classList.add('show');
        return;
      }
      pluginSource = await _rt(file);
    }

    btn.disabled = true;
    btn.textContent = 'Publishing Plugin...';
    errorBox.classList.remove('show');

    try {
      const { error: pluginError } = await _s.from('studio_plugins').insert([
        {
          plugin_id: pluginId,
          name: name,
          creator: savedUser,
          enabled: enabled,
        },
      ]);

      if (pluginError) {
        throw pluginError;
      }

      if (pluginSource) {
        const { error: toolboxError } = await _s.from('toolbox').insert([
          {
            name: `${name} [Plugin]`,
            creator: savedUser,
            xml: pluginSource,
          },
        ]);
        if (toolboxError) {
          console.warn(
            'Plugin saved to studio_plugins, but toolbox asset insert warning:',
            toolboxError.message
          );
        }
      }

      alert(`Plugin '${name}' (ID: ${pluginId}) published!`);
      window.location.href = '/studio/plugins/manage';
    } catch (err) {
      console.error('Plugin publish error:', err);
      errorBox.textContent = 'Failed to publish plugin: ' + (err.message || JSON.stringify(err));
      errorBox.classList.add('show');
      btn.disabled = false;
      btn.textContent = 'Publish Plugin';
    }
  }

  Object.assign(window, {
    initCatalog,
    fetchUserData,
    fetchCatalogItems,
    buyItem,
    renderHome,
    switchTab,
    previewCompressedImage,
    getAssetById,
    resolveXmlAssetUrls,
    publishImageAsset,
    publishGame,
    publishCatalogItem,
    publishToolboxItem,
    publishPlugin,
  });

  function _init() {
    initCatalog();
    renderHome();
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', _init);
  } else {
    _init();
  }
})();
