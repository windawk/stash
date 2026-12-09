(() => {
  'use strict';

  const AUTH_TOKEN_KEY = 'stash_auth_token_v1';
  const AUTH_USER_KEY = 'stash_auth_user_v1';
  const LAST_SPACE_CODE_KEY = 'stash_last_space_code_v2';
  const FREE_ROOM_ID = 'room_free';

  const DEFAULT_ROOMS = [
    { id: FREE_ROOM_ID, name: '自由区域', emoji: '🧭' },
    { id: 'room_living', name: '客厅', emoji: '🛋️' },
    { id: 'room_master', name: '主卧', emoji: '🛏️' },
    { id: 'room_second', name: '次卧', emoji: '🪴' },
    { id: 'room_study', name: '书房', emoji: '💻' },
    { id: 'room_kitchen', name: '厨房', emoji: '🍳' },
    { id: 'room_bath', name: '卫生间', emoji: '🧴' },
    { id: 'room_balcony', name: '阳台', emoji: '🧺' },
    { id: 'room_entry', name: '玄关/储物', emoji: '📦' }
  ];

  const DEFAULT_CONTAINER_TYPES = [
    { id: 'box', label: '收纳箱', emoji: '📦' },
    { id: 'carton', label: '纸箱', emoji: '🗳️' },
    { id: 'drawer', label: '抽屉', emoji: '🗄️' },
    { id: 'wardrobe', label: '衣柜', emoji: '🚪' },
    { id: 'cabinet', label: '柜子', emoji: '🪟' },
    { id: 'organizer', label: '收纳盒', emoji: '🧺' },
    { id: 'backpack', label: '书包', emoji: '🎒' },
    { id: 'suitcase', label: '行李箱', emoji: '🧳' },
    { id: 'shelf', label: '架子/桌面', emoji: '📍' }
  ];

  const LEGACY_TYPE_MAP = {
    bag: 'backpack',
    basket: 'organizer'
  };

  const ROOM_EMOJIS = ['🧭', '🛋️', '🛏️', '💻', '🍳', '🧴', '🧺', '📦', '🚪', '🧸', '🚗', '🏢'];
  const TYPE_EMOJIS = ['📦', '🎒', '🧳', '🗄️', '🚪', '🧺', '🧰', '👜', '📁', '🧴', '🎁', '🪜'];

  let auth = {
    token: '',
    user: null,
    spaces: [],
    pendingShareCode: ''
  };

  let cloud = {
    code: '',
    name: '我的收纳',
    shareEnabled: true,
    isOwner: true,
    role: 'owner',
    version: 0,
    status: 'synced'
  };

  let state = {
    rooms: DEFAULT_ROOMS.map((r) => ({ ...r })),
    containerTypes: DEFAULT_CONTAINER_TYPES.map((t) => ({ ...t })),
    boxes: [],
    items: []
  };

  let ui = {
    authMode: 'login',
    activeRoom: 'all',
    sortBy: 'code',
    searchQuery: '',
    activeSheet: null,
    activeBoxId: null,
    detailQty: 1,
    editItemQty: 1,
    formSelectedType: 'box',
    formSelectedRoom: FREE_ROOM_ID,
    selectedRoomEmoji: ROOM_EMOJIS[1],
    selectedCustomTypeEmoji: TYPE_EMOJIS[6],
    toastTimer: null
  };

  const $ = (id) => document.getElementById(id);

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function highlightText(text, query) {
    const safe = escapeHtml(text);
    if (!query) return safe;
    const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    try {
      return safe.replace(new RegExp(`(${escapedQuery})`, 'gi'), '<mark class="hl">$1</mark>');
    } catch {
      return safe;
    }
  }

  function showToast(msg, duration = 2200) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(ui.toastTimer);
    ui.toastTimer = setTimeout(() => el.classList.add('hidden'), duration);
  }

  function apiUrl(subPath) {
    const clean = String(subPath || '').replace(/^\/+/, '');
    return `./api/${clean}`;
  }

  async function apiRequest(subPath, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };
    if (auth.token && !headers.Authorization) {
      headers.Authorization = `Bearer ${auth.token}`;
    }
    const res = await fetch(apiUrl(subPath), { ...options, headers });
    const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
    if (!res.ok || data.ok === false) {
      const err = new Error(data.error || `请求失败 (${res.status})`);
      err.status = res.status;
      err.code = data.code || '';
      throw err;
    }
    return data;
  }

  function setSyncStatus(status) {
    cloud.status = status;
    const dot = $('syncStatusDot');
    if (!dot) return;
    dot.classList.remove('is-syncing', 'is-offline');
    if (status === 'syncing') {
      dot.classList.add('is-syncing');
      dot.title = '同步中…';
    } else if (status === 'offline') {
      dot.classList.add('is-offline');
      dot.title = '同步失败，请稍后刷新';
    } else {
      dot.title = '已实时同步';
    }
  }

  async function runCloudWrite(fn) {
    setSyncStatus('syncing');
    try {
      const res = await fn();
      setSyncStatus('synced');
      return res;
    } catch (err) {
      if (err.status === 401) {
        handleSessionExpired();
        return null;
      }
      setSyncStatus('offline');
      showToast(err.message || '云端同步失败');
      return null;
    }
  }

  // ==================== Data Normalization Helpers ====================

  function ensureFreeRoom(rooms) {
    const list = Array.isArray(rooms) && rooms.length > 0
      ? rooms.filter((r) => r && r.id && r.name).map((r) => ({
          id: String(r.id),
          name: String(r.name),
          emoji: String(r.emoji || '📦')
        }))
      : DEFAULT_ROOMS.map((r) => ({ ...r }));

    if (!list.some((r) => r.id === FREE_ROOM_ID)) {
      list.unshift({ id: FREE_ROOM_ID, name: '自由区域', emoji: '🧭' });
    }
    return list;
  }

  function normalizeContainerTypes(types) {
    if (!Array.isArray(types) || types.length === 0) {
      return DEFAULT_CONTAINER_TYPES.map((t) => ({ ...t }));
    }
    const seen = new Set();
    const result = [];
    for (const t of types) {
      if (!t || !t.id || !t.label) continue;
      const id = String(t.id);
      if (seen.has(id)) continue;
      seen.add(id);
      result.push({
        id,
        label: String(t.label).trim().slice(0, 16),
        emoji: String(t.emoji || '📦')
      });
    }
    return result.length > 0 ? result : DEFAULT_CONTAINER_TYPES.map((t) => ({ ...t }));
  }

  function getRoomById(roomId) {
    return state.rooms.find((r) => r.id === roomId) || state.rooms[0] || DEFAULT_ROOMS[0];
  }

  function getContainerTypeById(typeId) {
    const mapped = LEGACY_TYPE_MAP[typeId] || typeId || 'box';
    return (
      state.containerTypes.find((t) => t.id === mapped) ||
      DEFAULT_CONTAINER_TYPES.find((t) => t.id === mapped) ||
      state.containerTypes[0] ||
      DEFAULT_CONTAINER_TYPES[0]
    );
  }

  /**
   * Core display format across the entire app:
   * - Label without code:  "衣柜（靠窗左侧）" or "衣柜"
   * - Full label with code: "#01 衣柜（靠窗左侧）" or "#01 衣柜"
   */
  function formatBoxTypeWithNote(box) {
    const type = getContainerTypeById(box.containerType);
    const note = String(box.note || '').trim();
    return note ? `${type.label}（${note}）` : type.label;
  }

  function formatBoxSelectLabel(box) {
    return `#${box.code} ${formatBoxTypeWithNote(box)}`;
  }

  function parseBulkItems(rawText, defaultQty = 1) {
    const parts = String(rawText || '')
      .split(/[\n,，、;；]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const parsed = [];
    for (const part of parts) {
      const m = part.match(/^(.+?)\s*[*xX×]\s*(\d+)$/);
      if (m) {
        parsed.push({
          name: m[1].trim(),
          qty: Math.max(1, Math.min(9999, parseInt(m[2], 10) || 1))
        });
      } else {
        parsed.push({ name: part, qty: Math.max(1, Number(defaultQty) || 1) });
      }
    }
    return parsed.filter((p) => p.name.length > 0);
  }

  function suggestNextBoxCode() {
    let maxNum = 0;
    for (const b of state.boxes) {
      const m = String(b.code || '').match(/^0*(\d+)$/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    }
    return String(maxNum + 1).padStart(2, '0');
  }

  function compareBoxCodes(a, b) {
    return String(a.code || '').localeCompare(String(b.code || ''), 'zh-CN', { numeric: true });
  }

  function applyCloudBundle(data) {
    if (!data || !data.space) return;
    cloud.code = data.space.code;
    cloud.name = data.space.name || '我的收纳';
    cloud.shareEnabled = data.space.shareEnabled !== false;
    cloud.isOwner = data.space.isOwner !== false;
    cloud.role = data.space.role || 'owner';
    cloud.version = Number(data.space.version) || 0;

    state.rooms = ensureFreeRoom(data.rooms);
    state.containerTypes = normalizeContainerTypes(data.containerTypes);
    state.boxes = Array.isArray(data.boxes) ? data.boxes : [];
    state.items = Array.isArray(data.items) ? data.items : [];

    if (Array.isArray(data.spaces)) {
      auth.spaces = data.spaces;
    }

    try {
      localStorage.setItem(LAST_SPACE_CODE_KEY, cloud.code);
    } catch {}

    if (ui.activeRoom !== 'all' && !state.rooms.some((r) => r.id === ui.activeRoom)) {
      ui.activeRoom = 'all';
    }
    renderAll();
  }

  // ==================== Auth Gate & Boot ====================

  function readShareCodeFromUrl() {
    try {
      const params = new URLSearchParams(window.location.search);
      const raw = (params.get('space') || '').trim().toUpperCase();
      return /^[A-Z0-9]{4,12}$/.test(raw) ? raw : '';
    } catch {
      return '';
    }
  }

  function clearShareCodeFromUrl() {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('space')) {
        url.searchParams.delete('space');
        history.replaceState(null, '', url.pathname + url.search + url.hash);
      }
    } catch {}
  }

  function saveAuthStorage(token, user) {
    auth.token = token || '';
    auth.user = user || null;
    try {
      if (auth.token) {
        localStorage.setItem(AUTH_TOKEN_KEY, auth.token);
      } else {
        localStorage.removeItem(AUTH_TOKEN_KEY);
      }
      if (auth.user) {
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(auth.user));
      } else {
        localStorage.removeItem(AUTH_USER_KEY);
      }
    } catch {}
  }

  function showAuthGate(errorMsg = '') {
    closeSheet();
    $('appShell').classList.add('hidden');
    $('authGateView').classList.remove('hidden');

    if (auth.pendingShareCode) {
      $('authInviteCode').textContent = auth.pendingShareCode;
      $('authInviteBanner').classList.remove('hidden');
    } else {
      $('authInviteBanner').classList.add('hidden');
    }

    const errEl = $('authErrorText');
    if (errorMsg) {
      errEl.textContent = errorMsg;
      errEl.classList.remove('hidden');
    } else {
      errEl.classList.add('hidden');
    }
    renderAuthMode();
  }

  function showAppShell() {
    $('authGateView').classList.add('hidden');
    $('appShell').classList.remove('hidden');
    renderAccountUi();
  }

  function handleSessionExpired() {
    saveAuthStorage('', null);
    auth.spaces = [];
    showAuthGate('登录状态已过期，请重新登录');
  }

  function renderAuthMode() {
    const isLogin = ui.authMode === 'login';
    $('authTabLogin').classList.toggle('active', isLogin);
    $('authTabLogin').setAttribute('aria-selected', String(isLogin));
    $('authTabRegister').classList.toggle('active', !isLogin);
    $('authTabRegister').setAttribute('aria-selected', String(!isLogin));
    $('authSubmitBtn').textContent = isLogin ? '登录进入' : '注册并进入';
    $('authPasswordInput').setAttribute('autocomplete', isLogin ? 'current-password' : 'new-password');
  }

  async function bootApp() {
    auth.pendingShareCode = readShareCodeFromUrl();
    try {
      auth.token = localStorage.getItem(AUTH_TOKEN_KEY) || '';
      const rawUser = localStorage.getItem(AUTH_USER_KEY);
      auth.user = rawUser ? JSON.parse(rawUser) : null;
    } catch {
      auth.token = '';
      auth.user = null;
    }

    if (!auth.token) {
      showAuthGate();
      return;
    }

    try {
      const meData = await apiRequest('auth/me', { method: 'GET' });
      saveAuthStorage(auth.token, meData.user);
      auth.spaces = Array.isArray(meData.spaces) ? meData.spaces : [];
      showAppShell();
      await loadInitialSpaceForAuthedUser();
    } catch {
      saveAuthStorage('', null);
      showAuthGate();
    }
  }

  async function loadInitialSpaceForAuthedUser() {
    setSyncStatus('syncing');
    if (auth.pendingShareCode) {
      const code = auth.pendingShareCode;
      auth.pendingShareCode = '';
      clearShareCodeFromUrl();
      try {
        const joined = await apiRequest(`spaces/${encodeURIComponent(code)}/join`, {
          method: 'POST',
          body: '{}'
        });
        applyCloudBundle(joined);
        setSyncStatus('synced');
        showToast(`已加入共享空间 ${code}`);
        return;
      } catch (err) {
        showToast(err.message || '无法加入该共享空间');
      }
    }

    const lastCode = (() => {
      try {
        return localStorage.getItem(LAST_SPACE_CODE_KEY) || '';
      } catch {
        return '';
      }
    })();

    const preferred =
      auth.spaces.find((s) => s.code === lastCode) ||
      auth.spaces[0] ||
      null;

    if (preferred) {
      try {
        const bundle = await apiRequest(`spaces/${encodeURIComponent(preferred.code)}`, { method: 'GET' });
        applyCloudBundle(bundle);
        setSyncStatus('synced');
        return;
      } catch {}
    }

    const created = await apiRequest('spaces', {
      method: 'POST',
      headers: { 'Idempotency-Key': uid('init') },
      body: JSON.stringify({
        name: `${auth.user.username} 的收纳`,
        rooms: DEFAULT_ROOMS,
        containerTypes: DEFAULT_CONTAINER_TYPES,
        boxes: [],
        items: [],
        isSample: false
      })
    });
    applyCloudBundle(created);
    setSyncStatus('synced');
  }

  // ==================== Rendering ====================

  function renderAll() {
    renderHeader();
    renderAccountUi();
    renderRoomTabs();
    renderBrowseOrSearch();
    if (ui.activeSheet === 'boxDetailSheet' && ui.activeBoxId) {
      renderBoxDetail(ui.activeBoxId);
    }
    if (ui.activeSheet === 'spaceSheet') {
      renderSpaceSheet();
    }
    if (ui.activeSheet === 'roomsSheet') {
      renderRoomsManageList();
    }
  }

  function renderHeader() {
    $('brandTitle').textContent = cloud.name || '我的收纳';
    const boxCount = state.boxes.length;
    const itemCount = state.items.length;
    $('headerStats').textContent = `${boxCount} 处收纳 · ${itemCount} 件物品`;
    $('sortLabel').textContent = ui.sortBy === 'code' ? '按编号' : '按最近更新';
  }

  function renderAccountUi() {
    const name = auth.user ? auth.user.username : 'U';
    const initial = name.slice(0, 1).toUpperCase();
    $('headerAvatarText').textContent = initial;
    $('authUserAvatar').textContent = initial;
    $('authUsernameDisplay').textContent = name;
  }

  function renderRoomTabs() {
    const counts = new Map();
    for (const b of state.boxes) {
      counts.set(b.roomId, (counts.get(b.roomId) || 0) + 1);
    }
    const allCount = state.boxes.length;
    let html = `<button type="button" class="room-tab ${ui.activeRoom === 'all' ? 'active' : ''}" data-room="all" role="tab">全部 <span class="room-tab-count">${allCount}</span></button>`;

    for (const room of state.rooms) {
      const cnt = counts.get(room.id) || 0;
      const isActive = ui.activeRoom === room.id;
      html += `<button type="button" class="room-tab ${isActive ? 'active' : ''}" data-room="${escapeHtml(room.id)}" role="tab">${escapeHtml(room.emoji)} ${escapeHtml(room.name)} <span class="room-tab-count">${cnt}</span></button>`;
    }
    $('roomTabs').innerHTML = html;
  }

  function renderBrowseOrSearch() {
    const q = ui.searchQuery.trim();
    $('searchClearBtn').classList.toggle('hidden', !q);
    if (q) {
      $('browseSection').classList.add('hidden');
      $('searchResultsSection').classList.remove('hidden');
      renderSearchResults(q);
    } else {
      $('searchResultsSection').classList.add('hidden');
      $('browseSection').classList.remove('hidden');
      renderBoxList();
    }
  }

  function renderBoxList() {
    const filtered = state.boxes.filter((b) => ui.activeRoom === 'all' || b.roomId === ui.activeRoom);
    const sorted = [...filtered].sort((a, b) => {
      if (ui.sortBy === 'updated') {
        return (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0);
      }
      return compareBoxCodes(a, b);
    });

    const activeRoomObj = ui.activeRoom === 'all' ? null : getRoomById(ui.activeRoom);
    $('listSummary').textContent = activeRoomObj
      ? `${activeRoomObj.emoji} ${activeRoomObj.name} · 共 ${sorted.length} 处收纳`
      : `共 ${sorted.length} 处收纳`;

    const itemsByBox = new Map();
    for (const it of state.items) {
      if (!itemsByBox.has(it.boxId)) itemsByBox.set(it.boxId, []);
      itemsByBox.get(it.boxId).push(it);
    }

    let html = sorted
      .map((box) => {
        const room = getRoomById(box.roomId);
        const type = getContainerTypeById(box.containerType);
        const boxItems = itemsByBox.get(box.id) || [];
        const note = String(box.note || '').trim();
        const previewItems = boxItems
          .slice(0, 5)
          .map((it) => `${it.name}${it.qty > 1 ? `×${it.qty}` : ''}`)
          .join('、');
        const moreText = boxItems.length > 5 ? ` 等 ${boxItems.length} 项` : '';

        return `
          <article class="box-card" data-open-box="${escapeHtml(box.id)}" tabindex="0" role="button">
            <div class="box-card-top">
              <div class="box-card-head">
                <span class="box-code-badge">#${escapeHtml(box.code)}</span>
                <div class="box-card-title-wrap">
                  <div class="box-card-title">
                    <span>${escapeHtml(type.emoji)} ${escapeHtml(type.label)}</span>${
                      note ? `<span class="box-card-note-paren">（${escapeHtml(note)}）</span>` : ''
                    }
                  </div>
                  <div class="box-card-meta">${escapeHtml(room.emoji)} ${escapeHtml(room.name)} · ${boxItems.length} 项物品</div>
                </div>
              </div>
            </div>
            ${
              boxItems.length > 0
                ? `<div class="box-card-items-preview">${escapeHtml(previewItems)}${escapeHtml(moreText)}</div>`
                : `<div class="box-card-items-preview box-card-empty-hint">空收纳位 · 点进去添加物品</div>`
            }
          </article>
        `;
      })
      .join('');

    // Inline dashed "+ 新建收纳位" card directly below the last box
    html += `
      <button type="button" class="add-box-dashed-card" id="inlineNewBoxBtn">
        <span aria-hidden="true">＋</span>
        <span>新建收纳位</span>
      </button>
    `;

    $('boxList').innerHTML = html;
  }

  /**
   * Search Result Display Order:
   * 1. Region (most prominent badge)
   * 2. Container (code + type) + Location Note (precise identification)
   * 3. Item name + qty + note
   * Click item hit -> directly open Item Edit Sheet (edit name, note, move location)!
   */
  function renderSearchResults(rawQuery) {
    const q = rawQuery.trim().toLowerCase();
    const boxMap = new Map(state.boxes.map((b) => [b.id, b]));
    const itemHits = [];

    for (const item of state.items) {
      const box = boxMap.get(item.boxId);
      if (!box) continue;
      const room = getRoomById(box.roomId);
      const type = getContainerTypeById(box.containerType);
      const hay = [
        item.name,
        item.note,
        box.code,
        type.label,
        box.note,
        room.name
      ]
        .join(' ')
        .toLowerCase();

      if (hay.includes(q)) {
        itemHits.push({ item, box, room, type });
      }
    }

    if (itemHits.length === 0) {
      $('searchResultsSection').innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">🔍</div>
          <div class="empty-title">没有找到与「${escapeHtml(rawQuery)}」相关的物品</div>
          <div class="empty-desc">试试搜物品关键词、区域名、位置编号或位置备注</div>
        </div>
      `;
      return;
    }

    const listHtml = itemHits
      .map(({ item, box, room, type }) => {
        const note = String(box.note || '').trim();
        const itemNote = String(item.note || '').trim();
        return `
          <button type="button" class="search-hit-v2" data-edit-item="${escapeHtml(item.id)}">
            <div class="search-hit-region-row">
              <span class="search-hit-region-badge">${escapeHtml(room.emoji)} ${highlightText(room.name, rawQuery)}</span>
              <span class="search-hit-edit-hint">编辑 / 移位 ›</span>
            </div>
            <div class="search-hit-location-row">
              <span class="search-hit-box-code">#${highlightText(box.code, rawQuery)}</span>
              <span>${escapeHtml(type.emoji)} ${highlightText(type.label, rawQuery)}</span>
              ${note ? `<span class="search-hit-box-note">（${highlightText(note, rawQuery)}）</span>` : ''}
            </div>
            <div class="search-hit-item-row">
              <div>
                <span class="search-hit-item-name">${highlightText(item.name, rawQuery)}</span>
                ${itemNote ? `<span class="search-hit-item-note">${highlightText(itemNote, rawQuery)}</span>` : ''}
              </div>
              <span>${item.unpacked ? '已取出 · ' : ''}×${item.qty}</span>
            </div>
          </button>
        `;
      })
      .join('');

    $('searchResultsSection').innerHTML = `
      <div class="search-summary">找到 ${itemHits.length} 件匹配物品 · 点击直接编辑或移位</div>
      <div class="search-hit-list">${listHtml}</div>
    `;
  }

  // ==================== Sheets Management ====================

  function openSheet(sheetId) {
    document.querySelectorAll('.sheet').forEach((s) => s.classList.add('hidden'));
    $('sheetBackdrop').classList.remove('hidden');
    const el = $(sheetId);
    if (el) el.classList.remove('hidden');
    ui.activeSheet = sheetId;
  }

  function closeSheet() {
    document.querySelectorAll('.sheet').forEach((s) => s.classList.add('hidden'));
    $('sheetBackdrop').classList.add('hidden');
    ui.activeSheet = null;
  }

  // ==================== Sheet 1: Box Detail ====================

  function openBoxDetail(boxId) {
    const box = state.boxes.find((b) => b.id === boxId);
    if (!box) return;
    ui.activeBoxId = boxId;
    ui.detailQty = 1;
    $('detailQtyVal').textContent = '1';
    $('detailItemNameInput').value = '';
    $('detailItemNoteInput').value = '';
    renderBoxDetail(boxId);
    openSheet('boxDetailSheet');
  }

  function renderBoxDetail(boxId) {
    const box = state.boxes.find((b) => b.id === boxId);
    if (!box) {
      closeSheet();
      return;
    }
    const room = getRoomById(box.roomId);
    const type = getContainerTypeById(box.containerType);
    const items = state.items.filter((i) => i.boxId === box.id);

    $('detailBoxCode').textContent = `#${box.code}`;
    $('detailBoxTitle').textContent = `${type.emoji} ${formatBoxTypeWithNote(box)}`;
    $('detailBoxSub').textContent = `${room.emoji} ${room.name} · ${items.length} 项物品`;
    $('detailItemsCount').textContent = `收纳物品 (${items.length})`;

    if (items.length === 0) {
      $('detailItemsList').innerHTML = `<div class="detail-empty">这个收纳位还是空的，在上方输入框直接添加物品吧</div>`;
      return;
    }

    $('detailItemsList').innerHTML = items
      .map((item) => {
        const note = String(item.note || '').trim();
        return `
          <div class="item-row ${item.unpacked ? 'is-unpacked' : ''}">
            <button type="button" class="item-check-btn ${item.unpacked ? 'checked' : ''}" data-toggle-item="${escapeHtml(item.id)}" aria-label="标记已取出">
              ${item.unpacked ? '✓' : ''}
            </button>
            <button type="button" class="item-main-btn" data-edit-item="${escapeHtml(item.id)}">
              <span class="item-name">${escapeHtml(item.name)}</span>
              ${note ? `<span class="item-note">${escapeHtml(note)}</span>` : ''}
            </button>
            <span class="item-qty-badge">×${item.qty}</span>
          </div>
        `;
      })
      .join('');
  }

  // ==================== Sheet 2: Create / Edit Box ====================

  function openBoxForm(boxId = null) {
    const editing = boxId ? state.boxes.find((b) => b.id === boxId) : null;
    $('boxFormId').value = editing ? editing.id : '';
    $('boxFormTitle').textContent = editing ? '编辑收纳位' : '新建收纳位';
    $('boxCodeInput').value = editing ? editing.code : suggestNextBoxCode();
    $('boxNoteInput').value = editing ? (editing.note || '') : '';
    $('boxInitialItemsInput').value = '';
    $('boxInitialItemsField').classList.toggle('hidden', Boolean(editing));
    $('deleteBoxBtn').classList.toggle('hidden', !editing);
    $('customTypeBox').classList.add('hidden');
    $('customTypeLabelInput').value = '';

    ui.formSelectedType = editing
      ? (LEGACY_TYPE_MAP[editing.containerType] || editing.containerType || 'box')
      : (state.containerTypes[0]?.id || 'box');
    ui.formSelectedRoom = editing
      ? editing.roomId
      : (ui.activeRoom !== 'all' ? ui.activeRoom : FREE_ROOM_ID);

    renderBoxFormChoices();
    openSheet('boxFormSheet');
  }

  function renderBoxFormChoices() {
    $('boxContainerTypeChoices').innerHTML = state.containerTypes
      .map((t) => `
        <button type="button" class="choice-chip ${ui.formSelectedType === t.id ? 'active' : ''}" data-pick-type="${escapeHtml(t.id)}">
          <span>${escapeHtml(t.emoji)}</span>
          <span>${escapeHtml(t.label)}</span>
        </button>
      `)
      .join('');

    $('boxRoomChoices').innerHTML = state.rooms
      .map((r) => `
        <button type="button" class="choice-chip ${ui.formSelectedRoom === r.id ? 'active' : ''}" data-pick-room="${escapeHtml(r.id)}">
          <span>${escapeHtml(r.emoji)}</span>
          <span>${escapeHtml(r.name)}</span>
        </button>
      `)
      .join('');

    $('customTypeEmojiPicker').innerHTML = TYPE_EMOJIS
      .map((em) => `<button type="button" class="emoji-chip ${ui.selectedCustomTypeEmoji === em ? 'active' : ''}" data-pick-type-emoji="${em}">${em}</button>`)
      .join('');
  }

  // ==================== Sheet 3: Edit / Move Item (Two-Step Room -> Box) ====================

  function openItemEdit(itemId) {
    const item = state.items.find((i) => i.id === itemId);
    if (!item) return;
    const currentBox = state.boxes.find((b) => b.id === item.boxId);
    const currentRoomId = currentBox ? currentBox.roomId : FREE_ROOM_ID;

    $('editItemId').value = item.id;
    $('editItemNameInput').value = item.name;
    $('editItemNoteInput').value = item.note || '';
    ui.editItemQty = Math.max(1, Number(item.qty) || 1);
    $('editItemQtyVal').textContent = String(ui.editItemQty);

    // Step 1: Populate room select with counts
    const roomCounts = new Map();
    for (const b of state.boxes) {
      roomCounts.set(b.roomId, (roomCounts.get(b.roomId) || 0) + 1);
    }
    $('editItemRoomSelect').innerHTML = state.rooms
      .map((r) => {
        const cnt = roomCounts.get(r.id) || 0;
        return `<option value="${escapeHtml(r.id)}" ${r.id === currentRoomId ? 'selected' : ''}>${escapeHtml(r.emoji)} ${escapeHtml(r.name)}（${cnt} 处收纳）</option>`;
      })
      .join('');

    // Step 2: Populate boxes for the selected room
    populateEditItemBoxOptions(currentRoomId, item.boxId);
    openSheet('itemEditSheet');
  }

  function populateEditItemBoxOptions(roomId, preferredBoxId = null) {
    const roomBoxes = state.boxes
      .filter((b) => b.roomId === roomId)
      .sort(compareBoxCodes);
    const select = $('editItemBoxSelect');
    const emptyEl = $('editItemBoxEmpty');
    const saveBtn = $('saveItemBtn');

    if (roomBoxes.length === 0) {
      select.innerHTML = `<option value="">（该区域暂无收纳位）</option>`;
      select.disabled = true;
      emptyEl.classList.remove('hidden');
      saveBtn.disabled = true;
      return;
    }

    select.disabled = false;
    emptyEl.classList.add('hidden');
    saveBtn.disabled = false;

    const chosenId = roomBoxes.some((b) => b.id === preferredBoxId) ? preferredBoxId : roomBoxes[0].id;
    select.innerHTML = roomBoxes
      .map((b) => `<option value="${escapeHtml(b.id)}" ${b.id === chosenId ? 'selected' : ''}>${escapeHtml(formatBoxSelectLabel(b))}</option>`)
      .join('');
  }

  // ==================== Sheet 4: Rooms Manager ====================

  function openRoomsSheet() {
    renderRoomEmojiPicker();
    renderRoomsManageList();
    openSheet('roomsSheet');
  }

  function renderRoomEmojiPicker() {
    $('roomEmojiPicker').innerHTML = ROOM_EMOJIS
      .map((em) => `<button type="button" class="emoji-chip ${ui.selectedRoomEmoji === em ? 'active' : ''}" data-pick-room-emoji="${em}">${em}</button>`)
      .join('');
  }

  function renderRoomsManageList() {
    const counts = new Map();
    for (const b of state.boxes) {
      counts.set(b.roomId, (counts.get(b.roomId) || 0) + 1);
    }

    $('roomsManageList').innerHTML = state.rooms
      .map((r) => {
        const cnt = counts.get(r.id) || 0;
        const isFree = r.id === FREE_ROOM_ID;
        return `
          <div class="room-manage-row">
            <div class="room-manage-info">
              <span class="room-manage-emoji">${escapeHtml(r.emoji)}</span>
              <div>
                <div class="room-manage-name">${escapeHtml(r.name)}</div>
                <div class="room-manage-sub">${isFree ? '灵活移动收纳位专属区域' : `${cnt} 处收纳位`}</div>
              </div>
            </div>
            ${
              isFree
                ? `<span class="room-builtin-tag">内置特殊区域</span>`
                : `<button type="button" class="mini-pill-btn mini-pill-danger" data-delete-room="${escapeHtml(r.id)}">删除</button>`
            }
          </div>
        `;
      })
      .join('');
  }

  // ==================== Sheet 6: Space & Sharing ====================

  function openSpaceSheet() {
    renderSpaceSheet();
    openSheet('spaceSheet');
  }

  function renderSpaceSheet() {
    $('syncSpaceName').textContent = cloud.name || '我的收纳';
    $('syncCodeDisplay').textContent = cloud.code || '------';
    $('renameSpaceInput').value = cloud.name || '';

    const badge = $('syncSpaceRoleBadge');
    badge.classList.remove('hidden');
    badge.textContent = cloud.isOwner ? '我创建的' : '共享加入';

    $('rotateCodeBtn').classList.toggle('hidden', !cloud.isOwner);
    $('shareToggleRow').classList.toggle('hidden', !cloud.isOwner);
    $('shareEnabledCheckbox').checked = cloud.shareEnabled;
    $('shareToggleDesc').textContent = cloud.shareEnabled
      ? '开启中：收到同步码或链接的人可协作编辑'
      : '已关闭：仅已加入成员可见，外部同步码无法访问';

    if (navigator.share) {
      $('nativeShareBtn').classList.remove('hidden');
    }

    const listEl = $('mySpacesList');
    if (!auth.spaces.length) {
      listEl.innerHTML = `<div class="account-hint">暂无空间，点击上方「+ 新建空间」开始。</div>`;
      return;
    }

    listEl.innerHTML = auth.spaces
      .map((sp) => {
        const isCurrent = sp.code === cloud.code;
        const isOwner = sp.role === 'owner';
        return `
          <div class="space-item ${isCurrent ? 'active' : ''}">
            <button type="button" class="space-item-main" data-switch-space="${escapeHtml(sp.code)}">
              <div class="space-item-top">
                <span class="space-item-name">${escapeHtml(sp.name)}</span>
                <span class="space-item-role">${isOwner ? '拥有者' : '协作者'}</span>
              </div>
              <div class="space-item-meta">${escapeHtml(sp.code)} · ${sp.boxCount || 0} 处收纳 · ${sp.itemCount || 0} 件物品</div>
            </button>
            ${
              !isOwner
                ? `<button type="button" class="mini-pill-btn mini-pill-danger" data-leave-space="${escapeHtml(sp.code)}">退出</button>`
                : ''
            }
          </div>
        `;
      })
      .join('');
  }

  function buildShareUrl() {
    const url = new URL(window.location.href);
    url.searchParams.set('space', cloud.code);
    return url.toString();
  }

  // ==================== Sheet 5: Minimal JSON Backup ====================

  function handleExportJson() {
    const payload = {
      version: 3,
      exportedAt: new Date().toISOString(),
      spaceName: cloud.name,
      rooms: state.rooms,
      containerTypes: state.containerTypes,
      boxes: state.boxes,
      items: state.items
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    a.href = url;
    a.download = `stash-${(cloud.name || 'backup').replace(/[^\w\u4e00-\u9fa5-]+/g, '_')}-${dateStr}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('已导出 JSON 备份文件');
  }

  async function handleImportJsonFile(file) {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || !Array.isArray(parsed.boxes) || !Array.isArray(parsed.items)) {
        showToast('JSON 格式不正确，缺少收纳位或物品数据');
        return;
      }
      if (!confirm(`导入将直接覆盖当前空间「${cloud.name}」的全部数据（共 ${parsed.boxes.length} 处收纳位、${parsed.items.length} 件物品），确认继续吗？`)) {
        return;
      }

      const nextRooms = ensureFreeRoom(parsed.rooms);
      const nextTypes = normalizeContainerTypes(parsed.containerTypes);
      const nextBoxes = parsed.boxes.map((b) => ({
        id: String(b.id || uid('box')),
        code: String(b.code || '01').slice(0, 24),
        name: '',
        containerType: LEGACY_TYPE_MAP[b.containerType] || String(b.containerType || 'box'),
        roomId: nextRooms.some((r) => r.id === b.roomId) ? b.roomId : FREE_ROOM_ID,
        status: 'active',
        tags: [],
        note: String(b.note || b.name || '').slice(0, 200),
        createdAt: Number(b.createdAt) || Date.now(),
        updatedAt: Number(b.updatedAt) || Date.now()
      }));
      const validBoxIds = new Set(nextBoxes.map((b) => b.id));
      const nextItems = parsed.items
        .filter((it) => it && it.name && validBoxIds.has(String(it.boxId)))
        .map((it) => ({
          id: String(it.id || uid('item')),
          boxId: String(it.boxId),
          name: String(it.name).slice(0, 120),
          qty: Math.max(1, Math.min(9999, Number(it.qty) || 1)),
          note: String(it.note || '').slice(0, 200),
          unpacked: Boolean(it.unpacked),
          createdAt: Number(it.createdAt) || Date.now()
        }));

      const synced = await runCloudWrite(() =>
        apiRequest(`spaces/${encodeURIComponent(cloud.code)}/state`, {
          method: 'PUT',
          headers: { 'Idempotency-Key': uid('import') },
          body: JSON.stringify({
            rooms: nextRooms,
            containerTypes: nextTypes,
            boxes: nextBoxes,
            items: nextItems,
            isSample: false
          })
        })
      );
      if (synced) {
        applyCloudBundle(synced);
        closeSheet();
        showToast('已导入并覆盖当前空间');
      }
    } catch {
      showToast('无法解析该 JSON 文件');
    }
  }

  // ==================== Event Bindings ====================

  function bindEvents() {
    // Auth Gate Tabs & Submit
    $('authTabLogin').addEventListener('click', () => {
      ui.authMode = 'login';
      $('authErrorText').classList.add('hidden');
      renderAuthMode();
    });
    $('authTabRegister').addEventListener('click', () => {
      ui.authMode = 'register';
      $('authErrorText').classList.add('hidden');
      renderAuthMode();
    });

    $('authForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = $('authUsernameInput').value.trim();
      const password = $('authPasswordInput').value;
      const errEl = $('authErrorText');
      errEl.classList.add('hidden');

      const btn = $('authSubmitBtn');
      btn.disabled = true;
      try {
        let data;
        if (ui.authMode === 'register') {
          data = await apiRequest('auth/register', {
            method: 'POST',
            headers: { 'Idempotency-Key': uid('reg') },
            body: JSON.stringify({
              username,
              password,
              claimSpaceCode: auth.pendingShareCode || ''
            })
          });
        } else {
          data = await apiRequest('auth/login', {
            method: 'POST',
            body: JSON.stringify({
              username,
              password,
              attachSpaceCode: auth.pendingShareCode || ''
            })
          });
        }

        saveAuthStorage(data.token, data.user);
        auth.spaces = Array.isArray(data.spaces) ? data.spaces : [];
        $('authPasswordInput').value = '';
        showAppShell();

        if (auth.pendingShareCode && (!data.activeBundle || data.activeBundle.space?.code !== auth.pendingShareCode)) {
          await loadInitialSpaceForAuthedUser();
        } else {
          auth.pendingShareCode = '';
          clearShareCodeFromUrl();
          if (data.activeBundle) {
            applyCloudBundle(data.activeBundle);
          } else {
            await loadInitialSpaceForAuthedUser();
          }
        }
        showToast(ui.authMode === 'register' ? '注册成功，欢迎使用 Stash' : `欢迎回来，${data.user.username}`);
      } catch (err) {
        errEl.textContent = err.message || '登录失败';
        errEl.classList.remove('hidden');
      } finally {
        btn.disabled = false;
      }
    });

    // Header Actions
    $('openSpaceSheetBtn').addEventListener('click', openSpaceSheet);
    $('openRoomsBtn').addEventListener('click', openRoomsSheet);
    $('openBackupBtn').addEventListener('click', () => openSheet('backupSheet'));
    $('openAccountBtn').addEventListener('click', () => {
      $('currentPwdInput').value = '';
      $('newPwdInput').value = '';
      renderAccountUi();
      openSheet('accountSheet');
    });

    // Search
    $('searchInput').addEventListener('input', (e) => {
      ui.searchQuery = e.target.value;
      renderBrowseOrSearch();
    });
    $('searchClearBtn').addEventListener('click', () => {
      ui.searchQuery = '';
      $('searchInput').value = '';
      renderBrowseOrSearch();
      $('searchInput').focus();
    });

    // Room Tabs
    $('roomTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-room]');
      if (!btn) return;
      ui.activeRoom = btn.dataset.room;
      renderRoomTabs();
      renderBoxList();
    });

    // Sort Toggle
    $('sortToggleBtn').addEventListener('click', () => {
      ui.sortBy = ui.sortBy === 'code' ? 'updated' : 'code';
      renderHeader();
      renderBoxList();
    });

    // Box List Clicks (Open Box Detail OR Dashed Inline New Box Card)
    $('boxList').addEventListener('click', (e) => {
      if (e.target.closest('#inlineNewBoxBtn')) {
        openBoxForm(null);
        return;
      }
      const card = e.target.closest('[data-open-box]');
      if (card) {
        openBoxDetail(card.dataset.openBox);
      }
    });

    // Search Result Clicks -> Directly open Item Edit Sheet!
    $('searchResultsSection').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-edit-item]');
      if (btn) {
        openItemEdit(btn.dataset.editItem);
      }
    });

    // Sheet Backdrop & Close Buttons
    $('sheetBackdrop').addEventListener('click', closeSheet);
    document.querySelectorAll('[data-close-sheet]').forEach((btn) => {
      btn.addEventListener('click', closeSheet);
    });

    // Sheet 1: Box Detail Actions
    $('detailEditBoxBtn').addEventListener('click', () => {
      if (ui.activeBoxId) openBoxForm(ui.activeBoxId);
    });
    $('detailQtyMinus').addEventListener('click', () => {
      ui.detailQty = Math.max(1, ui.detailQty - 1);
      $('detailQtyVal').textContent = String(ui.detailQty);
    });
    $('detailQtyPlus').addEventListener('click', () => {
      ui.detailQty = Math.min(9999, ui.detailQty + 1);
      $('detailQtyVal').textContent = String(ui.detailQty);
    });

    $('detailAddItemForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!ui.activeBoxId) return;
      const raw = $('detailItemNameInput').value.trim();
      if (!raw) return;
      const note = $('detailItemNoteInput').value.trim();
      const parsed = parseBulkItems(raw, ui.detailQty);
      if (!parsed.length) return;

      const now = Date.now();
      const newItems = parsed.map((p) => ({
        id: uid('item'),
        boxId: ui.activeBoxId,
        name: p.name,
        qty: p.qty,
        note,
        unpacked: false,
        createdAt: now
      }));

      state.items.unshift(...newItems);
      const box = state.boxes.find((b) => b.id === ui.activeBoxId);
      if (box) box.updatedAt = now;

      $('detailItemNameInput').value = '';
      $('detailItemNoteInput').value = '';
      ui.detailQty = 1;
      $('detailQtyVal').textContent = '1';
      renderAll();

      await runCloudWrite(() =>
        apiRequest(`spaces/${encodeURIComponent(cloud.code)}/items/batch`, {
          method: 'POST',
          headers: { 'Idempotency-Key': uid('batch') },
          body: JSON.stringify({ items: newItems })
        })
      );
      showToast(`已添加 ${newItems.length} 项物品`);
    });

    $('detailItemsList').addEventListener('click', async (e) => {
      const toggleBtn = e.target.closest('[data-toggle-item]');
      if (toggleBtn) {
        const item = state.items.find((i) => i.id === toggleBtn.dataset.toggleItem);
        if (!item) return;
        item.unpacked = !item.unpacked;
        renderAll();
        await runCloudWrite(() =>
          apiRequest(`spaces/${encodeURIComponent(cloud.code)}/items/${encodeURIComponent(item.id)}`, {
            method: 'PUT',
            body: JSON.stringify(item)
          })
        );
        return;
      }

      const editBtn = e.target.closest('[data-edit-item]');
      if (editBtn) {
        openItemEdit(editBtn.dataset.editItem);
      }
    });

    // Sheet 2: Box Form (Types, Custom Type Creator, Rooms, Save, Delete)
    $('boxContainerTypeChoices').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-type]');
      if (!btn) return;
      ui.formSelectedType = btn.dataset.pickType;
      renderBoxFormChoices();
    });

    $('boxRoomChoices').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-room]');
      if (!btn) return;
      ui.formSelectedRoom = btn.dataset.pickRoom;
      renderBoxFormChoices();
    });

    $('toggleCustomTypeBtn').addEventListener('click', () => {
      $('customTypeBox').classList.toggle('hidden');
      if (!$('customTypeBox').classList.contains('hidden')) {
        $('customTypeLabelInput').focus();
      }
    });

    $('customTypeEmojiPicker').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-type-emoji]');
      if (!btn) return;
      ui.selectedCustomTypeEmoji = btn.dataset.pickTypeEmoji;
      renderBoxFormChoices();
    });

    $('confirmCustomTypeBtn').addEventListener('click', async () => {
      const label = $('customTypeLabelInput').value.trim().slice(0, 12);
      if (!label) {
        showToast('请输入自定义容器名称');
        return;
      }
      if (state.containerTypes.some((t) => t.label === label)) {
        showToast('该容器类型已存在');
        return;
      }
      const newType = {
        id: uid('ctype'),
        label,
        emoji: ui.selectedCustomTypeEmoji || '📦'
      };
      state.containerTypes.push(newType);
      ui.formSelectedType = newType.id;
      $('customTypeLabelInput').value = '';
      $('customTypeBox').classList.add('hidden');
      renderBoxFormChoices();

      await runCloudWrite(() =>
        apiRequest(`spaces/${encodeURIComponent(cloud.code)}/container-types`, {
          method: 'PUT',
          body: JSON.stringify({ containerTypes: state.containerTypes })
        })
      );
      showToast(`已新增容器类型「${label}」`);
    });

    $('boxForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = $('boxCodeInput').value.trim();
      if (!code) {
        showToast('请填写位置编号');
        return;
      }
      const editId = $('boxFormId').value;
      const now = Date.now();
      const note = $('boxNoteInput').value.trim();

      let targetBox;
      let initialItems = [];

      if (editId) {
        targetBox = state.boxes.find((b) => b.id === editId);
        if (!targetBox) return;
        targetBox.code = code;
        targetBox.name = '';
        targetBox.containerType = ui.formSelectedType;
        targetBox.roomId = ui.formSelectedRoom;
        targetBox.status = 'active';
        targetBox.tags = [];
        targetBox.note = note;
        targetBox.updatedAt = now;
      } else {
        targetBox = {
          id: uid('box'),
          code,
          name: '',
          containerType: ui.formSelectedType,
          roomId: ui.formSelectedRoom,
          status: 'active',
          tags: [],
          note,
          createdAt: now,
          updatedAt: now
        };
        state.boxes.push(targetBox);

        const rawInit = $('boxInitialItemsInput').value.trim();
        if (rawInit) {
          initialItems = parseBulkItems(rawInit, 1).map((p) => ({
            id: uid('item'),
            boxId: targetBox.id,
            name: p.name,
            qty: p.qty,
            note: '',
            unpacked: false,
            createdAt: now
          }));
          state.items.unshift(...initialItems);
        }
      }

      renderAll();
      closeSheet();

      await runCloudWrite(() =>
        apiRequest(`spaces/${encodeURIComponent(cloud.code)}/boxes/${encodeURIComponent(targetBox.id)}`, {
          method: 'PUT',
          body: JSON.stringify({
            ...targetBox,
            initialItems
          })
        })
      );
      showToast(editId ? '已保存收纳位修改' : '已新建收纳位');
    });

    $('deleteBoxBtn').addEventListener('click', async () => {
      const editId = $('boxFormId').value;
      if (!editId) return;
      const box = state.boxes.find((b) => b.id === editId);
      if (!box) return;
      const cnt = state.items.filter((i) => i.boxId === editId).length;
      if (!confirm(`确定删除「${formatBoxSelectLabel(box)}」吗？${cnt > 0 ? `里面的 ${cnt} 件物品也会一并删除。` : ''}`)) {
        return;
      }
      state.boxes = state.boxes.filter((b) => b.id !== editId);
      state.items = state.items.filter((i) => i.boxId !== editId);
      if (ui.activeBoxId === editId) ui.activeBoxId = null;
      renderAll();
      closeSheet();

      await runCloudWrite(() =>
        apiRequest(`spaces/${encodeURIComponent(cloud.code)}/boxes/${encodeURIComponent(editId)}`, {
          method: 'DELETE'
        })
      );
      showToast('已删除收纳位');
    });

    // Sheet 3: Edit / Move Item (Two-Step Room -> Box)
    $('editItemQtyMinus').addEventListener('click', () => {
      ui.editItemQty = Math.max(1, ui.editItemQty - 1);
      $('editItemQtyVal').textContent = String(ui.editItemQty);
    });
    $('editItemQtyPlus').addEventListener('click', () => {
      ui.editItemQty = Math.min(9999, ui.editItemQty + 1);
      $('editItemQtyVal').textContent = String(ui.editItemQty);
    });
    $('editItemRoomSelect').addEventListener('change', (e) => {
      populateEditItemBoxOptions(e.target.value, null);
    });

    $('itemEditForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const itemId = $('editItemId').value;
      const item = state.items.find((i) => i.id === itemId);
      if (!item) return;

      const name = $('editItemNameInput').value.trim();
      const targetBoxId = $('editItemBoxSelect').value;
      if (!name) {
        showToast('物品名称不能为空');
        return;
      }
      if (!targetBoxId) {
        showToast('请先选择目标收纳位');
        return;
      }

      const moved = item.boxId !== targetBoxId;
      item.name = name;
      item.qty = ui.editItemQty;
      item.note = $('editItemNoteInput').value.trim();
      item.boxId = targetBoxId;

      const targetBox = state.boxes.find((b) => b.id === targetBoxId);
      if (targetBox) targetBox.updatedAt = Date.now();

      renderAll();
      closeSheet();

      await runCloudWrite(() =>
        apiRequest(`spaces/${encodeURIComponent(cloud.code)}/items/${encodeURIComponent(item.id)}`, {
          method: 'PUT',
          body: JSON.stringify(item)
        })
      );
      showToast(moved ? `已移动至 ${targetBox ? formatBoxSelectLabel(targetBox) : '新位置'}` : '已保存修改');
    });

    $('deleteItemBtn').addEventListener('click', async () => {
      const itemId = $('editItemId').value;
      if (!itemId) return;
      if (!confirm('确定删除这件物品吗？')) return;
      state.items = state.items.filter((i) => i.id !== itemId);
      renderAll();
      closeSheet();

      await runCloudWrite(() =>
        apiRequest(`spaces/${encodeURIComponent(cloud.code)}/items/${encodeURIComponent(itemId)}`, {
          method: 'DELETE'
        })
      );
      showToast('已删除物品');
    });

    // Sheet 4: Rooms Manager
    $('roomEmojiPicker').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-room-emoji]');
      if (!btn) return;
      ui.selectedRoomEmoji = btn.dataset.pickRoomEmoji;
      renderRoomEmojiPicker();
    });

    $('addRoomForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = $('newRoomNameInput').value.trim().slice(0, 12);
      if (!name) return;
      if (state.rooms.some((r) => r.name === name)) {
        showToast('该区域已存在');
        return;
      }
      state.rooms.push({ id: uid('room'), name, emoji: ui.selectedRoomEmoji || '📦' });
      $('newRoomNameInput').value = '';
      renderAll();

      await runCloudWrite(() =>
        apiRequest(`spaces/${encodeURIComponent(cloud.code)}/rooms`, {
          method: 'PUT',
          body: JSON.stringify({ rooms: state.rooms })
        })
      );
      showToast(`已添加区域「${name}」`);
    });

    $('roomsManageList').addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-delete-room]');
      if (!btn) return;
      const roomId = btn.dataset.deleteRoom;
      if (roomId === FREE_ROOM_ID) return;
      const affected = state.boxes.filter((b) => b.roomId === roomId).length;
      if (!confirm(affected > 0 ? `该区域下有 ${affected} 处收纳位，删除后这些收纳位将归入「自由区域」，确认吗？` : '确定删除该区域吗？')) {
        return;
      }
      state.rooms = state.rooms.filter((r) => r.id !== roomId);
      for (const b of state.boxes) {
        if (b.roomId === roomId) b.roomId = FREE_ROOM_ID;
      }
      if (ui.activeRoom === roomId) ui.activeRoom = 'all';
      renderAll();

      if (affected > 0) {
        await runCloudWrite(() =>
          apiRequest(`spaces/${encodeURIComponent(cloud.code)}/state`, {
            method: 'PUT',
            body: JSON.stringify({
              rooms: state.rooms,
              containerTypes: state.containerTypes,
              boxes: state.boxes,
              items: state.items,
              isSample: false
            })
          })
        );
      } else {
        await runCloudWrite(() =>
          apiRequest(`spaces/${encodeURIComponent(cloud.code)}/rooms`, {
            method: 'PUT',
            body: JSON.stringify({ rooms: state.rooms })
          })
        );
      }
      showToast('已删除区域');
    });

    // Sheet 5: Minimal JSON Backup
    $('exportJsonFileBtn').addEventListener('click', handleExportJson);
    $('importJsonFileBtn').addEventListener('click', () => {
      $('importFileInput').value = '';
      $('importFileInput').click();
    });
    $('importFileInput').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleImportJsonFile(file);
    });

    // Sheet 6: Space & Sharing
    $('manualSyncBtn').addEventListener('click', async () => {
      const res = await runCloudWrite(() => apiRequest(`spaces/${encodeURIComponent(cloud.code)}`, { method: 'GET' }));
      if (res) {
        applyCloudBundle(res);
        showToast('已刷新最新数据');
      }
    });

    $('copySyncCodeBtn').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(cloud.code);
        showToast(`已复制同步码 ${cloud.code}`);
      } catch {
        showToast(`同步码：${cloud.code}`);
      }
    });

    $('copyShareLinkBtn').addEventListener('click', async () => {
      const url = buildShareUrl();
      try {
        await navigator.clipboard.writeText(url);
        showToast('已复制分享链接');
      } catch {
        showToast(url);
      }
    });

    $('nativeShareBtn').addEventListener('click', async () => {
      if (!navigator.share) return;
      try {
        await navigator.share({
          title: `Stash · ${cloud.name}`,
          text: `加入我的收纳空间（同步码 ${cloud.code}）`,
          url: buildShareUrl()
        });
      } catch {}
    });

    $('rotateCodeBtn').addEventListener('click', async () => {
      if (!confirm('重置后旧的同步码与分享链接将失效，确定重置吗？')) return;
      const res = await runCloudWrite(() =>
        apiRequest(`spaces/${encodeURIComponent(cloud.code)}/share`, {
          method: 'PATCH',
          body: JSON.stringify({ rotateCode: true })
        })
      );
      if (res) {
        cloud.code = res.code;
        if (Array.isArray(res.spaces)) auth.spaces = res.spaces;
        try {
          localStorage.setItem(LAST_SPACE_CODE_KEY, cloud.code);
        } catch {}
        renderSpaceSheet();
        showToast(`同步码已重置为 ${cloud.code}`);
      }
    });

    $('shareEnabledCheckbox').addEventListener('change', async (e) => {
      const nextVal = e.target.checked;
      const res = await runCloudWrite(() =>
        apiRequest(`spaces/${encodeURIComponent(cloud.code)}/share`, {
          method: 'PATCH',
          body: JSON.stringify({ shareEnabled: nextVal })
        })
      );
      if (res) {
        cloud.shareEnabled = Boolean(res.shareEnabled);
        if (Array.isArray(res.spaces)) auth.spaces = res.spaces;
        renderSpaceSheet();
        showToast(cloud.shareEnabled ? '已开启共享' : '已关闭共享');
      } else {
        e.target.checked = cloud.shareEnabled;
      }
    });

    $('renameSpaceForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = $('renameSpaceInput').value.trim();
      if (!name) return;
      const res = await runCloudWrite(() =>
        apiRequest(`spaces/${encodeURIComponent(cloud.code)}`, {
          method: 'PATCH',
          body: JSON.stringify({ name })
        })
      );
      if (res) {
        cloud.name = res.name;
        if (Array.isArray(res.spaces)) auth.spaces = res.spaces;
        renderAll();
        showToast('空间名称已更新');
      }
    });

    $('createNewSpaceBtn').addEventListener('click', async () => {
      const name = prompt('请输入新空间名称（如：2026 搬家、办公室）', '新收纳空间');
      if (name === null) return;
      const trimmed = name.trim() || '新收纳空间';
      const res = await runCloudWrite(() =>
        apiRequest('spaces', {
          method: 'POST',
          headers: { 'Idempotency-Key': uid('newsp') },
          body: JSON.stringify({
            name: trimmed,
            rooms: DEFAULT_ROOMS,
            containerTypes: DEFAULT_CONTAINER_TYPES,
            boxes: [],
            items: [],
            isSample: false
          })
        })
      );
      if (res) {
        applyCloudBundle(res);
        showToast(`已新建空间「${cloud.name}」`);
      }
    });

    $('joinSpaceForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = $('joinCodeInput').value.trim().toUpperCase();
      if (!code) return;
      const res = await runCloudWrite(() =>
        apiRequest(`spaces/${encodeURIComponent(code)}/join`, {
          method: 'POST',
          body: '{}'
        })
      );
      if (res) {
        $('joinCodeInput').value = '';
        applyCloudBundle(res);
        showToast(`已加入空间 ${cloud.code}`);
      }
    });

    $('mySpacesList').addEventListener('click', async (e) => {
      const leaveBtn = e.target.closest('[data-leave-space]');
      if (leaveBtn) {
        const targetCode = leaveBtn.dataset.leaveSpace;
        if (!confirm(`确定退出共享空间 ${targetCode} 吗？`)) return;
        const res = await runCloudWrite(() =>
          apiRequest(`spaces/${encodeURIComponent(targetCode)}/leave`, {
            method: 'POST',
            body: '{}'
          })
        );
        if (res) {
          auth.spaces = Array.isArray(res.spaces) ? res.spaces : [];
          if (targetCode === cloud.code) {
            await loadInitialSpaceForAuthedUser();
          } else {
            renderSpaceSheet();
          }
          showToast('已退出该共享空间');
        }
        return;
      }

      const switchBtn = e.target.closest('[data-switch-space]');
      if (switchBtn) {
        const targetCode = switchBtn.dataset.switchSpace;
        if (targetCode === cloud.code) {
          closeSheet();
          return;
        }
        const res = await runCloudWrite(() =>
          apiRequest(`spaces/${encodeURIComponent(targetCode)}`, { method: 'GET' })
        );
        if (res) {
          applyCloudBundle(res);
          closeSheet();
          showToast(`已切换至「${cloud.name}」`);
        }
      }
    });

    // Sheet 7: Account Settings (Change Password & Logout)
    $('changePwdForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const currentPassword = $('currentPwdInput').value;
      const newPassword = $('newPwdInput').value;
      const res = await runCloudWrite(() =>
        apiRequest('auth/password', {
          method: 'POST',
          body: JSON.stringify({ currentPassword, newPassword })
        })
      );
      if (res) {
        $('currentPwdInput').value = '';
        $('newPwdInput').value = '';
        showToast('密码已更新');
      }
    });

    $('logoutBtn').addEventListener('click', async () => {
      if (!confirm('确定退出当前账号吗？')) return;
      try {
        await apiRequest('auth/logout', { method: 'POST', body: '{}' });
      } catch {}
      saveAuthStorage('', null);
      auth.spaces = [];
      state.boxes = [];
      state.items = [];
      showAuthGate();
      showToast('已退出登录');
    });
  }

  // Register Service Worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  bindEvents();
  bootApp();
})();
