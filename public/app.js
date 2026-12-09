(() => {
  'use strict';

  const STORAGE_KEY = 'stash_inventory_v1';
  const LEGACY_STORAGE_KEY = 'moving_inventory_v1';
  const SPACE_META_KEY = 'stash_space_meta_v1';
  const AUTH_TOKEN_KEY = 'stash_auth_token_v1';
  const AUTH_USER_KEY = 'stash_auth_user_v1';
  const DATA_VERSION = 2;

  const DEFAULT_ROOMS = [
    { id: 'room_living', name: '客厅', emoji: '🛋️' },
    { id: 'room_master', name: '主卧', emoji: '🛏️' },
    { id: 'room_second', name: '次卧', emoji: '🪴' },
    { id: 'room_study', name: '书房', emoji: '💻' },
    { id: 'room_kitchen', name: '厨房', emoji: '🍳' },
    { id: 'room_bath', name: '卫生间', emoji: '🧴' },
    { id: 'room_balcony', name: '阳台', emoji: '🧺' },
    { id: 'room_entry', name: '玄关/储物', emoji: '📦' }
  ];

  const CONTAINER_TYPES = [
    { id: 'box', label: '收纳箱/纸箱', emoji: '📦' },
    { id: 'drawer', label: '抽屉', emoji: '🗄️' },
    { id: 'cabinet', label: '柜子/衣柜', emoji: '🚪' },
    { id: 'basket', label: '收纳盒/篮', emoji: '🧺' },
    { id: 'bag', label: '包/行李箱', emoji: '🎒' },
    { id: 'shelf', label: '架子/桌面', emoji: '📍' }
  ];

  const STATUS_LIST = [
    { key: 'active', label: '在位常取', cls: 'status-active' },
    { key: 'stored', label: '封存收纳', cls: 'status-stored' },
    { key: 'moving', label: '搬运外带', cls: 'status-moving' },
    { key: 'review', label: '待整理', cls: 'status-review' }
  ];

  const LEGACY_STATUS_MAP = {
    unpacked: 'active',
    sealed: 'stored',
    moved: 'moving',
    packing: 'review'
  };

  const TAG_OPTIONS = [
    { id: 'frequent', label: '⚡ 高频常用', short: '常用', cls: 'tag-frequent' },
    { id: 'valuable', label: '💎 贵重/证件', short: '贵重', cls: 'tag-valuable' },
    { id: 'fragile', label: '🍷 易碎怕压', short: '易碎', cls: 'tag-fragile' },
    { id: 'seasonal', label: '🗓️ 换季/备用', short: '换季', cls: 'tag-seasonal' }
  ];

  const LEGACY_TAG_MAP = {
    priority: 'frequent',
    care: 'seasonal'
  };

  const ROOM_EMOJIS = ['🛋️', '🛏️', '💻', '🍳', '🧴', '🧺', '📦', '🚪', '🧸', '👗', '🚗', '🏢'];

  let state = {
    version: DATA_VERSION,
    isSample: false,
    sortBy: 'code',
    lastUsedBoxId: null,
    rooms: [],
    boxes: [],
    items: []
  };

  let cloud = {
    status: 'connecting',
    code: '',
    name: 'Stash',
    shareEnabled: true,
    ownerUsername: '',
    hasOwner: false,
    isOwner: true,
    role: 'guest',
    lastPullAt: 0
  };

  let auth = {
    token: '',
    user: null,
    spaces: []
  };

  let ui = {
    selectedRoomId: 'all',
    searchQuery: '',
    activeSheet: null,
    activeBoxId: null,
    highlightItemId: null,
    detailQty: 1,
    quickQty: 1,
    quickSelectedBoxId: null,
    editItemQty: 1,
    boxFormSelectedRoomId: null,
    boxFormContainerType: 'box',
    boxFormSelectedTags: [],
    newRoomEmoji: '🛋️',
    authMode: 'login'
  };

  let toastTimer = null;

  const $ = (id) => document.getElementById(id);

  function uid(prefix) {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return `${prefix}_${window.crypto.randomUUID().slice(0, 12)}`;
    }
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function highlightMatch(text, query) {
    const safeText = escapeHtml(text);
    const trimmed = query.trim();
    if (!trimmed) return safeText;
    const escapedQuery = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escapedQuery})`, 'gi');
    return safeText.replace(regex, '<mark class="hl">$1</mark>');
  }

  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.add('hidden');
    }, 2200);
  }

  function normalizeStatus(status) {
    if (STATUS_LIST.some((s) => s.key === status)) return status;
    return LEGACY_STATUS_MAP[status] || 'active';
  }

  function normalizeTags(tags) {
    if (!Array.isArray(tags)) return [];
    const seen = new Set();
    const out = [];
    for (const raw of tags) {
      const mapped = LEGACY_TAG_MAP[raw] || raw;
      if (TAG_OPTIONS.some((t) => t.id === mapped) && !seen.has(mapped)) {
        seen.add(mapped);
        out.push(mapped);
      }
    }
    return out;
  }

  function normalizeBox(box) {
    return {
      ...box,
      containerType: CONTAINER_TYPES.some((c) => c.id === box.containerType) ? box.containerType : 'box',
      status: normalizeStatus(box.status),
      tags: normalizeTags(box.tags)
    };
  }

  function getContainerMeta(typeId) {
    return CONTAINER_TYPES.find((c) => c.id === typeId) || CONTAINER_TYPES[0];
  }

  function createSampleState() {
    const now = Date.now();
    const rooms = DEFAULT_ROOMS.map((r) => ({ ...r }));
    const box1Id = uid('loc');
    const box2Id = uid('loc');
    const box3Id = uid('loc');

    const boxes = [
      {
        id: box1Id,
        code: '01',
        name: '电视柜左抽屉',
        containerType: 'drawer',
        roomId: 'room_living',
        status: 'active',
        tags: ['frequent'],
        note: '日常小工具与遥控器常放这里',
        createdAt: now - 3600000 * 3,
        updatedAt: now - 3600000 * 3
      },
      {
        id: box2Id,
        code: '02',
        name: '换季衣物收纳箱',
        containerType: 'box',
        roomId: 'room_master',
        status: 'stored',
        tags: ['seasonal'],
        note: '衣柜顶层右侧白色大箱，搬家时可直接整箱带走',
        createdAt: now - 3600000 * 2,
        updatedAt: now - 3600000 * 2
      },
      {
        id: box3Id,
        code: '03',
        name: '证件与数码盒',
        containerType: 'basket',
        roomId: 'room_study',
        status: 'active',
        tags: ['valuable', 'frequent'],
        note: '书桌右下角带锁抽屉内',
        createdAt: now - 3600000,
        updatedAt: now - 3600000
      }
    ];

    const items = [
      { id: uid('item'), boxId: box1Id, name: '5号与7号备用电池', qty: 8, note: '南孚聚能环', unpacked: false, createdAt: now - 3500000 },
      { id: uid('item'), boxId: box1Id, name: '剪刀与透明胶带', qty: 1, note: '', unpacked: false, createdAt: now - 3400000 },
      { id: uid('item'), boxId: box1Id, name: 'HDMI 2.1 连接线', qty: 2, note: '2米黑色', unpacked: false, createdAt: now - 3300000 },
      { id: uid('item'), boxId: box2Id, name: '羽绒服', qty: 2, note: '已抽真空压缩', unpacked: false, createdAt: now - 2500000 },
      { id: uid('item'), boxId: box2Id, name: '羊绒围巾与手套', qty: 3, note: '', unpacked: false, createdAt: now - 2400000 },
      { id: uid('item'), boxId: box2Id, name: '备用四件套', qty: 1, note: '浅灰纯棉', unpacked: false, createdAt: now - 2300000 },
      { id: uid('item'), boxId: box3Id, name: '护照与户口本', qty: 1, note: '透明拉链文件袋', unpacked: false, createdAt: now - 1500000 },
      { id: uid('item'), boxId: box3Id, name: 'MacBook 充电器与线', qty: 1, note: '', unpacked: false, createdAt: now - 1400000 },
      { id: uid('item'), boxId: box3Id, name: '2TB 移动硬盘', qty: 1, note: '含照片备份', unpacked: false, createdAt: now - 1300000 }
    ];

    return {
      version: DATA_VERSION,
      isSample: true,
      sortBy: 'code',
      lastUsedBoxId: box3Id,
      rooms,
      boxes,
      items
    };
  }

  function createEmptyState() {
    return {
      version: DATA_VERSION,
      isSample: false,
      sortBy: 'code',
      lastUsedBoxId: null,
      rooms: DEFAULT_ROOMS.map((r) => ({ ...r })),
      boxes: [],
      items: []
    };
  }

  function loadAuthMeta() {
    try {
      auth.token = localStorage.getItem(AUTH_TOKEN_KEY) || '';
      const rawUser = localStorage.getItem(AUTH_USER_KEY);
      auth.user = rawUser ? JSON.parse(rawUser) : null;
      if (!auth.token) auth.user = null;
    } catch {
      auth.token = '';
      auth.user = null;
    }
  }

  function saveAuthMeta() {
    try {
      if (auth.token && auth.user) {
        localStorage.setItem(AUTH_TOKEN_KEY, auth.token);
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(auth.user));
      } else {
        localStorage.removeItem(AUTH_TOKEN_KEY);
        localStorage.removeItem(AUTH_USER_KEY);
      }
    } catch {}
  }

  function clearAuthMeta() {
    auth.token = '';
    auth.user = null;
    auth.spaces = [];
    saveAuthMeta();
  }

  function loadSpaceMeta() {
    loadAuthMeta();
    try {
      const raw = localStorage.getItem(SPACE_META_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.code) {
          cloud.code = String(parsed.code).toUpperCase();
          cloud.name = parsed.name || 'Stash';
        }
      }
    } catch {}
  }

  function saveSpaceMeta() {
    try {
      localStorage.setItem(SPACE_META_KEY, JSON.stringify({ code: cloud.code, name: cloud.name }));
    } catch {}
  }

  function loadState() {
    loadSpaceMeta();
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
      if (!raw) {
        state = createSampleState();
        saveState();
        return;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.rooms) || !Array.isArray(parsed.boxes) || !Array.isArray(parsed.items)) {
        state = createSampleState();
        saveState();
        return;
      }
      state = {
        version: DATA_VERSION,
        isSample: Boolean(parsed.isSample),
        sortBy: parsed.sortBy === 'updated' ? 'updated' : 'code',
        lastUsedBoxId: parsed.lastUsedBoxId || null,
        rooms: parsed.rooms.length ? parsed.rooms : DEFAULT_ROOMS.map((r) => ({ ...r })),
        boxes: parsed.boxes.map(normalizeBox),
        items: parsed.items
      };
    } catch (err) {
      console.error('Load state failed:', err);
      state = createSampleState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Save state failed:', err);
      showToast('本地存储空间不足，请先导出备份');
    }
  }

  // Relative API helper so app works cleanly both at / and at /stash/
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
    const res = await fetch(apiUrl(subPath), {
      ...options,
      headers
    });
    const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
    if (!res.ok || !data.ok) {
      const err = new Error(data.error || `请求失败 (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function setCloudStatus(status) {
    cloud.status = status;
    renderCloudBadge();
    if (ui.activeSheet === 'syncSheet') renderSyncSheet();
  }

  function applyCloudBundle(bundle) {
    cloud.code = bundle.space.code;
    cloud.name = bundle.space.name || 'Stash';
    cloud.shareEnabled = bundle.space.shareEnabled !== false;
    cloud.ownerUsername = bundle.space.ownerUsername || '';
    cloud.hasOwner = Boolean(bundle.space.hasOwner);
    cloud.isOwner = bundle.space.isOwner !== false;
    cloud.role = bundle.space.role || 'guest';
    cloud.lastPullAt = Date.now();
    if (Array.isArray(bundle.spaces)) {
      auth.spaces = bundle.spaces;
    }
    saveSpaceMeta();

    state.rooms = Array.isArray(bundle.rooms) && bundle.rooms.length ? bundle.rooms : DEFAULT_ROOMS.map((r) => ({ ...r }));
    state.boxes = Array.isArray(bundle.boxes) ? bundle.boxes.map(normalizeBox) : [];
    state.items = Array.isArray(bundle.items) ? bundle.items : [];
    state.isSample = Boolean(bundle.space.isSample);
    saveState();
    renderAll();
    if (ui.activeSheet === 'syncSheet') renderSyncSheet();
  }

  async function refreshAccountSpaces() {
    if (!auth.token) return;
    try {
      const me = await apiRequest('auth/me', { method: 'GET' });
      auth.user = me.user;
      auth.spaces = Array.isArray(me.spaces) ? me.spaces : [];
      saveAuthMeta();
      if (ui.activeSheet === 'syncSheet') renderSyncSheet();
    } catch (err) {
      if (err.status === 401) {
        clearAuthMeta();
        renderCloudBadge();
        if (ui.activeSheet === 'syncSheet') renderSyncSheet();
      }
    }
  }

  async function initCloudSync() {
    const params = new URLSearchParams(location.search);
    const urlCode = (params.get('space') || '').trim().toUpperCase();

    setCloudStatus('syncing');
    try {
      if (auth.token) {
        try {
          const me = await apiRequest('auth/me', { method: 'GET' });
          auth.user = me.user;
          auth.spaces = Array.isArray(me.spaces) ? me.spaces : [];
          saveAuthMeta();
        } catch (err) {
          if (err.status === 401) {
            clearAuthMeta();
          } else {
            throw err;
          }
        }
      }

      if (urlCode) {
        try {
          const data = auth.user
            ? await apiRequest(`spaces/${encodeURIComponent(urlCode)}/join`, { method: 'POST', body: '{}' })
            : await apiRequest(`spaces/${encodeURIComponent(urlCode)}`, { method: 'GET' });
          const prevCode = cloud.code;
          applyCloudBundle(data);
          setCloudStatus('synced');
          if (history.replaceState) {
            history.replaceState(null, '', location.pathname);
          }
          if (urlCode !== prevCode) {
            showToast(auth.user ? `已加入并同步共享空间「${cloud.name}」` : `已连接到共享空间「${cloud.name}」`);
          }
          return;
        } catch (err) {
          if (err.status === 404 || err.status === 403) {
            showToast(err.message || `无法访问同步码 ${urlCode}`);
          } else {
            throw err;
          }
        }
      }

      const preferredCode = cloud.code || (auth.spaces.length > 0 ? auth.spaces[0].code : '');
      if (preferredCode) {
        try {
          const data = await apiRequest(`spaces/${encodeURIComponent(preferredCode)}`, { method: 'GET' });
          applyCloudBundle(data);
          setCloudStatus('synced');
          return;
        } catch (err) {
          if (err.status !== 404 && err.status !== 403) {
            throw err;
          }
          if (auth.spaces.length > 0 && auth.spaces[0].code !== preferredCode) {
            const fallback = await apiRequest(`spaces/${encodeURIComponent(auth.spaces[0].code)}`, { method: 'GET' });
            applyCloudBundle(fallback);
            setCloudStatus('synced');
            return;
          }
        }
      }

      const created = await apiRequest('spaces', {
        method: 'POST',
        body: JSON.stringify({
          name: auth.user ? `${auth.user.username} 的收纳` : 'Stash',
          rooms: state.rooms,
          boxes: state.boxes,
          items: state.items,
          isSample: state.isSample
        })
      });
      applyCloudBundle(created);
      setCloudStatus('synced');
    } catch (err) {
      console.warn('Cloud sync unavailable, using local storage:', err.message);
      setCloudStatus('offline');
    }
  }

  async function pullFromCloud(silent = true) {
    if (!cloud.code) return initCloudSync();
    if (!silent) setCloudStatus('syncing');
    try {
      const [data] = await Promise.all([
        apiRequest(`spaces/${encodeURIComponent(cloud.code)}`, { method: 'GET' }),
        auth.token ? refreshAccountSpaces() : Promise.resolve()
      ]);
      applyCloudBundle(data);
      setCloudStatus('synced');
      if (!silent) showToast('已从云端同步最新数据');
    } catch (err) {
      setCloudStatus('offline');
      if (!silent) showToast(err.message || '云端同步失败');
    }
  }

  function runCloudWrite(task) {
    if (!cloud.code) return;
    setCloudStatus('syncing');
    task()
      .then(() => setCloudStatus('synced'))
      .catch((err) => {
        console.warn('Cloud write failed:', err.message);
        setCloudStatus('offline');
      });
  }

  function syncUpsertBox(box, initialItems = null) {
    runCloudWrite(() =>
      apiRequest(`spaces/${encodeURIComponent(cloud.code)}/boxes/${encodeURIComponent(box.id)}`, {
        method: 'PUT',
        body: JSON.stringify(initialItems ? { ...box, initialItems } : box)
      })
    );
  }

  function syncDeleteBox(boxId) {
    runCloudWrite(() =>
      apiRequest(`spaces/${encodeURIComponent(cloud.code)}/boxes/${encodeURIComponent(boxId)}`, {
        method: 'DELETE'
      })
    );
  }

  function syncBatchAddItems(items) {
    runCloudWrite(() =>
      apiRequest(`spaces/${encodeURIComponent(cloud.code)}/items/batch`, {
        method: 'POST',
        body: JSON.stringify({ items })
      })
    );
  }

  function syncUpsertItem(item) {
    runCloudWrite(() =>
      apiRequest(`spaces/${encodeURIComponent(cloud.code)}/items/${encodeURIComponent(item.id)}`, {
        method: 'PUT',
        body: JSON.stringify(item)
      })
    );
  }

  function syncDeleteItem(itemId) {
    runCloudWrite(() =>
      apiRequest(`spaces/${encodeURIComponent(cloud.code)}/items/${encodeURIComponent(itemId)}`, {
        method: 'DELETE'
      })
    );
  }

  function syncRooms(rooms) {
    runCloudWrite(() =>
      apiRequest(`spaces/${encodeURIComponent(cloud.code)}/rooms`, {
        method: 'PUT',
        body: JSON.stringify({ rooms })
      })
    );
  }

  function syncReplaceState() {
    runCloudWrite(() =>
      apiRequest(`spaces/${encodeURIComponent(cloud.code)}/state`, {
        method: 'PUT',
        body: JSON.stringify({
          rooms: state.rooms,
          boxes: state.boxes,
          items: state.items,
          isSample: state.isSample
        })
      })
    );
  }

  function getRoomById(roomId) {
    return state.rooms.find((r) => r.id === roomId) || { id: '', name: '未分类', emoji: '📦' };
  }

  function getBoxById(boxId) {
    return state.boxes.find((b) => b.id === boxId) || null;
  }

  function getItemsByBox(boxId) {
    return state.items
      .filter((it) => it.boxId === boxId)
      .sort((a, b) => Number(a.unpacked) - Number(b.unpacked) || b.createdAt - a.createdAt);
  }

  function getStatusMeta(statusKey) {
    const normalized = normalizeStatus(statusKey);
    return STATUS_LIST.find((s) => s.key === normalized) || STATUS_LIST[0];
  }

  function suggestNextBoxCode() {
    let maxNum = 0;
    for (const box of state.boxes) {
      const m = String(box.code || '').match(/(\d+)/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (!Number.isNaN(n) && n > maxNum) maxNum = n;
      }
    }
    return String(maxNum + 1).padStart(2, '0');
  }

  function compareBoxCode(a, b) {
    return String(a.code || '').localeCompare(String(b.code || ''), 'zh-CN', { numeric: true, sensitivity: 'base' });
  }

  function parseBatchItems(rawText, defaultQty = 1, defaultNote = '') {
    const parts = String(rawText || '')
      .split(/[、,，;；\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    return parts.map((part) => {
      const m = part.match(/^(.+?)\s*[*×xX]\s*(\d+)$/);
      if (m && m[1].trim()) {
        return {
          name: m[1].trim(),
          qty: Math.max(1, parseInt(m[2], 10) || 1),
          note: defaultNote
        };
      }
      return {
        name: part,
        qty: parts.length === 1 ? Math.max(1, defaultQty) : 1,
        note: parts.length === 1 ? defaultNote : ''
      };
    });
  }

  // Rendering
  function renderCloudBadge() {
    const pill = $('openSyncBtn');
    const textEl = $('syncPillText');
    const titleEl = $('brandTitle');
    if (titleEl) titleEl.textContent = cloud.name || 'Stash';
    if (!pill || !textEl) return;

    pill.classList.remove('is-offline', 'is-syncing');
    if (cloud.status === 'synced' && cloud.code) {
      textEl.textContent = auth.user ? `👤 ${auth.user.username}` : `☁️ ${cloud.code}`;
    } else if (cloud.status === 'syncing' || cloud.status === 'connecting') {
      pill.classList.add('is-syncing');
      textEl.textContent = '☁️ 同步中…';
    } else {
      pill.classList.add('is-offline');
      textEl.textContent = auth.user ? `👤 ${auth.user.username}` : '📱 本地';
    }
  }

  function renderAll() {
    renderCloudBadge();
    renderHeader();
    renderSampleBanner();
    if (ui.searchQuery.trim()) {
      $('browseSection').classList.add('hidden');
      $('searchResultsSection').classList.remove('hidden');
      renderSearchResults();
    } else {
      $('searchResultsSection').classList.add('hidden');
      $('browseSection').classList.remove('hidden');
      renderRoomTabs();
      renderBoxList();
    }
    if (ui.activeSheet === 'boxDetailSheet' && ui.activeBoxId) {
      renderBoxDetail();
    }
  }

  function renderHeader() {
    const boxCount = state.boxes.length;
    const itemEntries = state.items.length;
    const totalQty = state.items.reduce((sum, it) => sum + (Number(it.qty) || 1), 0);
    const statsText = totalQty !== itemEntries
      ? `${boxCount} 处收纳 · ${itemEntries} 种物品（共 ${totalQty} 件）`
      : `${boxCount} 处收纳 · ${itemEntries} 件物品`;
    $('headerStats').textContent = statsText;
  }

  function renderSampleBanner() {
    const banner = $('sampleBanner');
    if (state.isSample && state.boxes.length > 0) {
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
  }

  function renderRoomTabs() {
    const container = $('roomTabs');
    const counts = new Map();
    for (const b of state.boxes) {
      counts.set(b.roomId, (counts.get(b.roomId) || 0) + 1);
    }

    if (ui.selectedRoomId !== 'all' && !state.rooms.some((r) => r.id === ui.selectedRoomId)) {
      ui.selectedRoomId = 'all';
    }

    let html = `
      <button type="button" class="room-tab ${ui.selectedRoomId === 'all' ? 'active' : ''}" data-room-id="all" role="tab" aria-selected="${ui.selectedRoomId === 'all'}">
        <span>全部</span>
        <span class="tab-count">${state.boxes.length}</span>
      </button>
    `;

    for (const room of state.rooms) {
      const c = counts.get(room.id) || 0;
      const active = ui.selectedRoomId === room.id;
      html += `
        <button type="button" class="room-tab ${active ? 'active' : ''}" data-room-id="${escapeHtml(room.id)}" role="tab" aria-selected="${active}">
          <span>${escapeHtml(room.emoji)} ${escapeHtml(room.name)}</span>
          ${c > 0 ? `<span class="tab-count">${c}</span>` : ''}
        </button>
      `;
    }

    html += `
      <button type="button" class="room-tab room-tab-add" id="inlineAddRoomBtn">
        <span>+ 区域</span>
      </button>
    `;

    container.innerHTML = html;
  }

  function renderBoxList() {
    const listEl = $('boxList');
    let boxes = state.boxes.filter((b) => ui.selectedRoomId === 'all' || b.roomId === ui.selectedRoomId);

    if (state.sortBy === 'updated') {
      boxes = [...boxes].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      $('sortLabel').textContent = '最近更新';
    } else {
      boxes = [...boxes].sort(compareBoxCode);
      $('sortLabel').textContent = '按编号';
    }

    const totalItemsInView = boxes.reduce((sum, b) => sum + state.items.filter((i) => i.boxId === b.id).length, 0);
    const currentRoom = ui.selectedRoomId === 'all' ? '全部区域' : getRoomById(ui.selectedRoomId).name;
    $('listSummary').textContent = `${currentRoom} · ${boxes.length} 处收纳 / ${totalItemsInView} 项物品`;

    if (boxes.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">📦</div>
          <h3 class="empty-state-title">${ui.selectedRoomId === 'all' ? '还没有收纳位置' : '这个区域还没有收纳位置'}</h3>
          <p class="empty-state-desc">点击下方「新建收纳位」，记录抽屉、柜子、收纳箱或搬家纸箱里的东西，随时一秒找到。</p>
          <button type="button" class="btn btn-primary" id="emptyNewBoxBtn">+ 新建第一个收纳位</button>
        </div>
      `;
      return;
    }

    const html = boxes.map((box) => {
      const room = getRoomById(box.roomId);
      const containerMeta = getContainerMeta(box.containerType);
      const status = getStatusMeta(box.status);
      const boxItems = getItemsByBox(box.id);
      const checkedCount = boxItems.filter((i) => i.unpacked).length;
      const previewItems = boxItems.slice(0, 6);
      const remain = boxItems.length - previewItems.length;

      const tagsHtml = (box.tags || []).length
        ? `<div class="box-card-tags">${box.tags.map((tid) => {
            const t = TAG_OPTIONS.find((x) => x.id === tid);
            return t ? `<span class="mini-tag ${t.cls}">${escapeHtml(t.label)}</span>` : '';
          }).join('')}</div>`
        : '';

      const itemsHtml = boxItems.length
        ? `<div class="box-card-items">
            ${previewItems.map((it) => `
              <span class="item-chip ${it.unpacked ? 'is-unpacked' : ''}">
                ${escapeHtml(it.name)}${it.qty > 1 ? `<span class="item-chip-qty">×${it.qty}</span>` : ''}
              </span>
            `).join('')}
            ${remain > 0 ? `<span class="item-chip-more">+${remain} 项</span>` : ''}
          </div>`
        : `<div class="box-empty-hint">空收纳位，点右侧按钮快速添加物品</div>`;

      const countText = checkedCount > 0
        ? `共 ${boxItems.length} 项 · 已取出/已拆 ${checkedCount}/${boxItems.length}`
        : `共 ${boxItems.length} 项物品${box.note ? ` · ${box.note}` : ''}`;

      return `
        <article class="box-card" data-open-box="${escapeHtml(box.id)}">
          <div class="box-card-top">
            <div class="box-card-head">
              <span class="box-code-badge">#${escapeHtml(box.code)}</span>
              <div class="box-card-title-wrap">
                <h2 class="box-card-title">${escapeHtml(box.name || `${room.name} ${containerMeta.label}`)}</h2>
                <div class="box-card-room">
                  <span>${escapeHtml(room.emoji)} ${escapeHtml(room.name)}</span>
                  <span>·</span>
                  <span>${escapeHtml(containerMeta.emoji)} ${escapeHtml(containerMeta.label)}</span>
                </div>
              </div>
            </div>
            <span class="status-pill ${status.cls}">${escapeHtml(status.label)}</span>
          </div>
          ${tagsHtml}
          ${itemsHtml}
          <div class="box-card-footer">
            <span class="box-card-count">${escapeHtml(countText)}</span>
            <button type="button" class="card-quick-add" data-quick-add-box="${escapeHtml(box.id)}">+ 记物品</button>
          </div>
        </article>
      `;
    }).join('');

    listEl.innerHTML = html;
  }

  function renderSearchResults() {
    const section = $('searchResultsSection');
    const q = ui.searchQuery.trim();
    const ql = q.toLowerCase();

    const matchedItems = state.items.filter((it) => {
      const box = getBoxById(it.boxId);
      const room = box ? getRoomById(box.roomId) : null;
      const containerMeta = box ? getContainerMeta(box.containerType) : null;
      return (
        it.name.toLowerCase().includes(ql) ||
        (it.note && it.note.toLowerCase().includes(ql)) ||
        (box && String(box.code).toLowerCase().includes(ql)) ||
        (box && box.name && box.name.toLowerCase().includes(ql)) ||
        (room && room.name.toLowerCase().includes(ql)) ||
        (containerMeta && containerMeta.label.toLowerCase().includes(ql))
      );
    });

    const matchedBoxes = state.boxes.filter((b) => {
      const room = getRoomById(b.roomId);
      const containerMeta = getContainerMeta(b.containerType);
      const tagLabels = (b.tags || [])
        .map((tid) => (TAG_OPTIONS.find((t) => t.id === tid) || {}).label || '')
        .join(' ');
      return (
        String(b.code).toLowerCase().includes(ql) ||
        (b.name && b.name.toLowerCase().includes(ql)) ||
        (b.note && b.note.toLowerCase().includes(ql)) ||
        room.name.toLowerCase().includes(ql) ||
        containerMeta.label.toLowerCase().includes(ql) ||
        tagLabels.toLowerCase().includes(ql)
      );
    }).sort(compareBoxCode);

    if (matchedItems.length === 0 && matchedBoxes.length === 0) {
      section.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">🔍</div>
          <h3 class="empty-state-title">没有找到「${escapeHtml(q)}」</h3>
          <p class="empty-state-desc">试试搜物品关键词、位置编号，或直接把这件物品记进收纳位里。</p>
          <button type="button" class="btn btn-primary" id="searchQuickAddBtn">⚡ 速记「${escapeHtml(q)}」</button>
        </div>
      `;
      return;
    }

    let html = '';

    if (matchedItems.length > 0) {
      html += `<div class="search-section-label">找到 ${matchedItems.length} 件相关物品</div>`;
      html += `<div class="search-result-list">`;
      for (const it of matchedItems) {
        const box = getBoxById(it.boxId);
        const room = box ? getRoomById(box.roomId) : { emoji: '📦', name: '未知' };
        const containerMeta = box ? getContainerMeta(box.containerType) : CONTAINER_TYPES[0];
        html += `
          <div class="search-item-card" data-jump-box="${escapeHtml(it.boxId)}" data-jump-item="${escapeHtml(it.id)}">
            <div class="search-item-info">
              <div class="search-item-name">
                ${highlightMatch(it.name, q)}${it.qty > 1 ? ` <span class="item-chip-qty">×${it.qty}</span>` : ''}
              </div>
              ${it.note ? `<div class="search-item-note">${highlightMatch(it.note, q)}</div>` : ''}
              <div class="search-item-note">${escapeHtml(containerMeta.emoji)} ${escapeHtml(box && box.name ? box.name : containerMeta.label)}</div>
            </div>
            <div class="search-item-loc">
              <span class="loc-box-pill">#${escapeHtml(box ? box.code : '?')}</span>
              <span class="loc-room-text">${escapeHtml(room.emoji)} ${escapeHtml(room.name)}</span>
            </div>
          </div>
        `;
      }
      html += `</div>`;
    }

    if (matchedBoxes.length > 0) {
      html += `<div class="search-section-label">找到 ${matchedBoxes.length} 处相关收纳位</div>`;
      html += `<div class="search-result-list">`;
      for (const box of matchedBoxes) {
        const room = getRoomById(box.roomId);
        const containerMeta = getContainerMeta(box.containerType);
        const count = state.items.filter((i) => i.boxId === box.id).length;
        html += `
          <div class="search-item-card" data-jump-box="${escapeHtml(box.id)}">
            <div class="search-item-info">
              <div class="search-item-name">${highlightMatch(box.name || `${room.name} ${containerMeta.label}`, q)}</div>
              <div class="search-item-note">${escapeHtml(room.emoji)} ${highlightMatch(room.name, q)} · ${escapeHtml(containerMeta.label)} · ${count} 项物品${box.note ? ` · ${highlightMatch(box.note, q)}` : ''}</div>
            </div>
            <div class="search-item-loc">
              <span class="loc-box-pill">#${highlightMatch(box.code, q)}</span>
            </div>
          </div>
        `;
      }
      html += `</div>`;
    }

    section.innerHTML = html;
  }

  // Sheets
  function openSheet(sheetId) {
    closeAllSheets(false);
    ui.activeSheet = sheetId;
    $('sheetBackdrop').classList.remove('hidden');
    $(sheetId).classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeAllSheets(resetBody = true) {
    document.querySelectorAll('.sheet').forEach((s) => s.classList.add('hidden'));
    $('sheetBackdrop').classList.add('hidden');
    ui.activeSheet = null;
    if (resetBody) {
      document.body.style.overflow = '';
    }
  }

  // Sheet 1: Container Detail
  function openBoxDetail(boxId, options = {}) {
    const box = getBoxById(boxId);
    if (!box) return;
    ui.activeBoxId = boxId;
    ui.highlightItemId = options.highlightItemId || null;
    ui.detailQty = 1;
    $('detailQtyVal').textContent = '1';
    $('detailItemNameInput').value = '';
    $('detailItemNoteInput').value = '';
    state.lastUsedBoxId = boxId;
    saveState();

    renderBoxDetail();
    openSheet('boxDetailSheet');

    if (options.focusAdd) {
      setTimeout(() => $('detailItemNameInput').focus(), 200);
    } else if (ui.highlightItemId) {
      setTimeout(() => {
        const target = document.querySelector(`[data-item-row-id="${ui.highlightItemId}"]`);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 220);
    }
  }

  function renderBoxDetail() {
    const box = getBoxById(ui.activeBoxId);
    if (!box) {
      closeAllSheets();
      return;
    }
    const room = getRoomById(box.roomId);
    const containerMeta = getContainerMeta(box.containerType);
    const items = getItemsByBox(box.id);

    $('detailBoxCode').textContent = `#${box.code}`;
    $('detailBoxTitle').textContent = box.name || `${room.name} ${containerMeta.label}`;
    $('detailBoxSub').textContent = `${room.emoji} ${room.name} · ${containerMeta.emoji} ${containerMeta.label} · 共 ${items.length} 项`;

    $('detailStatusSegment').innerHTML = STATUS_LIST.map((s) => `
      <button type="button" class="status-seg-btn ${box.status === s.key ? 'active' : ''}" data-set-status="${s.key}" role="radio" aria-checked="${box.status === s.key}">
        ${escapeHtml(s.label)}
      </button>
    `).join('');

    const extraEl = $('detailExtra');
    const tags = (box.tags || []).map((tid) => TAG_OPTIONS.find((t) => t.id === tid)).filter(Boolean);
    if (tags.length || box.note) {
      extraEl.classList.remove('hidden');
      extraEl.innerHTML = `
        ${tags.map((t) => `<span class="mini-tag ${t.cls}">${escapeHtml(t.label)}</span>`).join('')}
        ${box.note ? `<span>备注：${escapeHtml(box.note)}</span>` : ''}
      `;
    } else {
      extraEl.classList.add('hidden');
    }

    $('detailItemsCount').textContent = `收纳物品 (${items.length})`;

    const listEl = $('detailItemsList');
    if (items.length === 0) {
      listEl.innerHTML = `<div class="empty-state" style="padding:26px 16px;"><p class="empty-state-desc" style="margin:0;">这里还是空的，在上方输入框里记下放进去的物品吧。</p></div>`;
      return;
    }

    listEl.innerHTML = items.map((it) => `
      <div class="detail-item-row ${it.unpacked ? 'is-unpacked' : ''} ${ui.highlightItemId === it.id ? 'highlight-flash' : ''}" data-item-row-id="${escapeHtml(it.id)}">
        <button type="button" class="check-circle ${it.unpacked ? 'checked' : ''}" data-toggle-unpack="${escapeHtml(it.id)}" aria-label="标记已取出或已拆">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"/>
          </svg>
        </button>
        <div class="detail-item-main" data-edit-item="${escapeHtml(it.id)}">
          <div class="detail-item-name">${escapeHtml(it.name)}</div>
          ${it.note ? `<div class="detail-item-note">${escapeHtml(it.note)}</div>` : ''}
        </div>
        <div class="item-row-qty">
          <button type="button" class="qty-btn" data-item-qty-delta="-1" data-item-id="${escapeHtml(it.id)}" aria-label="减少数量">−</button>
          <span class="qty-val">${it.qty}</span>
          <button type="button" class="qty-btn" data-item-qty-delta="1" data-item-id="${escapeHtml(it.id)}" aria-label="增加数量">+</button>
        </div>
      </div>
    `).join('');
  }

  // Sheet 2: Create / Edit Storage Container
  function openBoxForm(boxId = null) {
    const isEdit = Boolean(boxId);
    const box = isEdit ? getBoxById(boxId) : null;

    $('boxFormTitle').textContent = isEdit ? `编辑 #${box.code}` : '新建收纳位';
    $('boxFormId').value = isEdit ? box.id : '';
    $('boxCodeInput').value = isEdit ? box.code : suggestNextBoxCode();
    $('boxNameInput').value = isEdit ? (box.name || '') : '';
    $('boxNoteInput').value = isEdit ? (box.note || '') : '';
    $('boxInitialItemsInput').value = '';

    $('boxInitialItemsField').classList.toggle('hidden', isEdit);
    $('deleteBoxBtn').classList.toggle('hidden', !isEdit);
    $('boxFormSubmitBtn').textContent = isEdit ? '保存修改' : '创建收纳位';

    const defaultRoomId = isEdit
      ? box.roomId
      : (ui.selectedRoomId !== 'all' ? ui.selectedRoomId : (state.rooms[0] ? state.rooms[0].id : ''));
    ui.boxFormSelectedRoomId = defaultRoomId;
    ui.boxFormContainerType = isEdit ? (box.containerType || 'box') : 'box';
    ui.boxFormSelectedTags = isEdit ? [...(box.tags || [])] : [];

    renderBoxFormChoices();
    openSheet('boxFormSheet');
  }

  function renderBoxFormChoices() {
    $('boxContainerTypeChoices').innerHTML = CONTAINER_TYPES.map((c) => `
      <button type="button" class="choice-pill ${ui.boxFormContainerType === c.id ? 'selected' : ''}" data-pick-container="${escapeHtml(c.id)}">
        <span>${escapeHtml(c.emoji)}</span>
        <span>${escapeHtml(c.label)}</span>
      </button>
    `).join('');

    $('boxRoomChoices').innerHTML = state.rooms.map((r) => `
      <button type="button" class="choice-pill ${ui.boxFormSelectedRoomId === r.id ? 'selected' : ''}" data-pick-room="${escapeHtml(r.id)}">
        <span>${escapeHtml(r.emoji)}</span>
        <span>${escapeHtml(r.name)}</span>
      </button>
    `).join('');

    $('boxTagChoices').innerHTML = TAG_OPTIONS.map((t) => `
      <button type="button" class="choice-pill ${ui.boxFormSelectedTags.includes(t.id) ? 'selected' : ''}" data-toggle-tag="${escapeHtml(t.id)}">
        <span>${escapeHtml(t.label)}</span>
      </button>
    `).join('');
  }

  // Sheet 3: Quick Add Item
  function openQuickAddItem(prefillName = '') {
    if (state.boxes.length === 0) {
      showToast('先新建一个收纳位再录入物品吧');
      openBoxForm(null);
      return;
    }

    const sortedBoxes = [...state.boxes].sort((a, b) => {
      if (a.id === state.lastUsedBoxId) return -1;
      if (b.id === state.lastUsedBoxId) return 1;
      return compareBoxCode(a, b);
    });

    ui.quickSelectedBoxId = getBoxById(state.lastUsedBoxId) ? state.lastUsedBoxId : sortedBoxes[0].id;
    ui.quickQty = 1;
    $('quickQtyVal').textContent = '1';
    $('quickItemNameInput').value = prefillName;
    $('quickItemNoteInput').value = '';

    renderQuickBoxPills(sortedBoxes);
    openSheet('quickAddItemSheet');
    setTimeout(() => $('quickItemNameInput').focus(), 200);
  }

  function renderQuickBoxPills(boxesList = null) {
    const boxes = boxesList || [...state.boxes].sort(compareBoxCode);
    $('quickBoxPills').innerHTML = boxes.map((b) => {
      const room = getRoomById(b.roomId);
      const containerMeta = getContainerMeta(b.containerType);
      const selected = ui.quickSelectedBoxId === b.id;
      return `
        <button type="button" class="choice-pill ${selected ? 'selected' : ''}" data-quick-pick-box="${escapeHtml(b.id)}">
          <span>${escapeHtml(containerMeta.emoji)} #${escapeHtml(b.code)}</span>
          <span>${escapeHtml(b.name || room.name)}</span>
        </button>
      `;
    }).join('');
  }

  function submitQuickAdd(keepOpen) {
    const box = getBoxById(ui.quickSelectedBoxId);
    if (!box) {
      showToast('请先选择目标收纳位');
      return;
    }
    const rawName = $('quickItemNameInput').value.trim();
    if (!rawName) {
      $('quickItemNameInput').focus();
      return;
    }
    const note = $('quickItemNoteInput').value.trim();
    const parsed = parseBatchItems(rawName, ui.quickQty, note);
    const now = Date.now();
    const createdItems = parsed.map((p, idx) => ({
      id: uid('item'),
      boxId: box.id,
      name: p.name,
      qty: p.qty,
      note: p.note,
      unpacked: false,
      createdAt: now + idx
    }));
    state.items.push(...createdItems);
    box.updatedAt = now;
    state.lastUsedBoxId = box.id;
    state.isSample = false;
    saveState();
    syncBatchAddItems(createdItems);
    renderAll();

    showToast(`已将 ${createdItems.length} 项物品记入 #${box.code}`);

    if (keepOpen) {
      $('quickItemNameInput').value = '';
      $('quickItemNoteInput').value = '';
      ui.quickQty = 1;
      $('quickQtyVal').textContent = '1';
      $('quickItemNameInput').focus();
    } else {
      closeAllSheets();
    }
  }

  // Sheet 4: Edit Item
  function openItemEdit(itemId) {
    const item = state.items.find((i) => i.id === itemId);
    if (!item) return;

    $('editItemId').value = item.id;
    $('editItemNameInput').value = item.name;
    $('editItemNoteInput').value = item.note || '';
    ui.editItemQty = Math.max(1, Number(item.qty) || 1);
    $('editItemQtyVal').textContent = String(ui.editItemQty);

    const sortedBoxes = [...state.boxes].sort(compareBoxCode);
    $('editItemBoxSelect').innerHTML = sortedBoxes.map((b) => {
      const r = getRoomById(b.roomId);
      const c = getContainerMeta(b.containerType);
      return `<option value="${escapeHtml(b.id)}" ${b.id === item.boxId ? 'selected' : ''}>#${escapeHtml(b.code)} ${escapeHtml(b.name || c.label)}（${escapeHtml(r.name)}）</option>`;
    }).join('');

    openSheet('itemEditSheet');
  }

  // Sheet 5: Manage Rooms
  function openRoomsSheet() {
    ui.newRoomEmoji = ROOM_EMOJIS[0];
    $('newRoomNameInput').value = '';
    renderRoomsSheet();
    openSheet('roomsSheet');
  }

  function renderRoomsSheet() {
    $('roomEmojiPicker').innerHTML = ROOM_EMOJIS.map((em) => `
      <button type="button" class="emoji-btn ${ui.newRoomEmoji === em ? 'selected' : ''}" data-pick-emoji="${em}">${em}</button>
    `).join('');

    $('roomsManageList').innerHTML = state.rooms.map((r) => {
      const count = state.boxes.filter((b) => b.roomId === r.id).length;
      return `
        <div class="room-manage-row">
          <div class="room-manage-info">
            <span>${escapeHtml(r.emoji)}</span>
            <span>${escapeHtml(r.name)}</span>
            <span class="room-manage-count">${count} 处</span>
          </div>
          ${state.rooms.length > 1 ? `<button type="button" class="room-delete-btn" data-delete-room="${escapeHtml(r.id)}">删除</button>` : ''}
        </div>
      `;
    }).join('');
  }

  // Sheet 6: Backup & Export
  function openBackupSheet() {
    const totalQty = state.items.reduce((sum, it) => sum + (Number(it.qty) || 1), 0);
    const cloudDesc = cloud.status === 'synced' && cloud.code
      ? `数据已实时同步到 Cloudflare D1 云端（同步码：${cloud.code}），同时也支持随时导出离线备份。`
      : '数据保存在当前手机浏览器本地，建议定期导出一份备份。';
    $('backupSummary').textContent = `当前已保存 ${state.boxes.length} 处收纳、${state.items.length} 种物品（共 ${totalQty} 件）、${state.rooms.length} 个区域。${cloudDesc}`;
    $('pasteImportBox').classList.add('hidden');
    $('pasteImportTextarea').value = '';
    openSheet('backupSheet');
  }

  // Sheet 7: Account, Cloud Sync & Sharing Sheet
  function openSyncSheet() {
    $('joinCodeInput').value = '';
    $('renameSpaceInput').value = cloud.name || '';
    $('authPasswordInput').value = '';
    $('changePwdForm').classList.add('hidden');
    $('currentPwdInput').value = '';
    $('newPwdInput').value = '';
    renderSyncSheet();
    openSheet('syncSheet');
    if (auth.token) {
      refreshAccountSpaces();
    }
  }

  function renderAuthModeUI() {
    const isReg = ui.authMode === 'register';
    $('authTabLogin').classList.toggle('active', !isReg);
    $('authTabLogin').setAttribute('aria-selected', String(!isReg));
    $('authTabRegister').classList.toggle('active', isReg);
    $('authTabRegister').setAttribute('aria-selected', String(isReg));
    $('authModeHint').textContent = isReg
      ? '注册后自动绑定当前收纳数据，在任意手机登录即可查到自己的全部空间。'
      : '输入用户名和密码，立即同步你账号下的所有收纳空间。';
    $('authSubmitBtn').textContent = isReg ? '注册并绑定当前数据' : '登录并同步';
    $('authPasswordInput').setAttribute('autocomplete', isReg ? 'new-password' : 'current-password');
  }

  function renderSyncSheet() {
    const isLoggedIn = Boolean(auth.user);
    $('authGuestCard').classList.toggle('hidden', isLoggedIn);
    $('authUserCard').classList.toggle('hidden', !isLoggedIn);

    if (isLoggedIn) {
      const uname = auth.user.username || 'U';
      $('authUserAvatar').textContent = uname.slice(0, 1).toUpperCase();
      $('authUsernameDisplay').textContent = uname;
    } else {
      renderAuthModeUI();
    }

    $('syncSpaceName').textContent = cloud.name || 'Stash';
    $('syncCodeDisplay').textContent = cloud.code || '未连接';
    $('syncStatusDesc').textContent = cloud.status === 'synced'
      ? (cloud.shareEnabled ? '云端实时同步 · 可通过链接或同步码分享给他人' : '云端实时同步 · 仅自己账号可访问（已关闭对外共享）')
      : (cloud.status === 'syncing' ? '正在与云端同步…' : '当前为离线本地模式，网络恢复后可点击「同步」');

    const roleBadge = $('syncSpaceRoleBadge');
    if (cloud.hasOwner) {
      roleBadge.classList.remove('hidden');
      if (cloud.isOwner) {
        roleBadge.textContent = '我的空间';
        roleBadge.classList.remove('is-shared');
      } else {
        roleBadge.textContent = cloud.ownerUsername ? `来自 @${cloud.ownerUsername}` : '他人共享';
        roleBadge.classList.add('is-shared');
      }
    } else {
      roleBadge.classList.add('hidden');
    }

    const canManageShare = Boolean(cloud.code && cloud.isOwner);
    $('shareToggleRow').classList.toggle('hidden', !canManageShare);
    $('rotateCodeBtn').classList.toggle('hidden', !canManageShare);
    if (canManageShare) {
      $('shareEnabledCheckbox').checked = cloud.shareEnabled;
      $('shareToggleDesc').textContent = cloud.shareEnabled
        ? '开启后，收到链接或同步码的人可查看和协作编辑'
        : '已关闭对外共享，仅你登录账号的设备可访问';
    }

    $('nativeShareBtn').classList.toggle('hidden', typeof navigator.share !== 'function');

    const mySpacesGroup = $('mySpacesGroup');
    mySpacesGroup.classList.toggle('hidden', !isLoggedIn);
    $('createNewSpaceBtn').classList.toggle('hidden', isLoggedIn);

    if (isLoggedIn) {
      const listEl = $('mySpacesList');
      if (!auth.spaces || auth.spaces.length === 0) {
        listEl.innerHTML = `<div class="account-hint">暂无绑定的空间，点击上方「+ 新建空间」开始。</div>`;
      } else {
        listEl.innerHTML = auth.spaces.map((sp) => {
          const isCurrent = sp.code === cloud.code;
          const isOwner = sp.role === 'owner';
          const roleText = isOwner ? '我的' : `协作 · @${sp.ownerUsername || '他人'}`;
          return `
            <div class="space-row ${isCurrent ? 'is-current' : ''}" data-switch-space="${escapeHtml(sp.code)}">
              <div class="space-row-main">
                <div class="space-row-top">
                  <span class="space-row-name">${escapeHtml(sp.name)}</span>
                  <span class="space-row-code">${escapeHtml(sp.code)}</span>
                </div>
                <div class="space-row-meta">${escapeHtml(roleText)} · ${sp.boxCount} 处收纳 / ${sp.itemCount} 项物品${!sp.shareEnabled ? ' · 🔒私密' : ''}</div>
              </div>
              <div class="space-row-actions">
                ${isCurrent ? '<span class="space-current-tag">当前</span>' : ''}
                ${!isOwner ? `<button type="button" class="room-delete-btn" data-leave-space="${escapeHtml(sp.code)}">退出</button>` : ''}
              </div>
            </div>
          `;
        }).join('');
      }
    }

    $('joinSpaceSubmitBtn').textContent = isLoggedIn ? '加入' : '切换';
  }

  function getExportPayload() {
    return {
      app: 'stash',
      version: DATA_VERSION,
      exportedAt: new Date().toISOString(),
      rooms: state.rooms,
      boxes: state.boxes,
      items: state.items
    };
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function copyToClipboard(text, successMsg) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMsg);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast(successMsg);
    }
  }

  function dateStamp() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  }

  function buildPlainTextList() {
    const sorted = [...state.boxes].sort(compareBoxCode);
    const lines = [`📦 ${cloud.name || 'Stash 物品清单'}（共 ${sorted.length} 处收纳，${state.items.length} 项物品）`, ''];
    for (const box of sorted) {
      const room = getRoomById(box.roomId);
      const containerMeta = getContainerMeta(box.containerType);
      const status = getStatusMeta(box.status).label;
      const tags = (box.tags || [])
        .map((tid) => (TAG_OPTIONS.find((t) => t.id === tid) || {}).short)
        .filter(Boolean);
      const tagStr = tags.length ? ` [${tags.join('/')}]` : '';
      lines.push(`【#${box.code} ${box.name || containerMeta.label}】${room.emoji}${room.name} · ${containerMeta.label} · ${status}${tagStr}`);
      if (box.note) lines.push(`  备注：${box.note}`);
      const items = getItemsByBox(box.id);
      if (items.length === 0) {
        lines.push('  （暂无物品）');
      } else {
        for (const it of items) {
          const qtyStr = it.qty > 1 ? ` ×${it.qty}` : '';
          const noteStr = it.note ? `（${it.note}）` : '';
          const check = it.unpacked ? '✓ ' : '- ';
          lines.push(`  ${check}${it.name}${qtyStr}${noteStr}`);
        }
      }
      lines.push('');
    }
    return lines.join('\n').trim();
  }

  function buildCsvContent() {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [['编号', '收纳位名称', '容器类型', '所属区域', '状态', '提醒标签', '位置备注', '物品名称', '数量', '物品备注', '已取出/已拆']];
    const sorted = [...state.boxes].sort(compareBoxCode);
    for (const box of sorted) {
      const room = getRoomById(box.roomId);
      const containerMeta = getContainerMeta(box.containerType);
      const status = getStatusMeta(box.status).label;
      const tags = (box.tags || [])
        .map((tid) => (TAG_OPTIONS.find((t) => t.id === tid) || {}).short)
        .filter(Boolean)
        .join('/');
      const items = getItemsByBox(box.id);
      if (items.length === 0) {
        rows.push([box.code, box.name || '', containerMeta.label, room.name, status, tags, box.note || '', '', '', '', '']);
      } else {
        for (const it of items) {
          rows.push([box.code, box.name || '', containerMeta.label, room.name, status, tags, box.note || '', it.name, it.qty, it.note || '', it.unpacked ? '是' : '否']);
        }
      }
    }
    return '\uFEFF' + rows.map((r) => r.map(esc).join(',')).join('\n');
  }

  function importJsonString(rawText) {
    try {
      const parsed = JSON.parse(rawText);
      if (!parsed || !Array.isArray(parsed.boxes) || !Array.isArray(parsed.items)) {
        showToast('备份格式无效，请检查文件内容');
        return;
      }
      const modeInput = document.querySelector('input[name="importMode"]:checked');
      const mode = modeInput ? modeInput.value : 'merge';

      const incomingRooms = Array.isArray(parsed.rooms) && parsed.rooms.length ? parsed.rooms : DEFAULT_ROOMS;
      const incomingBoxes = parsed.boxes.map(normalizeBox);

      if (mode === 'replace') {
        state.rooms = incomingRooms;
        state.boxes = incomingBoxes;
        state.items = parsed.items;
      } else {
        const roomIds = new Set(state.rooms.map((r) => r.id));
        for (const r of incomingRooms) {
          if (r && r.id && !roomIds.has(r.id)) {
            state.rooms.push(r);
            roomIds.add(r.id);
          }
        }
        const boxIds = new Set(state.boxes.map((b) => b.id));
        for (const b of incomingBoxes) {
          if (b && b.id && !boxIds.has(b.id)) {
            state.boxes.push(b);
            boxIds.add(b.id);
          }
        }
        const itemIds = new Set(state.items.map((i) => i.id));
        for (const it of parsed.items) {
          if (it && it.id && !itemIds.has(it.id)) {
            state.items.push(it);
            itemIds.add(it.id);
          }
        }
      }

      state.isSample = false;
      saveState();
      syncReplaceState();
      renderAll();
      closeAllSheets();
      showToast(mode === 'replace' ? '已覆盖恢复备份数据' : '已合并导入备份数据');
    } catch (err) {
      console.error(err);
      showToast('JSON 解析失败，请确认粘贴内容完整');
    }
  }

  // Event Binding
  function bindEvents() {
    const searchInput = $('searchInput');
    const searchClearBtn = $('searchClearBtn');

    searchInput.addEventListener('input', () => {
      ui.searchQuery = searchInput.value;
      searchClearBtn.classList.toggle('hidden', !ui.searchQuery);
      renderAll();
    });

    searchClearBtn.addEventListener('click', () => {
      ui.searchQuery = '';
      searchInput.value = '';
      searchClearBtn.classList.add('hidden');
      renderAll();
      searchInput.focus();
    });

    $('clearSampleBtn').addEventListener('click', () => {
      state = createEmptyState();
      saveState();
      syncReplaceState();
      renderAll();
      showToast('已清空示例数据，可以开始记录啦');
    });

    $('openSyncBtn').addEventListener('click', openSyncSheet);
    $('openRoomsBtn').addEventListener('click', openRoomsSheet);
    $('openBackupBtn').addEventListener('click', openBackupSheet);

    $('sortToggleBtn').addEventListener('click', () => {
      state.sortBy = state.sortBy === 'code' ? 'updated' : 'code';
      saveState();
      renderBoxList();
    });

    $('newBoxBtn').addEventListener('click', () => openBoxForm(null));
    $('quickAddItemBtn').addEventListener('click', () => openQuickAddItem(''));

    $('roomTabs').addEventListener('click', (e) => {
      const addBtn = e.target.closest('#inlineAddRoomBtn');
      if (addBtn) {
        openRoomsSheet();
        return;
      }
      const tab = e.target.closest('[data-room-id]');
      if (tab) {
        ui.selectedRoomId = tab.dataset.roomId;
        renderRoomTabs();
        renderBoxList();
      }
    });

    $('boxList').addEventListener('click', (e) => {
      const emptyBtn = e.target.closest('#emptyNewBoxBtn');
      if (emptyBtn) {
        openBoxForm(null);
        return;
      }
      const quickBtn = e.target.closest('[data-quick-add-box]');
      if (quickBtn) {
        e.stopPropagation();
        openBoxDetail(quickBtn.dataset.quickAddBox, { focusAdd: true });
        return;
      }
      const card = e.target.closest('[data-open-box]');
      if (card) {
        openBoxDetail(card.dataset.openBox);
      }
    });

    $('searchResultsSection').addEventListener('click', (e) => {
      const quickAdd = e.target.closest('#searchQuickAddBtn');
      if (quickAdd) {
        openQuickAddItem(ui.searchQuery.trim());
        return;
      }
      const jumpCard = e.target.closest('[data-jump-box]');
      if (jumpCard) {
        openBoxDetail(jumpCard.dataset.jumpBox, {
          highlightItemId: jumpCard.dataset.jumpItem || null
        });
      }
    });

    $('sheetBackdrop').addEventListener('click', () => closeAllSheets());
    document.querySelectorAll('[data-close-sheet]').forEach((btn) => {
      btn.addEventListener('click', () => closeAllSheets());
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && ui.activeSheet) closeAllSheets();
    });

    // Detail Sheet interactions
    $('detailEditBoxBtn').addEventListener('click', () => {
      if (ui.activeBoxId) openBoxForm(ui.activeBoxId);
    });

    $('detailStatusSegment').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-set-status]');
      if (!btn || !ui.activeBoxId) return;
      const box = getBoxById(ui.activeBoxId);
      if (!box) return;
      box.status = btn.dataset.setStatus;
      box.updatedAt = Date.now();
      state.isSample = false;
      saveState();
      syncUpsertBox(box);
      renderAll();
      showToast(`已更新为「${getStatusMeta(box.status).label}」`);
    });

    $('detailQtyMinus').addEventListener('click', () => {
      ui.detailQty = Math.max(1, ui.detailQty - 1);
      $('detailQtyVal').textContent = String(ui.detailQty);
    });
    $('detailQtyPlus').addEventListener('click', () => {
      ui.detailQty = Math.min(999, ui.detailQty + 1);
      $('detailQtyVal').textContent = String(ui.detailQty);
    });

    $('detailAddItemForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const box = getBoxById(ui.activeBoxId);
      if (!box) return;
      const rawName = $('detailItemNameInput').value.trim();
      if (!rawName) return;
      const note = $('detailItemNoteInput').value.trim();
      const parsed = parseBatchItems(rawName, ui.detailQty, note);
      const now = Date.now();
      const createdItems = parsed.map((p, idx) => ({
        id: uid('item'),
        boxId: box.id,
        name: p.name,
        qty: p.qty,
        note: p.note,
        unpacked: false,
        createdAt: now + idx
      }));
      state.items.push(...createdItems);
      box.updatedAt = now;
      state.isSample = false;
      saveState();
      syncBatchAddItems(createdItems);

      $('detailItemNameInput').value = '';
      $('detailItemNoteInput').value = '';
      ui.detailQty = 1;
      $('detailQtyVal').textContent = '1';
      ui.highlightItemId = null;

      renderAll();
      showToast(createdItems.length > 1 ? `批量添加了 ${createdItems.length} 项物品` : `已添加「${createdItems[0].name}」`);
      $('detailItemNameInput').focus();
    });

    $('detailItemsList').addEventListener('click', (e) => {
      const unpackBtn = e.target.closest('[data-toggle-unpack]');
      if (unpackBtn) {
        const it = state.items.find((x) => x.id === unpackBtn.dataset.toggleUnpack);
        if (it) {
          it.unpacked = !it.unpacked;
          const box = getBoxById(it.boxId);
          if (box) box.updatedAt = Date.now();
          saveState();
          syncUpsertItem(it);
          renderAll();
        }
        return;
      }

      const qtyBtn = e.target.closest('[data-item-qty-delta]');
      if (qtyBtn) {
        const it = state.items.find((x) => x.id === qtyBtn.dataset.itemId);
        if (!it) return;
        const delta = parseInt(qtyBtn.dataset.itemQtyDelta, 10);
        const nextQty = (Number(it.qty) || 1) + delta;
        if (nextQty <= 0) {
          if (confirm(`确定删除「${it.name}」吗？`)) {
            state.items = state.items.filter((x) => x.id !== it.id);
            saveState();
            syncDeleteItem(it.id);
            renderAll();
            showToast(`已删除「${it.name}」`);
          }
        } else {
          it.qty = Math.min(999, nextQty);
          saveState();
          syncUpsertItem(it);
          renderAll();
        }
        return;
      }

      const editArea = e.target.closest('[data-edit-item]');
      if (editArea) {
        openItemEdit(editArea.dataset.editItem);
      }
    });

    // Box Form interactions
    $('boxContainerTypeChoices').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-container]');
      if (!btn) return;
      ui.boxFormContainerType = btn.dataset.pickContainer;
      renderBoxFormChoices();
    });

    $('boxRoomChoices').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-room]');
      if (!btn) return;
      ui.boxFormSelectedRoomId = btn.dataset.pickRoom;
      renderBoxFormChoices();
    });

    $('boxTagChoices').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-toggle-tag]');
      if (!btn) return;
      const tid = btn.dataset.toggleTag;
      if (ui.boxFormSelectedTags.includes(tid)) {
        ui.boxFormSelectedTags = ui.boxFormSelectedTags.filter((x) => x !== tid);
      } else {
        ui.boxFormSelectedTags.push(tid);
      }
      renderBoxFormChoices();
    });

    $('boxForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = $('boxFormId').value;
      const code = $('boxCodeInput').value.trim();
      const name = $('boxNameInput').value.trim();
      const note = $('boxNoteInput').value.trim();
      const roomId = ui.boxFormSelectedRoomId || (state.rooms[0] && state.rooms[0].id);

      if (!code) {
        showToast('请填写位置编号');
        return;
      }
      const now = Date.now();

      if (id) {
        const box = getBoxById(id);
        if (box) {
          box.code = code;
          box.name = name;
          box.containerType = ui.boxFormContainerType || 'box';
          box.roomId = roomId;
          box.tags = [...ui.boxFormSelectedTags];
          box.note = note;
          box.updatedAt = now;
          state.isSample = false;
          saveState();
          syncUpsertBox(box);
          renderAll();
          openBoxDetail(box.id);
          showToast(`已保存 #${box.code}`);
        }
      } else {
        const newBox = {
          id: uid('loc'),
          code,
          name,
          containerType: ui.boxFormContainerType || 'box',
          roomId,
          status: 'active',
          tags: [...ui.boxFormSelectedTags],
          note,
          createdAt: now,
          updatedAt: now
        };
        state.boxes.push(newBox);
        state.lastUsedBoxId = newBox.id;
        state.isSample = false;

        const initialText = $('boxInitialItemsInput').value.trim();
        let createdItems = [];
        if (initialText) {
          const parsed = parseBatchItems(initialText);
          createdItems = parsed.map((p, idx) => ({
            id: uid('item'),
            boxId: newBox.id,
            name: p.name,
            qty: p.qty,
            note: p.note,
            unpacked: false,
            createdAt: now + idx
          }));
          state.items.push(...createdItems);
        }

        saveState();
        syncUpsertBox(newBox, createdItems);
        renderAll();
        openBoxDetail(newBox.id);
        showToast(`已创建 #${newBox.code}`);
      }
    });

    $('deleteBoxBtn').addEventListener('click', () => {
      const id = $('boxFormId').value;
      const box = getBoxById(id);
      if (!box) return;
      const count = state.items.filter((i) => i.boxId === id).length;
      const msg = count > 0
        ? `确定删除 #${box.code} 吗？里面的 ${count} 项物品也会一并删除。`
        : `确定删除 #${box.code} 吗？`;
      if (!confirm(msg)) return;

      state.boxes = state.boxes.filter((b) => b.id !== id);
      state.items = state.items.filter((i) => i.boxId !== id);
      if (state.lastUsedBoxId === id) state.lastUsedBoxId = null;
      saveState();
      syncDeleteBox(id);
      closeAllSheets();
      renderAll();
      showToast(`已删除 #${box.code}`);
    });

    // Quick Add Item interactions
    $('quickBoxPills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-quick-pick-box]');
      if (!btn) return;
      ui.quickSelectedBoxId = btn.dataset.quickPickBox;
      renderQuickBoxPills();
    });
    $('quickQtyMinus').addEventListener('click', () => {
      ui.quickQty = Math.max(1, ui.quickQty - 1);
      $('quickQtyVal').textContent = String(ui.quickQty);
    });
    $('quickQtyPlus').addEventListener('click', () => {
      ui.quickQty = Math.min(999, ui.quickQty + 1);
      $('quickQtyVal').textContent = String(ui.quickQty);
    });
    $('quickAddItemForm').addEventListener('submit', (e) => {
      e.preventDefault();
      submitQuickAdd(false);
    });
    $('quickSaveContinueBtn').addEventListener('click', () => {
      submitQuickAdd(true);
    });

    // Item Edit interactions
    $('editItemQtyMinus').addEventListener('click', () => {
      ui.editItemQty = Math.max(1, ui.editItemQty - 1);
      $('editItemQtyVal').textContent = String(ui.editItemQty);
    });
    $('editItemQtyPlus').addEventListener('click', () => {
      ui.editItemQty = Math.min(999, ui.editItemQty + 1);
      $('editItemQtyVal').textContent = String(ui.editItemQty);
    });

    $('itemEditForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = $('editItemId').value;
      const item = state.items.find((i) => i.id === id);
      if (!item) return;

      const name = $('editItemNameInput').value.trim();
      if (!name) return;

      const oldBoxId = item.boxId;
      const newBoxId = $('editItemBoxSelect').value;

      item.name = name;
      item.qty = ui.editItemQty;
      item.note = $('editItemNoteInput').value.trim();
      item.boxId = newBoxId;

      const targetBox = getBoxById(newBoxId);
      if (targetBox) targetBox.updatedAt = Date.now();
      saveState();
      syncUpsertItem(item);
      renderAll();

      if (oldBoxId !== newBoxId) {
        showToast(`已移至 #${targetBox ? targetBox.code : ''}`);
      } else {
        showToast('已保存物品修改');
      }

      if (ui.activeBoxId) {
        openBoxDetail(ui.activeBoxId);
      } else {
        closeAllSheets();
      }
    });

    $('deleteItemBtn').addEventListener('click', () => {
      const id = $('editItemId').value;
      const item = state.items.find((i) => i.id === id);
      if (!item) return;
      if (!confirm(`确定删除「${item.name}」吗？`)) return;
      state.items = state.items.filter((i) => i.id !== id);
      saveState();
      syncDeleteItem(id);
      renderAll();
      if (ui.activeBoxId) {
        openBoxDetail(ui.activeBoxId);
      } else {
        closeAllSheets();
      }
      showToast(`已删除「${item.name}」`);
    });

    // Rooms Sheet interactions
    $('roomEmojiPicker').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-emoji]');
      if (!btn) return;
      ui.newRoomEmoji = btn.dataset.pickEmoji;
      renderRoomsSheet();
    });

    $('addRoomForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('newRoomNameInput').value.trim();
      if (!name) return;
      if (state.rooms.some((r) => r.name === name)) {
        showToast('已存在同名区域');
        return;
      }
      state.rooms.push({
        id: uid('room'),
        name,
        emoji: ui.newRoomEmoji
      });
      saveState();
      syncRooms(state.rooms);
      $('newRoomNameInput').value = '';
      renderRoomsSheet();
      renderAll();
      showToast(`已添加区域「${name}」`);
    });

    $('roomsManageList').addEventListener('click', (e) => {
      const delBtn = e.target.closest('[data-delete-room]');
      if (!delBtn) return;
      const rid = delBtn.dataset.deleteRoom;
      const room = getRoomById(rid);
      const usedCount = state.boxes.filter((b) => b.roomId === rid).length;
      if (usedCount > 0) {
        showToast(`「${room.name}」下还有 ${usedCount} 处收纳，请先调整归属`);
        return;
      }
      state.rooms = state.rooms.filter((r) => r.id !== rid);
      if (ui.selectedRoomId === rid) ui.selectedRoomId = 'all';
      saveState();
      syncRooms(state.rooms);
      renderRoomsSheet();
      renderAll();
      showToast(`已删除区域「${room.name}」`);
    });

    // Account & Sync Sheet interactions
    document.querySelectorAll('[data-auth-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.authMode = btn.dataset.authMode === 'register' ? 'register' : 'login';
        renderAuthModeUI();
      });
    });

    $('authForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = $('authUsernameInput').value.trim();
      const password = $('authPasswordInput').value;
      if (!username || !password) return;

      const submitBtn = $('authSubmitBtn');
      submitBtn.disabled = true;
      setCloudStatus('syncing');
      try {
        let data;
        if (ui.authMode === 'register') {
          data = await apiRequest('auth/register', {
            method: 'POST',
            body: JSON.stringify({
              username,
              password,
              claimSpaceCode: cloud.code || '',
              initialSpace: {
                name: `${username} 的收纳`,
                rooms: state.rooms,
                boxes: state.boxes,
                items: state.items,
                isSample: state.isSample
              }
            })
          });
        } else {
          data = await apiRequest('auth/login', {
            method: 'POST',
            body: JSON.stringify({
              username,
              password,
              attachSpaceCode: (!state.isSample && cloud.code && !cloud.hasOwner) ? cloud.code : ''
            })
          });
        }

        auth.token = data.token;
        auth.user = data.user;
        auth.spaces = Array.isArray(data.spaces) ? data.spaces : [];
        saveAuthMeta();
        if (data.activeBundle) {
          applyCloudBundle(data.activeBundle);
        }
        setCloudStatus('synced');
        $('authUsernameInput').value = '';
        $('authPasswordInput').value = '';
        $('renameSpaceInput').value = cloud.name || '';
        renderSyncSheet();
        showToast(ui.authMode === 'register'
          ? `欢迎 ${auth.user.username}，账号已注册并同步`
          : `欢迎回来，${auth.user.username}`);
      } catch (err) {
        setCloudStatus(cloud.code ? 'synced' : 'offline');
        showToast(err.message || '操作失败');
      } finally {
        submitBtn.disabled = false;
      }
    });

    $('logoutBtn').addEventListener('click', async () => {
      if (!confirm('确定退出当前账号吗？退出后数据仍安全保存在云端，随时可重新登录。')) return;
      try {
        await apiRequest('auth/logout', { method: 'POST', body: '{}' });
      } catch {}
      clearAuthMeta();
      renderCloudBadge();
      renderSyncSheet();
      showToast('已退出登录');
    });

    $('toggleChangePwdBtn').addEventListener('click', () => {
      $('changePwdForm').classList.toggle('hidden');
      if (!$('changePwdForm').classList.contains('hidden')) {
        $('currentPwdInput').focus();
      }
    });

    $('changePwdForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const currentPassword = $('currentPwdInput').value;
      const newPassword = $('newPwdInput').value;
      if (!currentPassword || !newPassword) return;
      try {
        await apiRequest('auth/password', {
          method: 'POST',
          body: JSON.stringify({ currentPassword, newPassword })
        });
        $('currentPwdInput').value = '';
        $('newPwdInput').value = '';
        $('changePwdForm').classList.add('hidden');
        showToast('密码已更新');
      } catch (err) {
        showToast(err.message || '修改密码失败');
      }
    });

    $('manualSyncBtn').addEventListener('click', () => pullFromCloud(false));

    $('copySyncCodeBtn').addEventListener('click', () => {
      if (!cloud.code) {
        showToast('尚未连接云端空间');
        return;
      }
      copyToClipboard(cloud.code, `已复制同步码 ${cloud.code}`);
    });

    $('rotateCodeBtn').addEventListener('click', async () => {
      if (!cloud.code) return;
      if (!confirm('重置后将生成新的 6 位同步码，旧的分享链接会立即失效，确定继续吗？')) return;
      try {
        const res = await apiRequest(`spaces/${encodeURIComponent(cloud.code)}/share`, {
          method: 'PATCH',
          body: JSON.stringify({ rotateCode: true })
        });
        cloud.code = res.code;
        if (Array.isArray(res.spaces)) auth.spaces = res.spaces;
        saveSpaceMeta();
        renderCloudBadge();
        renderSyncSheet();
        showToast(`已生成新同步码：${cloud.code}`);
      } catch (err) {
        showToast(err.message || '重置失败');
      }
    });

    $('shareEnabledCheckbox').addEventListener('change', async (e) => {
      if (!cloud.code) return;
      const shareEnabled = Boolean(e.target.checked);
      try {
        const res = await apiRequest(`spaces/${encodeURIComponent(cloud.code)}/share`, {
          method: 'PATCH',
          body: JSON.stringify({ shareEnabled })
        });
        cloud.shareEnabled = Boolean(res.shareEnabled);
        if (Array.isArray(res.spaces)) auth.spaces = res.spaces;
        renderSyncSheet();
        showToast(cloud.shareEnabled ? '已开启对外共享' : '已关闭对外共享，仅自己账号可访问');
      } catch (err) {
        e.target.checked = cloud.shareEnabled;
        showToast(err.message || '设置失败');
      }
    });

    function getShareUrl() {
      return `${location.origin}${location.pathname}?space=${encodeURIComponent(cloud.code)}`;
    }

    $('copyShareLinkBtn').addEventListener('click', () => {
      if (!cloud.code) {
        showToast('尚未连接云端空间');
        return;
      }
      if (!cloud.shareEnabled) {
        showToast('当前已关闭对外共享，请先打开上方开关再分享给他人');
        return;
      }
      copyToClipboard(getShareUrl(), '已复制分享链接，发给家人或朋友即可实时同步');
    });

    $('nativeShareBtn').addEventListener('click', async () => {
      if (!cloud.code || typeof navigator.share !== 'function') return;
      if (!cloud.shareEnabled) {
        showToast('当前已关闭对外共享，请先打开上方开关');
        return;
      }
      try {
        await navigator.share({
          title: `Stash · ${cloud.name}`,
          text: `邀请你同步查看收纳空间「${cloud.name}」（同步码：${cloud.code}）`,
          url: getShareUrl()
        });
      } catch {}
    });

    $('mySpacesList').addEventListener('click', async (e) => {
      const leaveBtn = e.target.closest('[data-leave-space]');
      if (leaveBtn) {
        e.stopPropagation();
        const code = leaveBtn.dataset.leaveSpace;
        if (!confirm(`确定退出共享空间 ${code} 吗？不会删除拥有者的数据。`)) return;
        try {
          const res = await apiRequest(`spaces/${encodeURIComponent(code)}/leave`, { method: 'POST', body: '{}' });
          auth.spaces = Array.isArray(res.spaces) ? res.spaces : [];
          if (cloud.code === code && auth.spaces.length > 0) {
            const next = await apiRequest(`spaces/${encodeURIComponent(auth.spaces[0].code)}`, { method: 'GET' });
            applyCloudBundle(next);
          }
          renderSyncSheet();
          showToast('已退出该共享空间');
        } catch (err) {
          showToast(err.message || '退出失败');
        }
        return;
      }

      const row = e.target.closest('[data-switch-space]');
      if (!row) return;
      const targetCode = row.dataset.switchSpace;
      if (!targetCode || targetCode === cloud.code) return;
      setCloudStatus('syncing');
      try {
        const data = await apiRequest(`spaces/${encodeURIComponent(targetCode)}`, { method: 'GET' });
        applyCloudBundle(data);
        setCloudStatus('synced');
        $('renameSpaceInput').value = cloud.name || '';
        closeAllSheets();
        showToast(`已切换到「${cloud.name}」`);
      } catch (err) {
        setCloudStatus(cloud.code ? 'synced' : 'offline');
        showToast(err.message || '切换失败');
      }
    });

    $('joinSpaceForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const targetCode = $('joinCodeInput').value.trim().toUpperCase();
      if (!targetCode) return;
      setCloudStatus('syncing');
      try {
        const data = auth.user
          ? await apiRequest(`spaces/${encodeURIComponent(targetCode)}/join`, { method: 'POST', body: '{}' })
          : await apiRequest(`spaces/${encodeURIComponent(targetCode)}`, { method: 'GET' });
        applyCloudBundle(data);
        setCloudStatus('synced');
        $('joinCodeInput').value = '';
        $('renameSpaceInput').value = cloud.name || '';
        closeAllSheets();
        showToast(auth.user
          ? `已加入并切换到「${cloud.name}」(${cloud.code})`
          : `已切换到空间「${cloud.name}」(${cloud.code})`);
      } catch (err) {
        setCloudStatus(cloud.code ? 'synced' : 'offline');
        showToast(err.message || '未找到该同步码');
      }
    });

    $('renameSpaceForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const newName = $('renameSpaceInput').value.trim();
      if (!newName || !cloud.code) return;
      try {
        const res = await apiRequest(`spaces/${encodeURIComponent(cloud.code)}`, {
          method: 'PATCH',
          body: JSON.stringify({ name: newName })
        });
        cloud.name = newName;
        if (Array.isArray(res.spaces)) auth.spaces = res.spaces;
        saveSpaceMeta();
        renderAll();
        renderSyncSheet();
        showToast(`空间已改名为「${newName}」`);
      } catch (err) {
        showToast(err.message || '修改失败');
      }
    });

    async function handleCreateNewSpace() {
      if (!confirm('将创建一个全新的空白物品空间（原空间保留在云端，随时可切回），继续吗？')) return;
      setCloudStatus('syncing');
      try {
        const created = await apiRequest('spaces', {
          method: 'POST',
          body: JSON.stringify({
            name: '新收纳空间',
            rooms: DEFAULT_ROOMS.map((r) => ({ ...r })),
            boxes: [],
            items: [],
            isSample: false
          })
        });
        applyCloudBundle(created);
        setCloudStatus('synced');
        $('renameSpaceInput').value = cloud.name || '';
        closeAllSheets();
        showToast(`已新建云端空间，同步码 ${cloud.code}`);
      } catch (err) {
        setCloudStatus('offline');
        showToast(err.message || '新建失败');
      }
    }

    $('createNewSpaceBtn').addEventListener('click', handleCreateNewSpace);
    $('createNewSpaceBtnInline').addEventListener('click', handleCreateNewSpace);

    // Backup Sheet interactions
    $('exportJsonFileBtn').addEventListener('click', () => {
      const content = JSON.stringify(getExportPayload(), null, 2);
      downloadFile(`stash_backup_${dateStamp()}.json`, content, 'application/json;charset=utf-8');
      showToast('已导出 JSON 备份文件');
    });

    $('copyJsonBtn').addEventListener('click', () => {
      const content = JSON.stringify(getExportPayload());
      copyToClipboard(content, '已复制备份文本，可粘贴到备忘录保存');
    });

    $('exportCsvBtn').addEventListener('click', () => {
      const csv = buildCsvContent();
      downloadFile(`stash_items_${dateStamp()}.csv`, csv, 'text/csv;charset=utf-8');
      showToast('已导出 CSV 表格');
    });

    $('copyTextListBtn').addEventListener('click', () => {
      copyToClipboard(buildPlainTextList(), '已复制纯文本清单，可直接粘贴分享');
    });

    $('importJsonFileBtn').addEventListener('click', () => {
      $('importFileInput').value = '';
      $('importFileInput').click();
    });

    $('importFileInput').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => importJsonString(String(reader.result || ''));
      reader.readAsText(file, 'utf-8');
    });

    $('togglePasteImportBtn').addEventListener('click', () => {
      $('pasteImportBox').classList.toggle('hidden');
      if (!$('pasteImportBox').classList.contains('hidden')) {
        $('pasteImportTextarea').focus();
      }
    });

    $('confirmPasteImportBtn').addEventListener('click', () => {
      const raw = $('pasteImportTextarea').value.trim();
      if (!raw) {
        showToast('请先粘贴 JSON 备份内容');
        return;
      }
      importJsonString(raw);
    });

    $('loadSampleBtn').addEventListener('click', () => {
      if (state.boxes.length > 0 && !confirm('加载示例数据会替换当前记录，确定继续吗？')) return;
      state = createSampleState();
      saveState();
      syncReplaceState();
      closeAllSheets();
      renderAll();
      showToast('已加载示例数据');
    });

    $('clearAllDataBtn').addEventListener('click', () => {
      if (!confirm('确定清空全部收纳位和物品记录吗？建议先导出备份。')) return;
      state = createEmptyState();
      saveState();
      syncReplaceState();
      closeAllSheets();
      renderAll();
      showToast('已清空全部数据');
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && cloud.code && Date.now() - cloud.lastPullAt > 5000) {
        pullFromCloud(true);
      }
    });
  }

  function registerServiceWorker() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  loadState();
  bindEvents();
  renderAll();
  registerServiceWorker();
  initCloudSync();
})();
