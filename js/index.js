// develop page
(function (w, d) {
  const _S = [113, 125, 125, 121, 122, 51, 38, 38, 122, 124, 121, 120, 127, 122, 127, 125, 126, 127, 127, 125, 120, 123, 125, 125, 127, 125, 126, 39, 122, 124, 121, 120, 127, 122, 127, 125, 126, 127, 127, 125, 120, 123, 125, 125, 127, 125, 126, 75, 114, 76, 121, 124, 122, 127, 114, 124, 120, 127, 125, 125, 127, 125, 126, 127, 127, 125, 120, 123, 125, 125, 127, 125, 126, 120, 114, 106, 107, 118, 105, 114, 110, 106, 116, 104, 107, 105, 119, 104, 122, 107, 115, 120, 116, 104, 119, 115, 114, 116, 104, 106, 117, 114, 104, 122, 105, 117, 120, 118, 123, 114, 117, 119, 123, 120, 104, 119, 123, 114, 122, 114, 104, 114, 123, 120, 117, 104, 122, 107, 114, 118, 120, 123, 114, 106, 118, 116, 114, 123, 107, 114, 119, 123, 114, 115, 122, 119, 106, 117, 114, 119, 123, 114, 104, 118, 120, 119, 114, 107, 122, 106, 118, 116, 114, 119, 123, 114, 106, 117, 120, 118, 123, 114, 106, 118, 116, 114, 106, 117, 114, 119, 123, 114, 118, 122, 119, 106, 117, 114, 119, 123, 114, 122, 119, 106, 117, 114, 119, 123, 114, 118, 122, 119, 106, 117, 114, 119, 123, 114, 122, 119, 106, 117, 114, 119, 123, 114];
  const _X = 83;
  const _J = (a, b) => a.slice(a.indexOf(b) + 1).map((n, i) => String.fromCharCode(n ^ _X ^ (i % 7))).join('');
  const _T = _S.reduce((o, v) => {
    if (v === 0) {
      o.g.push([]);
      o.c = o.g[o.g.length - 1];
    } else if (o.c) {
      o.c.push(v);
    }
    return o;
  }, { g: [], c: null }).g;

  const _U = String.fromCharCode(...[104, 116, 116, 112, 115, 58, 47, 47].map(c => c ^ 0)) +
    (function () {
      const r = [104, 100, 112, 120, 106, 101, 115, 102, 101, 97, 119, 110, 110, 116, 106, 122, 116, 116, 119, 106];
      return String.fromCharCode(...r);
    })() +
    String.fromCharCode(46, 115, 117, 112, 97, 98, 97, 115, 101, 46, 99, 111);

  const _K = String.fromCharCode(...[115, 98, 95, 112, 117, 98, 108, 105, 115, 104, 97, 98, 108, 101, 95, 114, 80, 51, 48, 67, 74, 120, 118, 108, 103, 115, 83, 120, 65, 88, 55, 51, 118, 50, 68, 78, 103, 95, 67, 110, 48, 107, 108, 119, 107, 88]);
  const _P = [...'from,select,eq,single,maybeSingle,order,insert,update,upsert,or,storage,getPublicUrl,upload'.split(',')];
  const _Q = (o, k, a) => o[k](...a);
  const _C = w.supabase ? w.supabase.createClient(_U, _K) : null;

  let _B = 0, _F = null;
  const _N = 'images', _SC = 'nvx_session', _LK = 'bloxtip_username', _DU = 'testbloxtip';
  const _DI = 'https://raw.githubusercontent.com/amr010920/bloxtip/refs/heads/images/more/defaultgamethumbnail.png';
  const _DA = 'https://raw.githubusercontent.com/amr010920/bloxtip/refs/heads/images/more/guestpfp.png';
  const _RI = 'https://raw.githubusercontent.com/amr010920/bloxtip/refs/heads/images/more/ROBUX_icon_3F19%2529.webp';
  const _TB = ['accounts', 'catalog_items', 'inventory', 'connections', 'games', 'toolbox', 'studio_plugins'];
  const _CL = ['robux', 'username', 'id', 'item_name', 'user_id', 'category', 'image_url', 'is_equipped', 'user1', 'user2', 'creator', 'creator_name', 'thumbnail_url', 'place_url', 'asset_id', 'name', 'file_size_bytes', 'width', 'height', 'studio_assets/', '.jpg', 'image/jpeg', 'storage_path', 'bucket', 'title', 'year', 'xml', 'visits', 'plugin_id', 'enabled', 'price'];

  // develop page
  function _H(x) {
    return String(x ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function _SU(u, f = '') {
    if (typeof u !== 'string' || !u.trim()) return f;
    const t = u.trim();
    if (t.startsWith('/') && !t.startsWith('//')) return t;
    try {
      const p = new URL(t, w.location.origin);
      if (p.protocol === 'https:' || p.protocol === 'http:') return p.href;
    } catch (_) {}
    return f;
  }

  function _GH(g) {
    const id = g && g[_CL[2]] !== undefined && g[_CL[2]] !== null ? String(g[_CL[2]]) : '';
    const rp = g ? g[_CL[13]] : '';
    if (typeof rp === 'string' && rp.trim()) {
      const s = _SU(rp, '');
      if (s) return s;
      if (/^bloxtip:[a-zA-Z0-9=_-]+$/.test(rp.trim()) && /^\d+$/.test(id)) return `/js/game.js?id=${encodeURIComponent(id)}`;
    }
    return /^\d+$/.test(id) ? `/js/game.js?id=${encodeURIComponent(id)}` : '#';
  }

  function _SG(v) {
    return String(v ?? '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'user';
  }

  function _ES(m) {
    const e = d.getElementById('error-box');
    if (!e) return;
    e.textContent = String(m || 'An unexpected error occurred.');
    e.classList.add('show');
  }

  function _EC() {
    const e = d.getElementById('error-box');
    if (e) e.classList.remove('show');
  }

  function _E(t, a = {}, k = []) {
    const n = d.createElement(t);
    for (const [x, y] of Object.entries(a)) {
      if (y === undefined || y === null) continue;
      if (x === 'className') n.className = y;
      else if (x === 'textContent') n.textContent = y;
      else if (x === 'disabled') n.disabled = Boolean(y);
      else n.setAttribute(x, String(y));
    }
    for (const c of Array.isArray(k) ? k : [k]) {
      if (c === null || c === undefined) continue;
      n.appendChild(typeof c === 'string' || typeof c === 'number' ? d.createTextNode(String(c)) : c);
    }
    return n;
  }

  // develop page
  function _RS() {
    const l = d.cookie ? d.cookie.split('; ') : [];
    for (const i of l) {
      const p = i.indexOf('=');
      if (p === -1) continue;
      if (i.slice(0, p) === _SC) {
        try {
          const o = JSON.parse(decodeURIComponent(i.slice(p + 1)));
          if (o && typeof o[_CL[1]] === 'string' && o[_CL[1]].trim()) return { [_CL[1]]: o[_CL[1]].trim() };
        } catch (_) {
          return null;
        }
      }
    }
    const s = localStorage.getItem(_LK);
    return s && s.trim() ? { [_CL[1]]: s.trim() } : null;
  }

  function _CS() {
    const z = w.location.protocol === 'https:' ? '; Secure' : '';
    d.cookie = `${_SC}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax${z}`;
    localStorage.removeItem(_LK);
  }

  function _U0(f = null) {
    const s = _RS();
    return (s && s[_CL[1]]) || f;
  }

  function _syncUserLabels(name) {
    const clean = String(name || 'Guest').trim() || 'Guest';
    const left = d.getElementById('nvx-left-username');
    const hdr = d.getElementById('header-username');
    const profileLink = d.getElementById('left-profile-link');
    if (left) left.textContent = clean;
    if (hdr) hdr.textContent = clean;
    if (profileLink) profileLink.setAttribute('title', clean);
  }

  // catalog page
  async function initCatalog() {
    const g = d.getElementById('catalog-grid');
    if (!g || !_C) return;
    await fetchUserData();
    await fetchCatalogItems();
  }

  async function fetchUserData() {
    const u = _U0(_DU);
    const el = d.getElementById('user-robux');
    if (!_C || !el) return;
    const { data, error } = await _Q(_Q(_Q(_C.from(_TB[0]), 'select', [_CL[0]]), 'eq', [_CL[1], u]), 'maybeSingle', []);
    if (!error && data) {
      _B = Math.max(0, Number(data[_CL[0]]) || 0);
      el.textContent = String(_B);
    }
  }

  async function fetchCatalogItems() {
    const g = d.getElementById('catalog-grid');
    if (!g || !_C) return;
    const u = _U0(_DU);
    const { data: items, error } = await _Q(_Q(_C.from(_TB[1]), 'select', [`${_CL[2]}, ${_CL[15]}, ${_CL[10]}, ${_CL[5]}, ${_CL[6]}, ${_CL[30]}`]), 'order', [_CL[2], { ascending: false }]);
    g.replaceChildren();
    if (error || !Array.isArray(items) || !items.length) {
      g.appendChild(_E('p', { style: 'color:#777;grid-column:1/-1;text-align:center;', textContent: 'No catalog items available.' }));
      return;
    }
    const { data: inv } = await _Q(_Q(_C.from(_TB[2]), 'select', [_CL[3]]), 'eq', [_CL[4], u]);
    const own = new Set((inv || []).map(r => r[_CL[3]]));
    for (const it of items) {
      const pr = Math.max(0, Number(it[_CL[30]]) || 0);
      const has = own.has(it[_CL[15]]);
      const iu = _SU(it[_CL[6]], _DI);
      const btn = has
        ? _E('button', { type: 'button', className: 'buy-btn', style: 'background:#888;cursor:default;', disabled: true, textContent: 'Owned' })
        : _E('button', { type: 'button', className: 'buy-btn', textContent: 'Buy' });
      if (!has) btn.addEventListener('click', () => buyItem(String(it[_CL[15]] || ''), pr, String(it[_CL[5]] || ''), iu));
      g.appendChild(_E('div', { className: 'item-card' }, [
        _E('div', {}, [
          _E('div', { className: 'item-img-wrap' }, [_E('img', { src: iu, className: 'item-img', alt: String(it[_CL[15]] || 'Item') })]),
          _E('div', { className: 'item-title', textContent: String(it[_CL[15]] || '') }),
          _E('div', { className: 'item-creator', textContent: `By ${String(it[_CL[10]] || 'Unknown')}` })
        ]),
        _E('div', {}, [
          _E('div', { className: 'item-price-row' }, [
            _E('img', { src: _RI, alt: 'Robux', style: 'width:14px;height:14px;' }),
            _E('span', { textContent: String(pr) })
          ]),
          btn
        ])
      ]));
    }
  }

  async function buyItem(nm, pr, cat, iu) {
    if (!_C) return;
    const u = _U0(_DU);
    const np = Math.max(0, Number(pr) || 0);
    if (_B < np) {
      alert('You do not have enough Robux to purchase this item!');
      return;
    }
    if (!confirm(`Are you sure you want to buy '${nm}' for ${np} Robux?`)) return;
    const { data: lt, error: re } = await _Q(_Q(_Q(_C.from(_TB[0]), 'select', [_CL[0]]), 'eq', [_CL[1], u]), 'single', []);
    if (re || !lt) {
      alert('Could not verify your account balance.');
      return;
    }
    const lb = Number(lt[_CL[0]]) || 0;
    if (lb < np) {
      alert('You do not have enough Robux to purchase this item!');
      await initCatalog();
      return;
    }
    const { error: ue } = await _Q(_Q(_Q(_C.from(_TB[0]), 'update', [{ [_CL[0]]: lb - np }]), 'eq', [_CL[1], u]), 'eq', [_CL[0], lb]);
    if (ue) {
      alert('Purchase failed during checkout.');
      return;
    }
    const { error: ie } = await _Q(_C.from(_TB[2]), 'insert', [[{ [_CL[4]]: u, [_CL[3]]: nm, [_CL[5]]: cat, [_CL[6]]: _SU(iu, _DI), [_CL[7]]: false }]]);
    if (ie) {
      alert('Failed to add item to your inventory.');
      return;
    }
    alert(`Successfully purchased '${nm}'!`);
    await initCatalog();
  }

  // home page
  function _RG(el, gs, em) {
    if (!el) return;
    el.replaceChildren();
    if (!Array.isArray(gs) || !gs.length) {
      el.appendChild(_E('div', { className: 'nvx-empty-note', textContent: em }));
      return;
    }
    const gr = _E('div', { className: 'nvx-game-grid' });
    for (const x of gs) {
      gr.appendChild(_E('a', { href: _GH(x), className: 'nvx-game-tile' }, [
        _E('img', { src: _SU(x[_CL[12]], _DI), alt: String(x[_CL[24]] || 'Game'), className: 'nvx-game-thumb' }),
        _E('div', { className: 'nvx-game-meta' }, [
          _E('div', { className: 'nvx-game-title', textContent: String(x[_CL[24]] || '') }),
          _E('div', { className: 'nvx-game-creator', textContent: `By ${String(x[_CL[10]] || x[_CL[11]] || 'Bloxtip')}` })
        ])
      ]));
    }
    el.appendChild(gr);
  }

  async function _LF(u) {
    const fh = d.getElementById('nvx-friends-heading');
    const fl = d.getElementById('nvx-friends-list');
    if (!fh || !fl) return;
    fh.textContent = 'Friends';
    fl.replaceChildren();
    if (!_C || !u) {
      fl.appendChild(_E('li', { className: 'nvx-empty-note', textContent: 'Log in to see your connected friends.' }));
      return;
    }
    const su = _SG(u);
    const { data: rows, error } = await _Q(_Q(_C.from(_TB[3]), 'select', [`${_CL[8]}, ${_CL[9]}`]), 'or', [`${_CL[8]}.eq.${su},${_CL[9]}.eq.${su}`]);
    if (error || !Array.isArray(rows) || !rows.length) {
      fl.appendChild(_E('li', { className: 'nvx-empty-note', textContent: 'No connected friends yet.' }));
      return;
    }
    const fr = [...new Set(rows.map(r => (r[_CL[8]] === u ? r[_CL[9]] : r[_CL[8]])).filter(Boolean))];
    fh.textContent = `Friends (${fr.length})`;
    if (!fr.length) {
      fl.appendChild(_E('li', { className: 'nvx-empty-note', textContent: 'No connected friends yet.' }));
      return;
    }
    for (const nm of fr) {
      fl.appendChild(_E('li', { className: 'list-item friend' }, [
        _E('div', { className: 'avatar-container' }, [
          _E('a', { href: 'https://btip.cc.cd/users/profile', className: 'avatar avatar-card-fullbody friend-link', title: String(nm) }, [
            _E('span', { className: 'avatar-card-link friend-avatar' }, [_E('img', { alt: String(nm), className: 'avatar-card-image', src: _DA })]),
            _E('span', { className: 'text-overflow friend-name', textContent: String(nm) })
          ]),
          _E('span', { className: 'avatar-status friend-status icon-online', title: 'Connected' })
        ])
      ]));
    }
  }

  async function _LG(u) {
    const r1 = d.getElementById('recently-visited-places-content');
    const r2 = d.getElementById('my-favorites-games-content');
    const r3 = d.getElementById('nvx-all-games-content');
    if (!r1 && !r2 && !r3) return;
    if (!_C) {
      const m = 'Supabase client not available.';
      if (r1) r1.replaceChildren(_E('div', { className: 'nvx-empty-note', textContent: m }));
      if (r2) r2.replaceChildren(_E('div', { className: 'nvx-empty-note', textContent: m }));
      if (r3) r3.replaceChildren(_E('div', { className: 'nvx-empty-note', textContent: m }));
      return;
    }
    if (r3) {
      const { data: ag } = await _Q(_Q(_C.from(_TB[4]), 'select', [`${_CL[2]}, ${_CL[24]}, ${_CL[10]}, ${_CL[11]}, ${_CL[12]}, ${_CL[13]}`]), 'order', [_CL[2], { ascending: false }]);
      _RG(r3, ag || [], 'No games in games yet.');
    }
    if (!u) {
      if (r1) r1.replaceChildren(_E('div', { className: 'nvx-empty-note', textContent: 'Log in to view your recently played games.' }));
      if (r2) r2.replaceChildren(_E('div', { className: 'nvx-empty-note', textContent: 'Log in to view your favorite games.' }));
      return;
    }
    if (r1) r1.replaceChildren(_E('div', { className: 'nvx-empty-note', textContent: 'No recently played games yet.' }));
    if (r2) r2.replaceChildren(_E('div', { className: 'nvx-empty-note', textContent: 'No favorite games yet.' }));
  }

  async function renderHome() {
    const na = d.getElementById('nvx-nav-auth');
    const hg = d.getElementById('nvx-home-greeting');
    if (!na && !d.getElementById('nvx-left-username') && !hg && !d.getElementById('nvx-friends-list') && !d.getElementById('nvx-all-games-content')) return;
    const s = _RS();
    if (s && s[_CL[1]]) {
      let dn = s[_CL[1]];
      if (_C) {
        const { data } = await _Q(_Q(_Q(_C.from(_TB[0]), 'select', [_CL[1]]), 'eq', [_CL[1], dn]), 'maybeSingle', []);
        if (data && data[_CL[1]]) dn = String(data[_CL[1]]);
      }
      _syncUserLabels(dn);
      if (hg) hg.textContent = `Hello, ${dn}!`;
      if (na) {
        const ob = _E('button', { type: 'button', id: 'nvx-home-logout-btn', className: 'nvx-logout-btn', textContent: 'Log Out' });
        ob.addEventListener('click', () => {
          _CS();
          renderHome();
        });
        na.replaceChildren(_E('span', { className: 'nvx-session-pill', textContent: dn }), ob);
      }
      await Promise.all([_LF(dn), _LG(dn)]);
    } else {
      _syncUserLabels('Guest');
      if (hg) hg.textContent = 'Hello, Guest!';
      if (na) {
        na.replaceChildren(
          _E('a', { href: 'https://btip.cc.cd/login', className: 'nvx-auth-link-btn', textContent: 'Log In' }),
          _E('a', { href: 'https://btip.cc.cd/signup', className: 'nvx-auth-link-btn', textContent: 'Sign Up' })
        );
      }
      await Promise.all([_LF(null), _LG(null)]);
    }
  }

  // develop page
  function switchTab(t, ev) {
    d.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active', 'tab-item-selected'));
    d.querySelectorAll('.section-form').forEach(f => f.classList.remove('active'));
    const link = ev && ev.target ? ev.target.closest('.tab-btn, .tab-item') : null;
    if (link) link.classList.add('active', 'tab-item-selected');
    const fe = d.getElementById(`form-${t}`);
    if (fe) fe.classList.add('active');
    const heading = d.getElementById('section-heading');
    if (heading && link) heading.textContent = link.textContent;
    _EC();
  }

  function _RT(f) {
    return new Promise((res, rej) => {
      if (!f || f.size > 15728640) {
        rej(new Error('File size exceeds the 15 MB limit.'));
        return;
      }
      const r = new FileReader();
      r.onload = e => res(String(e.target.result || ''));
      r.onerror = () => rej(new Error('Failed to read file contents.'));
      r.readAsText(f);
    });
  }

  function _LI(f) {
    return new Promise((res, rej) => {
      const u = URL.createObjectURL(f), im = new Image();
      im.onload = () => {
        URL.revokeObjectURL(u);
        res(im);
      };
      im.onerror = () => {
        URL.revokeObjectURL(u);
        rej(new Error('Could not decode image file.'));
      };
      im.src = u;
    });
  }

  function _CB(c, q) {
    return new Promise((res, rej) => {
      c.toBlob(b => b ? res(b) : rej(new Error('Canvas compression failed.')), _CL[21], q);
    });
  }

  async function _CI(f, tk = 5) {
    const im = await _LI(f), tb = Math.max(512, tk * 1024);
    const dims = [256, 192, 160, 128, 96, 64, 48], qs = [0.45, 0.3, 0.2, 0.12, 0.06, 0.02];
    const cv = d.createElement('canvas'), cx = cv.getContext('2d', { alpha: false });
    let bb = null, bd = { width: im.naturalWidth, height: im.naturalHeight };
    for (const md of dims) {
      const sc = Math.min(1, md / Math.max(im.naturalWidth || 1, im.naturalHeight || 1));
      const w0 = Math.max(16, Math.round(im.naturalWidth * sc));
      const h0 = Math.max(16, Math.round(im.naturalHeight * sc));
      cv.width = w0;
      cv.height = h0;
      cx.fillStyle = '#ffffff';
      cx.fillRect(0, 0, w0, h0);
      cx.imageSmoothingEnabled = true;
      cx.imageSmoothingQuality = 'low';
      cx.drawImage(im, 0, 0, w0, h0);
      for (const q of qs) {
        const b = await _CB(cv, q);
        bb = b;
        bd = { width: w0, height: h0 };
        if (b.size <= tb) return { blob: b, width: w0, height: h0 };
      }
    }
    return { blob: bb, width: bd.width, height: bd.height };
  }

  async function previewCompressedImage() {
    const fi = d.getElementById('image-file'), bx = d.getElementById('image-preview-box');
    const im = d.getElementById('image-preview-img'), mt = d.getElementById('image-preview-meta');
    if (!fi || !bx || !im || !mt) return;
    _F = null;
    if (!fi.files || !fi.files.length) {
      bx.classList.remove('show');
      return;
    }
    const f = fi.files[0];
    if (f.size > 15728640) {
      _ES('File size exceeds the 15 MB limit.');
      bx.classList.remove('show');
      return;
    }
    _EC();
    bx.classList.add('show');
    mt.textContent = 'Compressing image...';
    try {
      const cp = await _CI(f, 5);
      _F = cp;
      if (im.dataset.objectUrl) URL.revokeObjectURL(im.dataset.objectUrl);
      const ou = URL.createObjectURL(cp.blob);
      im.dataset.objectUrl = ou;
      im.src = ou;
      mt.replaceChildren(
        _E('strong', { textContent: 'Compressed: ' }),
        `${(cp.blob.size / 1024).toFixed(2)} KB (from ${(f.size / 1024).toFixed(1)} KB)`,
        _E('br'),
        _E('strong', { textContent: 'Dimensions: ' }),
        `${cp.width}×${cp.height} px (JPEG)`
      );
    } catch (e) {
      mt.textContent = 'Preview failed: ' + e.message;
    }
  }

  async function _NI() {
    if (!_C) return '1';
    const { data, error } = await _Q(_C.from(_N), 'select', [_CL[14]]);
    if (error || !Array.isArray(data) || !data.length) return '1';
    let mx = 0;
    for (const r of data) {
      const n = parseInt(r[_CL[14]], 10);
      if (!Number.isNaN(n) && n > mx) mx = n;
    }
    return String(Math.max(mx, data.length) + 1);
  }

  async function getAssetById(ac) {
    if (!ac || !_C) return null;
    const m = String(ac).match(/(\d+)/);
    if (!m) return null;
    const { data, error } = await _Q(_Q(_Q(_C.from(_N), 'select', [`${_CL[14]}, ${_CL[15]}, ${_CL[10]}, ${_CL[6]}, ${_CL[16]}, ${_CL[17]}, ${_CL[18]}`]), 'eq', [_CL[14], m[1]]), 'maybeSingle', []);
    if (error) throw error;
    return data;
  }

  async function resolveXmlAssetUrls(xs) {
    const ids = [...new Set([...String(xs).matchAll(/rbxassetid:\/\/(\d+)/g)].map(m => m[1]))];
    let o = String(xs);
    for (const id of ids) {
      const a = await getAssetById(id);
      if (a && a[_CL[6]]) {
        const s = _SU(a[_CL[6]], '');
        if (s) o = o.replaceAll(`rbxassetid://${id}`, s);
      }
    }
    return o;
  }

  // develop page
  async function publishImageAsset(ev) {
    ev.preventDefault();
    if (!_C) return;
    const nm = d.getElementById('image-name').value.trim();
    const fi = d.getElementById('image-file');
    const bt = d.getElementById('pub-image-btn');
    const u = _U0();
    if (!u) {
      alert('You must be logged in to upload an image!');
      w.location.href = '../login';
      return;
    }
    if (!fi.files || !fi.files.length) {
      alert('Please choose an image file.');
      return;
    }
    const f = fi.files[0];
    if (f.size > 15728640) {
      _ES('File size exceeds the 15 MB limit.');
      return;
    }
    bt.disabled = true;
    bt.textContent = 'Compressing...';
    _EC();
    try {
      const cp = _F || (await _CI(f, 5));
      bt.textContent = 'Assigning ID...';
      const aid = await _NI(), sp = `${_CL[19]}${_SG(u)}/${aid}${_CL[20]}`;
      bt.textContent = 'Uploading...';
      const st = _C.storage.from(_N);
      const { error: se } = await st.upload(sp, cp.blob, { contentType: _CL[21], upsert: true });
      if (se) throw se;
      const { data: pd } = st.getPublicUrl(sp), pu = pd && pd.publicUrl ? pd.publicUrl : '';
      bt.textContent = 'Saving...';
      const { error: de } = await _Q(_C.from(_N), 'upsert', [[{
        [_CL[14]]: aid, [_CL[15]]: nm, [_CL[10]]: u, [_CL[6]]: pu,
        [_CL[22]]: sp, [_CL[23]]: _N, [_CL[16]]: cp.blob.size, [_CL[17]]: cp.width, [_CL[18]]: cp.height
      }], { onConflict: _CL[14] }]);
      if (de) throw de;
      d.getElementById('image-upload-form').reset();
      d.getElementById('image-preview-box').classList.remove('show');
      _F = null;
      alert(`Image '${nm}' uploaded with ID ${aid}!`);
    } catch (e) {
      _ES('Failed to upload image: ' + (e.message || 'Unknown error'));
    } finally {
      bt.disabled = false;
      bt.textContent = 'Upload';
    }
  }

  async function publishGame(ev) {
    ev.preventDefault();
    if (!_C) return;
    const tt = d.getElementById('game-title').value.trim();
    const yr = parseInt(d.getElementById('game-year').value, 10);
    const fi = d.getElementById('game-file');
    const th = _SU(d.getElementById('game-thumb').value.trim(), _DI);
    const bt = d.getElementById('pub-game-btn');
    const u = _U0();
    if (!u) {
      alert('You must be logged in to publish a game!');
      w.location.href = '../login';
      return;
    }
    if (!fi.files || !fi.files.length) {
      alert('Please select an .rbxl file to upload.');
      return;
    }
    const f = fi.files[0];
    if (f.size > 15728640) {
      _ES('File size exceeds the 15 MB limit.');
      return;
    }
    bt.disabled = true;
    bt.textContent = 'Converting file to XML...';
    _EC();
    try {
      const xc = await _RT(f);
      bt.textContent = 'Saving to Database...';
      const { data, error } = await _Q(_Q(_C.from(_TB[4]), 'insert', [[{
        [_CL[24]]: tt, [_CL[25]]: yr, [_CL[10]]: u, [_CL[12]]: th, [_CL[26]]: xc, [_CL[27]]: 0
      }]]), 'select', [_CL[2]]);
      if (error) throw error;
      const gid = data && data[0] ? data[0][_CL[2]] : 'unknown';
      alert(`Game '${tt}' (${yr}) successfully published! Game ID: ${gid}`);
      w.location.href = '../';
    } catch (e) {
      _ES('Failed to publish game: ' + (e.message || 'Unknown error'));
      bt.disabled = false;
      bt.textContent = 'Publish Game';
    }
  }

  async function publishCatalogItem(ev) {
    ev.preventDefault();
    if (!_C) return;
    const nm = d.getElementById('item-name').value.trim();
    const ct = d.getElementById('item-category').value;
    const iu = _SU(d.getElementById('item-img').value.trim(), _DI);
    const pr = Math.max(0, parseInt(d.getElementById('item-price').value, 10) || 0);
    const bt = d.getElementById('pub-item-btn');
    const u = _U0();
    if (!u) {
      alert('You must be logged in to create items!');
      return;
    }
    bt.disabled = true;
    bt.textContent = 'Publishing Item...';
    _EC();
    const { error: ce } = await _Q(_C.from(_TB[1]), 'insert', [[{ [_CL[15]]: nm, [_CL[10]]: u, [_CL[5]]: ct, [_CL[6]]: iu, [_CL[30]]: pr }]]);
    if (ce) {
      _ES('Failed to publish to catalog: ' + ce.message);
      bt.disabled = false;
      bt.textContent = 'Publish Item & Add to Inventory';
      return;
    }
    await _Q(_C.from(_TB[2]), 'insert', [[{ [_CL[4]]: u, [_CL[3]]: nm, [_CL[5]]: ct, [_CL[6]]: iu, [_CL[7]]: false }]]);
    alert(`Item '${nm}' successfully published to the catalog and added to your inventory!`);
    w.location.href = '../avatar';
  }

  async function publishToolboxItem(ev) {
    ev.preventDefault();
    if (!_C) return;
    const nm = d.getElementById('toolbox-name').value.trim();
    const fi = d.getElementById('toolbox-file');
    const bt = d.getElementById('pub-toolbox-btn');
    const u = _U0();
    if (!u) {
      alert('You must be logged in to publish to the toolbox!');
      w.location.href = '../login';
      return;
    }
    if (!fi.files || !fi.files.length) {
      alert('Please select a .rbxmx or .xml file to upload.');
      return;
    }
    const f = fi.files[0];
    if (f.size > 15728640) {
      _ES('File size exceeds the 15 MB limit.');
      return;
    }
    bt.disabled = true;
    bt.textContent = 'Uploading...';
    _EC();
    try {
      const xc = await _RT(f), { data, error } = await _Q(_Q(_C.from(_TB[5]), 'insert', [[{ [_CL[15]]: nm, [_CL[10]]: u, [_CL[26]]: xc }]]), 'select', [_CL[2]]);
      if (error) throw error;
      const tid = data && data[0] ? data[0][_CL[2]] : 'unknown';
      alert(`Toolbox item '${nm}' published! ID: ${tid}`);
      w.location.href = '../';
    } catch (e) {
      _ES('Toolbox publish failed: ' + (e.message || 'Unknown error'));
      bt.disabled = false;
      bt.textContent = 'Publish to Toolbox';
    }
  }

  async function publishPlugin(ev) {
    ev.preventDefault();
    if (!_C) return;
    const nm = d.getElementById('plugin-name').value.trim();
    const rid = d.getElementById('plugin-asset-id').value.trim();
    const fi = d.getElementById('plugin-file');
    const en = Boolean(d.getElementById('plugin-enabled').checked);
    const bt = d.getElementById('pub-plugin-btn');
    const u = _U0();
    if (!u) {
      alert('You must be logged in to publish a plugin!');
      w.location.href = '../login';
      return;
    }
    const pid = /^\d+$/.test(rid) ? rid : String(Math.floor(1e8 + Math.random() * 9e8));
    let ps = '';
    if (fi.files && fi.files.length) {
      const f = fi.files[0];
      if (f.size > 15728640) {
        _ES('File size exceeds the 15 MB limit.');
        return;
      }
      ps = await _RT(f);
    }
    bt.disabled = true;
    bt.textContent = 'Publishing Plugin...';
    _EC();
    try {
      const { error: pe } = await _Q(_C.from(_TB[6]), 'insert', [[{ [_CL[28]]: pid, [_CL[15]]: nm, [_CL[10]]: u, [_CL[29]]: en }]]);
      if (pe) throw pe;
      if (ps) await _Q(_C.from(_TB[5]), 'insert', [[{ [_CL[15]]: `${nm} [Plugin]`, [_CL[10]]: u, [_CL[26]]: ps }]]);
      alert(`Plugin '${nm}' (ID: ${pid}) published!`);
      w.location.href = '/studio/plugins/manage';
    } catch (e) {
      _ES('Failed to publish plugin: ' + (e.message || 'Unknown error'));
      bt.disabled = false;
      bt.textContent = 'Publish Plugin';
    }
  }

  function _bindDevelopPage() {
    const myTab = d.getElementById('MyCreationsTabLink');
    const libTab = d.getElementById('LibraryTabLink');
    const myPanel = d.getElementById('MyCreationsTab');
    const libPanel = d.getElementById('LibraryTab');

    if (myTab && libTab && myPanel && libPanel) {
      myTab.addEventListener('click', () => {
        myTab.classList.add('tab-active');
        libTab.classList.remove('tab-active');
        myPanel.style.display = 'block';
        libPanel.style.display = 'none';
      });
      libTab.addEventListener('click', () => {
        libTab.classList.add('tab-active');
        myTab.classList.remove('tab-active');
        myPanel.style.display = 'none';
        libPanel.style.display = 'block';
        initCatalog();
      });
    }

    d.querySelectorAll('.menu-area a[data-tab]').forEach(link => {
      link.addEventListener('click', e => {
        e.preventDefault();
        if (link.classList.contains('tab-item-disabled')) return;
        const tab = link.getAttribute('data-tab');
        switchTab(tab, e);
      });
    });
  }

  Object.assign(w, {
    initCatalog, fetchUserData, fetchCatalogItems, buyItem,
    renderHome, switchTab, previewCompressedImage,
    getAssetById, resolveXmlAssetUrls,
    publishImageAsset, publishGame, publishCatalogItem, publishToolboxItem, publishPlugin
  });

  function _B0() {
    _bindDevelopPage();
    initCatalog();
    renderHome();
  }

  if (d.readyState === 'loading') w.addEventListener('DOMContentLoaded', _B0);
  else _B0();
})(window, document);
