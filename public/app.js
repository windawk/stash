(() => {
  'use strict';

  const AUTH_TOKEN_KEY = 'stash_auth_token_v1';
  const AUTH_USER_KEY = 'stash_auth_user_v1';
  const LAST_SPACE_CODE_KEY = 'stash_last_space_code_v2';
  const FREE_ROOM_ID = 'room_free';
  const CARRY_CONTAINER_TYPE = 'carry';

  const DEFAULT_ROOMS = [
    { id: FREE_ROOM_ID, name: '自由区域', emoji: '🧭' },
    { id: 'room_living', name: '客厅', emoji: '🛋️' },
    { id: 'room_bedroom', name: '卧室', emoji: '🛏️' },
    { id: 'room_study', name: '书房', emoji: '💻' },
    { id: 'room_kitchen', name: '厨房', emoji: '🍳' },
    { id: 'room_bathroom', name: '卫生间', emoji: '🚿' },
    { id: 'room_balcony', name: '阳台', emoji: '🌿' }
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
    luggage: 'suitcase',
    other: 'box'
  };

  const ROOM_EMOJIS = ['🛋️', '🛏️', '💻', '🍳', '🚿', '🌿', '🚪', '🧸', '🚗', '🏢', '📦', '🎒', '🏕️', '🧺'];
  const TYPE_EMOJIS = ['📦', '🗳️', '🗄️', '🚪', '🪟', '🧺', '🎒', '🧳', '📍', '👜', '🧰', '🗂️', '🛍️', '🪣', '🗃️', '🧴'];
  const TRIP_EMOJIS = ['🧳', '🚄', '✈️', '🚗', '💼', '🏕️', '🏖️', '🏠', '🎒', '⛵'];

  const SHARE_ICON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>`;
  const MOVE_ICON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>`;
  const EDIT_ICON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>`;
  const DELETE_ICON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>`;

  const $ = (id) => document.getElementById(id);

  // ==================== Application State ====================

  const state = {
    rooms: DEFAULT_ROOMS.map((r) => ({ ...r })),
    containerTypes: DEFAULT_CONTAINER_TYPES.map((t) => ({ ...t })),
    boxes: [],
    items: []
  };

  const auth = {
    token: '',
    user: null,
    spaces: [],
    pendingShareCode: ''
  };

  const cloud = {
    code: '',
    name: '我的收纳',
    shareEnabled: true,
    isOwner: true,
    readOnly: false,
    role: 'owner',
    version: 0
  };

  const tripState = {
    loaded: false,
    templates: [],
    activeTrip: null,
    recentTrips: []
  };

  const ui = {
    authMode: 'login',
    appMode: 'storage',
    activeRoom: 'all',
    sortBy: 'code',
    searchQuery: '',
    activeSheet: null,
    sheetStack: [],
    activeBoxId: null,
    activeItemId: null,
    editingSpaceCode: null,
    formSelectedType: 'box',
    formSelectedRoom: FREE_ROOM_ID,
    formAutoCode: '01',
    itemFormQty: 1,
    itemFormReturnTo: null,
    moveItemReturnTo: null,
    moveQty: 1,
    moveMaxQty: 1,
    quickQty: 1,
    quickRoomId: null,
    quickBoxId: null,
    boxFormPhotoUrl: '',
    itemFormPhotoUrl: '',
    quickPhotoUrl: '',
    selectedRoomEmoji: '📦',
    selectedCustomTypeEmoji: '🧰',
    selectedManageTypeEmoji: '📦',
    tripBagFilter: 'all',
    tripTplEmoji: '🧳',
    tripTplBagIds: [],
    tripTplItems: [],
    tripTplDraftQty: 1,
    tripTplDraftTargetBoxId: '',
    tripTplShowAllBoxes: false,
    tripTplEditingIdx: -1,
    tripStartEmoji: '🧳',
    tripStartBagIds: [],
    tripEditBagIds: [],
    tripAddQty: 1
  };

  let writeChain = Promise.resolve();
  let toastTimer = null;
  let confirmResolver = null;
  let historyGuardArmed = false;

  // ==================== Utilities ====================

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

  function escapeRegExp(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function highlightText(text, query) {
    const safe = escapeHtml(text);
    const q = (query || '').trim();
    if (!q) return safe;
    const re = new RegExp(`(${escapeRegExp(escapeHtml(q))})`, 'gi');
    return safe.replace(re, '<mark class="hl">$1</mark>');
  }

  function showToast(msg) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2200);
  }

  function confirmDialog(message, { confirmText = '确定', danger = true } = {}) {
    if (confirmResolver) {
      confirmResolver(false);
      confirmResolver = null;
    }
    $('confirmMessage').textContent = message;
    const okBtn = $('confirmOkBtn');
    okBtn.textContent = confirmText;
    okBtn.classList.toggle('btn-danger-solid', danger);
    okBtn.classList.toggle('btn-primary', !danger);
    $('confirmBackdrop').classList.remove('hidden');
    $('confirmModal').classList.remove('hidden');
    armHistoryGuard();

    return new Promise((resolve) => {
      confirmResolver = resolve;
    });
  }

  function closeConfirmDialog(accepted) {
    $('confirmBackdrop').classList.add('hidden');
    $('confirmModal').classList.add('hidden');
    if (confirmResolver) {
      const resolve = confirmResolver;
      confirmResolver = null;
      resolve(Boolean(accepted));
    }
  }

  // ==================== Optional Photo Compression & Upload ====================

  function resolvePhotoSrc(photoUrl) {
    if (!photoUrl) return '';
    if (/^https?:\/\//i.test(photoUrl)) return photoUrl;
    return new URL(`./${String(photoUrl).replace(/^\/+/, '')}`, window.location.href).toString();
  }

  function openLightbox(photoUrl) {
    if (!photoUrl) return;
    $('photoLightboxImg').src = resolvePhotoSrc(photoUrl);
    $('photoLightbox').classList.remove('hidden');
    armHistoryGuard();
  }

  function closeLightbox() {
    $('photoLightbox').classList.add('hidden');
    $('photoLightboxImg').src = '';
  }

  function setPhotoPickerState(prefix, photoUrl) {
    const clean = String(photoUrl || '').trim();
    const pickBtn = $(`${prefix}PhotoPickBtn`);
    const previewRow = $(`${prefix}PhotoPreviewRow`);
    const previewImg = $(`${prefix}PhotoPreviewImg`);
    if (clean) {
      previewImg.src = resolvePhotoSrc(clean);
      previewRow.classList.remove('hidden');
      pickBtn.classList.add('hidden');
    } else {
      previewImg.src = '';
      previewRow.classList.add('hidden');
      pickBtn.classList.remove('hidden');
    }
  }

  function compressImageToBlob(file, maxEdge = 1200, quality = 0.82) {
    return new Promise((resolve) => {
      const img = new Image();
      const objUrl = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(objUrl);
        let { width, height } = img;
        if (width > maxEdge || height > maxEdge) {
          const ratio = Math.min(maxEdge / width, maxEdge / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob((blob) => resolve(blob || file), 'image/jpeg', quality);
      };
      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        resolve(file);
      };
      img.src = objUrl;
    });
  }

  async function uploadPhotoFile(file) {
    if (!file) return '';
    showToast('上传照片中…');
    const blob = await compressImageToBlob(file);
    const formData = new FormData();
    formData.append('file', blob, 'photo.jpg');

    const headers = {};
    if (auth.token) {
      headers.Authorization = `Bearer ${auth.token}`;
    }

    const res = await fetch(apiUrl('media/upload'), {
      method: 'POST',
      headers,
      body: formData
    });
    let data = null;
    try {
      data = await res.json();
    } catch {}
    if (!res.ok || !data || !data.url) {
      throw new Error((data && (data.error || data.message)) || '照片上传失败');
    }
    return data.url;
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
    }
    return fallbackCopy(text);
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch {}
    document.body.removeChild(ta);
    return Promise.resolve();
  }

  function resetAllPasswordVisibility() {
    document.querySelectorAll('[data-toggle-pwd]').forEach((btn) => {
      const input = $(btn.dataset.togglePwd);
      if (input) input.type = 'password';
      const openIcon = btn.querySelector('.eye-open');
      const closedIcon = btn.querySelector('.eye-closed');
      if (openIcon) openIcon.classList.remove('hidden');
      if (closedIcon) closedIcon.classList.add('hidden');
      btn.setAttribute('aria-label', '显示密码');
    });
  }

  // ==================== API Layer ====================

  function apiUrl(path) {
    const clean = String(path || '').replace(/^\/+/, '');
    return new URL(`./api/${clean}`, window.location.href).toString();
  }

  async function apiRequest(path, options = {}) {
    const headers = {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {})
    };
    if (auth.token) {
      headers.Authorization = `Bearer ${auth.token}`;
    }

    const res = await fetch(apiUrl(path), {
      ...options,
      headers,
      cache: 'no-store'
    });

    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }

    if (!res.ok) {
      const err = new Error((data && (data.error || data.message)) || `请求失败 (${res.status})`);
      err.status = res.status;
      err.code = data && data.code;
      throw err;
    }
    return data;
  }

  function runCloudWrite(task) {
    writeChain = writeChain.then(async () => {
      try {
        return await task();
      } catch (err) {
        if (err && err.status === 401) {
          handleSessionExpired();
        } else {
          showToast(err.message || '操作失败');
        }
        return null;
      }
    });
    return writeChain;
  }

  async function refreshUserSpaces() {
    try {
      const meData = await apiRequest('auth/me', { method: 'GET' });
      if (Array.isArray(meData.spaces)) {
        auth.spaces = meData.spaces;
      }
    } catch {}
  }

  // ==================== Data Normalization Helpers ====================

  function ensureFreeRoom(rooms) {
    const list = Array.isArray(rooms) && rooms.length > 0
      ? rooms
          .filter((r) => r && r.id && r.name)
          .map((r) => ({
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

  function isCarryBox(box) {
    return Boolean(box && (box.containerType === CARRY_CONTAINER_TYPE || String(box.id || '').startsWith('box_carry_')));
  }

  function getContainerTypeById(typeId) {
    if (typeId === CARRY_CONTAINER_TYPE) {
      return { id: CARRY_CONTAINER_TYPE, label: '随身', emoji: '👤' };
    }
    const mapped = LEGACY_TYPE_MAP[typeId] || typeId || 'box';
    return (
      state.containerTypes.find((t) => t.id === mapped) ||
      DEFAULT_CONTAINER_TYPES.find((t) => t.id === mapped) ||
      state.containerTypes[0] ||
      DEFAULT_CONTAINER_TYPES[0]
    );
  }

  function formatBoxCodeBadge(box) {
    return isCarryBox(box) ? '随身' : `#${box.code}`;
  }

  function formatBoxTypeWithNote(box) {
    const type = getContainerTypeById(box.containerType);
    const note = String(box.note || '').trim();
    if (isCarryBox(box)) {
      return note ? `随身携带（${note}）` : '随身携带';
    }
    return note ? `${type.label}（${note}）` : type.label;
  }

  function formatBoxSelectLabel(box) {
    if (isCarryBox(box)) {
      const note = String(box.note || '').trim();
      return note ? `👤 随身（${note}）` : '👤 随身';
    }
    return `#${box.code} ${formatBoxTypeWithNote(box)}`;
  }

  function formatBoxPillLabel(box) {
    if (isCarryBox(box)) {
      return '👤 随身';
    }
    const type = getContainerTypeById(box.containerType);
    return `${type.emoji} #${box.code} ${type.label}`;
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

  function nextAutoBoxCode() {
    let maxNum = 0;
    for (const b of state.boxes) {
      const m = String(b.code || '').match(/(\d+)/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    }
    return String(maxNum + 1).padStart(2, '0');
  }

  function compareBoxCodes(a, b) {
    const aCarry = isCarryBox(a);
    const bCarry = isCarryBox(b);
    if (aCarry !== bCarry) return aCarry ? -1 : 1;
    return String(a.code || '').localeCompare(String(b.code || ''), 'zh-CN', { numeric: true });
  }

  function applyCloudBundle(data) {
    if (!data || !data.space) return;
    cloud.code = data.space.code || '';
    cloud.name = data.space.name || '我的收纳';
    cloud.shareEnabled = data.space.shareEnabled !== false;
    cloud.isOwner = Boolean(auth.user) && data.space.isOwner !== false;
    cloud.readOnly = !cloud.isOwner;
    cloud.role = data.space.role || (cloud.isOwner ? 'owner' : 'viewer');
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
    tripState.loaded = false;
    tripState.templates = [];
    tripState.activeTrip = null;
    tripState.recentTrips = [];
    ui.tripBagFilter = 'all';
    renderAll();
    loadTripWorkspace();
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
    resetAllPasswordVisibility();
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
    showAuthGate('登录已过期');
  }

  function renderAuthMode() {
    const isLogin = ui.authMode === 'login';
    $('authTabLogin').classList.toggle('active', isLogin);
    $('authTabLogin').setAttribute('aria-selected', String(isLogin));
    $('authTabRegister').classList.toggle('active', !isLogin);
    $('authTabRegister').setAttribute('aria-selected', String(!isLogin));
    $('authSubmitBtn').textContent = isLogin ? '登录' : '注册';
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
      if (auth.pendingShareCode) {
        const shareCode = auth.pendingShareCode;
        try {
          const bundle = await apiRequest(`spaces/${encodeURIComponent(shareCode)}`, { method: 'GET' });
          auth.user = null;
          auth.spaces = [];
          showAppShell();
          applyCloudBundle(bundle);
          return;
        } catch {
          showAuthGate('分享链接无效或已失效');
          return;
        }
      }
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
      if (auth.pendingShareCode) {
        try {
          const bundle = await apiRequest(`spaces/${encodeURIComponent(auth.pendingShareCode)}`, { method: 'GET' });
          auth.spaces = [];
          showAppShell();
          applyCloudBundle(bundle);
          return;
        } catch {}
      }
      showAuthGate();
    }
  }

  async function loadInitialSpaceForAuthedUser() {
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
        showToast(`已加入 ${code}`);
        return;
      } catch (err) {
        showToast(err.message || '无法加入空间');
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
  }

  // ==================== Rendering ====================

  function renderAll() {
    renderHeader();
    renderAccountUi();
    renderModeView();
    renderRoomTabs();
    renderBrowseOrSearch();
    renderTripSection();
    if (ui.activeSheet === 'boxDetailSheet' && ui.activeBoxId) {
      renderBoxDetail(ui.activeBoxId);
    }
    if (ui.activeSheet === 'itemDetailSheet' && ui.activeItemId) {
      renderItemDetail(ui.activeItemId);
    }
    if (ui.activeSheet === 'spaceSheet') {
      renderSpaceSheet();
    }
    if (ui.activeSheet === 'roomsSheet') {
      renderRoomsManageList();
    }
    if (ui.activeSheet === 'containerTypesSheet') {
      renderContainerTypesManageList();
    }
    if (ui.activeSheet === 'tripTemplatesSheet') {
      renderTripTemplatesSheet();
    }
  }

  function renderHeader() {
    $('brandTitle').textContent = cloud.name || '我的收纳';
    $('headerStats').textContent = `${state.boxes.length} 处 · ${state.items.length} 件`;
    $('sortLabel').textContent = ui.sortBy === 'code' ? '按编号' : '按更新';
    renderReadOnlyControls();
  }

  function renderReadOnlyControls() {
    const isReadOnly = cloud.readOnly;
    const isAuthed = Boolean(auth.user);

    $('readOnlyBadge').classList.toggle('hidden', !isReadOnly);
    $('spaceSwitcherCaret').classList.toggle('hidden', !isAuthed);
    $('openSpaceSheetBtn').disabled = !isAuthed;

    $('visitorLoginBtn').classList.toggle('hidden', isAuthed);
    $('openRoomsBtn').classList.toggle('hidden', isReadOnly || !isAuthed);
    $('openSettingsBtn').classList.toggle('hidden', !isAuthed);
    $('openQuickAddBtn').classList.toggle('hidden', isReadOnly || ui.appMode === 'trip');
    $('openNewItemBtn').classList.toggle('hidden', isReadOnly);
    $('itemViewActions').classList.toggle('hidden', isReadOnly);
    $('openContainerTypesBtn').classList.toggle('hidden', isReadOnly);
    $('openBackupFromSettingsBtn').classList.toggle('hidden', isReadOnly);
  }

  function renderAccountUi() {
    const name = auth.user ? auth.user.username : 'U';
    $('authUserAvatar').textContent = name.slice(0, 1).toUpperCase();
    $('authUsernameDisplay').textContent = name;
  }

  function renderRoomTabs() {
    const counts = new Map();
    for (const b of state.boxes) {
      counts.set(b.roomId, (counts.get(b.roomId) || 0) + 1);
    }
    let html = `<button type="button" class="room-tab ${ui.activeRoom === 'all' ? 'active' : ''}" data-room="all" role="tab">全部 <span class="room-tab-count">${state.boxes.length}</span></button>`;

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
    if (ui.appMode === 'trip') {
      $('browseSection').classList.add('hidden');
      $('searchResultsSection').classList.add('hidden');
      return;
    }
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
      ? `${activeRoomObj.emoji} ${activeRoomObj.name} · ${sorted.length} 处`
      : `${sorted.length} 处收纳`;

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

        const isCarry = isCarryBox(box);
        return `
          <article class="box-card" data-open-box="${escapeHtml(box.id)}" tabindex="0" role="button">
            <div class="box-card-top">
              <div class="box-card-head">
                <span class="box-code-badge ${isCarry ? 'box-code-badge-carry' : ''}">${escapeHtml(formatBoxCodeBadge(box))}</span>
                ${box.photoUrl ? `<img class="card-thumb" src="${escapeHtml(resolvePhotoSrc(box.photoUrl))}" alt="" loading="lazy" />` : ''}
                <div class="box-card-title-wrap">
                  <div class="box-card-title">
                    <span>${escapeHtml(type.emoji)} ${escapeHtml(isCarry ? '随身携带' : type.label)}</span>${
                      note ? `<span class="box-card-note-paren">（${escapeHtml(note)}）</span>` : ''
                    }
                  </div>
                  <div class="box-card-meta">${escapeHtml(room.emoji)} ${escapeHtml(room.name)} · ${boxItems.length} 项</div>
                </div>
                ${
                  cloud.readOnly
                    ? ''
                    : `<div class="card-action-group">
                         <button type="button" class="row-icon-btn" data-edit-box="${escapeHtml(box.id)}" aria-label="编辑">${EDIT_ICON_SVG}</button>
                         ${isCarry ? '' : `<button type="button" class="row-icon-btn row-icon-btn-danger" data-delete-box="${escapeHtml(box.id)}" aria-label="删除">${DELETE_ICON_SVG}</button>`}
                       </div>`
                }
              </div>
            </div>
            ${
              boxItems.length > 0
                ? `<div class="box-card-items-preview">${escapeHtml(previewItems)}${escapeHtml(moreText)}</div>`
                : `<div class="box-card-items-preview box-card-empty-hint">空</div>`
            }
          </article>
        `;
      })
      .join('');

    if (!cloud.readOnly) {
      html += `
        <button type="button" class="add-box-dashed-card" id="inlineNewBoxBtn">
          <span aria-hidden="true">＋</span>
          <span>新建收纳位</span>
        </button>
      `;
    }

    $('boxList').innerHTML = html;
  }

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
          <div class="empty-title">未找到「${escapeHtml(rawQuery)}」</div>
        </div>
      `;
      return;
    }

    const listHtml = itemHits
      .map(({ item, box, room, type }) => {
        const note = String(box.note || '').trim();
        const itemNote = String(item.note || '').trim();
        return `
          <article class="search-hit-v3" data-view-item="${escapeHtml(item.id)}" tabindex="0" role="button">
            <div class="search-hit-region-row">
              <span class="search-hit-region-badge">${escapeHtml(room.emoji)} ${highlightText(room.name, rawQuery)}</span>
              ${
                cloud.readOnly
                  ? ''
                  : `<div class="card-action-group">
                       <button type="button" class="row-icon-btn row-icon-btn-move" data-move-item="${escapeHtml(item.id)}" aria-label="移动">${MOVE_ICON_SVG}</button>
                       <button type="button" class="row-icon-btn" data-edit-item="${escapeHtml(item.id)}" aria-label="编辑">${EDIT_ICON_SVG}</button>
                       <button type="button" class="row-icon-btn row-icon-btn-danger" data-delete-item="${escapeHtml(item.id)}" aria-label="删除">${DELETE_ICON_SVG}</button>
                     </div>`
              }
            </div>
            <div class="search-hit-location-row">
              <span class="search-hit-box-code">${isCarryBox(box) ? highlightText('随身', rawQuery) : `#${highlightText(box.code, rawQuery)}`}</span>
              <span>${escapeHtml(type.emoji)} ${highlightText(isCarryBox(box) ? '随身携带' : type.label, rawQuery)}</span>
              ${note ? `<span class="search-hit-box-note">（${highlightText(note, rawQuery)}）</span>` : ''}
            </div>
            <div class="search-hit-item-row">
              <div>
                <span class="search-hit-item-name">${highlightText(item.name, rawQuery)}</span>
                ${itemNote ? `<span class="search-hit-item-note">${highlightText(itemNote, rawQuery)}</span>` : ''}
              </div>
              <span>×${item.qty}</span>
            </div>
          </article>
        `;
      })
      .join('');

    $('searchResultsSection').innerHTML = `
      <div class="search-summary">${itemHits.length} 件物品</div>
      <div class="search-hit-list">${listHtml}</div>
    `;
  }

  // ==================== Sheets & Mobile Back Navigation ====================

  function isConfirmOpen() {
    return !$('confirmModal').classList.contains('hidden');
  }

  function isLightboxOpen() {
    return !$('photoLightbox').classList.contains('hidden');
  }

  function hasNavDepth() {
    return (
      isConfirmOpen() ||
      isLightboxOpen() ||
      Boolean(ui.activeSheet) ||
      ui.appMode === 'trip' ||
      Boolean(ui.searchQuery.trim()) ||
      ui.activeRoom !== 'all'
    );
  }

  function armHistoryGuard() {
    if (historyGuardArmed) return;
    try {
      history.pushState({ stashGuard: true }, '', window.location.href);
      historyGuardArmed = true;
    } catch {}
  }

  function openSheet(sheetId) {
    document.querySelectorAll('.sheet').forEach((s) => s.classList.add('hidden'));
    $('sheetBackdrop').classList.remove('hidden');
    const el = $(sheetId);
    if (el) el.classList.remove('hidden');
    ui.activeSheet = sheetId;

    const existingIdx = ui.sheetStack.indexOf(sheetId);
    if (existingIdx >= 0) {
      ui.sheetStack = ui.sheetStack.slice(0, existingIdx + 1);
    } else {
      ui.sheetStack.push(sheetId);
    }
    armHistoryGuard();
  }

  function closeSheet() {
    document.querySelectorAll('.sheet').forEach((s) => s.classList.add('hidden'));
    $('sheetBackdrop').classList.add('hidden');
    ui.activeSheet = null;
    ui.sheetStack = [];
    resetAllPasswordVisibility();
  }

  function stepBackSheet() {
    if (ui.sheetStack.length <= 1) {
      closeSheet();
      return;
    }
    ui.sheetStack.pop();
    const prevId = ui.sheetStack[ui.sheetStack.length - 1];
    if (prevId === 'boxDetailSheet' && ui.activeBoxId && state.boxes.some((b) => b.id === ui.activeBoxId)) {
      renderBoxDetail(ui.activeBoxId);
      openSheet('boxDetailSheet');
      return;
    }
    if (prevId === 'itemDetailSheet' && ui.activeItemId && state.items.some((i) => i.id === ui.activeItemId)) {
      renderItemDetail(ui.activeItemId);
      openSheet('itemDetailSheet');
      return;
    }
    if (prevId === 'spaceSheet') {
      renderSpaceSheet();
      openSheet('spaceSheet');
      return;
    }
    if (prevId === 'roomsSheet') {
      renderRoomsManageList();
      openSheet('roomsSheet');
      return;
    }
    if (prevId === 'containerTypesSheet') {
      renderContainerTypesManageList();
      openSheet('containerTypesSheet');
      return;
    }
    if (prevId === 'settingsSheet') {
      renderAccountUi();
      renderReadOnlyControls();
      openSheet('settingsSheet');
      return;
    }
    if (prevId && $(prevId)) {
      openSheet(prevId);
      return;
    }
    closeSheet();
  }

  function handleMobileBack() {
    historyGuardArmed = false;

    if (isConfirmOpen()) {
      closeConfirmDialog(false);
      if (hasNavDepth()) armHistoryGuard();
      return;
    }
    if (isLightboxOpen()) {
      closeLightbox();
      if (hasNavDepth()) armHistoryGuard();
      return;
    }
    if (ui.activeSheet) {
      stepBackSheet();
      if (hasNavDepth()) armHistoryGuard();
      return;
    }
    if (ui.appMode === 'trip') {
      setAppMode('storage');
      if (hasNavDepth()) armHistoryGuard();
      return;
    }
    if (ui.searchQuery.trim()) {
      ui.searchQuery = '';
      $('searchInput').value = '';
      renderBrowseOrSearch();
      if (hasNavDepth()) armHistoryGuard();
      return;
    }
    if (ui.activeRoom !== 'all') {
      ui.activeRoom = 'all';
      renderRoomTabs();
      renderBoxList();
      return;
    }
    showToast('再按一次退出');
  }

  // ==================== LEVEL 1: SPACE SHEETS ====================

  async function openSpaceSheet() {
    renderSpaceSheet();
    openSheet('spaceSheet');
    await refreshUserSpaces();
    if (ui.activeSheet === 'spaceSheet') {
      renderSpaceSheet();
    }
  }

  function renderSpaceSheet() {
    const listEl = $('mySpacesList');
    if (!auth.spaces.length) {
      listEl.innerHTML = `<div class="detail-empty">暂无空间</div>`;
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
                ${!isOwner ? `<span class="readonly-badge">只读</span>` : ''}
              </div>
              <div class="space-item-meta">${sp.boxCount || 0} 处 · ${sp.itemCount || 0} 件</div>
            </button>
            <div class="card-action-group">
              ${
                isOwner
                  ? `<button type="button" class="row-icon-btn row-icon-btn-share" data-share-space="${escapeHtml(sp.code)}" aria-label="分享链接">${SHARE_ICON_SVG}</button>
                     <button type="button" class="row-icon-btn" data-edit-space="${escapeHtml(sp.code)}" aria-label="编辑空间">${EDIT_ICON_SVG}</button>
                     <button type="button" class="row-icon-btn row-icon-btn-danger" data-delete-space="${escapeHtml(sp.code)}" aria-label="删除空间">${DELETE_ICON_SVG}</button>`
                  : `<button type="button" class="mini-pill-btn mini-pill-danger" data-leave-space="${escapeHtml(sp.code)}">移除</button>`
              }
            </div>
          </div>
        `;
      })
      .join('');
  }

  function openSpaceEditSheet(targetCode) {
    const sp = auth.spaces.find((s) => s.code === targetCode);
    if (!sp || sp.role !== 'owner') return;
    ui.editingSpaceCode = sp.code;

    $('editSpaceCode').value = sp.code;
    $('renameSpaceInput').value = sp.name || '';
    $('deleteSpaceWrap').classList.remove('hidden');
    openSheet('spaceEditSheet');
  }

  function buildShareUrl(code) {
    const url = new URL(window.location.href);
    url.searchParams.set('space', code || cloud.code);
    return url.toString();
  }

  async function deleteSpaceByCode(targetCode) {
    const sp = auth.spaces.find((s) => s.code === targetCode);
    const label = sp ? `「${sp.name}」` : targetCode;
    if (!(await confirmDialog(`确定删除空间${label}及其全部收纳数据吗？`, { confirmText: '删除' }))) return;

    const res = await runCloudWrite(() =>
      apiRequest(`spaces/${encodeURIComponent(targetCode)}`, { method: 'DELETE' })
    );
    if (!res) return;

    auth.spaces = Array.isArray(res.spaces) ? res.spaces : [];
    showToast('已删除空间');

    if (targetCode === cloud.code) {
      if (auth.spaces.length > 0) {
        const next = await runCloudWrite(() =>
          apiRequest(`spaces/${encodeURIComponent(auth.spaces[0].code)}`, { method: 'GET' })
        );
        if (next) applyCloudBundle(next);
      } else {
        await loadInitialSpaceForAuthedUser();
      }
      closeSheet();
    } else {
      openSpaceSheet();
    }
  }

  // ==================== LEVEL 2: ROOMS SHEETS ====================

  function openRoomsSheet() {
    renderRoomsManageList();
    openSheet('roomsSheet');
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
                <div class="room-manage-sub">${cnt} 处收纳</div>
              </div>
            </div>
            ${
              isFree
                ? `<span class="room-builtin-tag">内置</span>`
                : `<div class="card-action-group">
                     <button type="button" class="row-icon-btn" data-edit-room="${escapeHtml(r.id)}" aria-label="编辑区域">${EDIT_ICON_SVG}</button>
                     <button type="button" class="row-icon-btn row-icon-btn-danger" data-delete-room="${escapeHtml(r.id)}" aria-label="删除区域">${DELETE_ICON_SVG}</button>
                   </div>`
            }
          </div>
        `;
      })
      .join('');
  }

  function openRoomForm(roomId = null) {
    const editing = roomId ? state.rooms.find((r) => r.id === roomId) : null;
    $('roomFormId').value = editing ? editing.id : '';
    $('roomFormTitle').textContent = editing ? '编辑区域' : '新建区域';
    $('roomNameInput').value = editing ? editing.name : '';
    ui.selectedRoomEmoji = editing ? editing.emoji : '📦';
    renderRoomEmojiPicker();
    openSheet('roomFormSheet');
    $('roomNameInput').focus();
  }

  function renderRoomEmojiPicker() {
    $('roomEmojiPicker').innerHTML = ROOM_EMOJIS
      .map((em) => `<button type="button" class="emoji-chip ${ui.selectedRoomEmoji === em ? 'active' : ''}" data-pick-room-emoji="${em}">${em}</button>`)
      .join('');
  }

  // ==================== LEVEL 3: BOX VIEW & EDIT ====================

  function openBoxDetail(boxId) {
    const box = state.boxes.find((b) => b.id === boxId);
    if (!box) return;
    ui.activeBoxId = boxId;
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

    const isCarry = isCarryBox(box);
    $('detailBoxCode').textContent = formatBoxCodeBadge(box);
    $('detailBoxCode').classList.toggle('box-code-badge-carry', isCarry);
    $('detailBoxTitle').textContent = `${type.emoji} ${formatBoxTypeWithNote(box)}`;
    $('detailBoxSub').textContent = `${room.emoji} ${room.name}`;
    $('detailItemsCount').textContent = `物品 (${items.length})`;
    $('openNewItemBtn').classList.toggle('hidden', cloud.readOnly);

    const boxPhoto = String(box.photoUrl || '').trim();
    $('detailBoxPhotoWrap').classList.toggle('hidden', !boxPhoto);
    $('detailBoxPhotoImg').src = boxPhoto ? resolvePhotoSrc(boxPhoto) : '';

    if (items.length === 0) {
      $('detailItemsList').innerHTML = `<div class="detail-empty">暂无物品</div>`;
      return;
    }

    $('detailItemsList').innerHTML = items
      .map((item) => {
        const note = String(item.note || '').trim();
        const photo = String(item.photoUrl || '').trim();
        return `
          <div class="item-view-row">
            <button type="button" class="item-view-row-main" data-view-item="${escapeHtml(item.id)}">
              ${photo ? `<img class="item-thumb" src="${escapeHtml(resolvePhotoSrc(photo))}" alt="" loading="lazy" />` : ''}
              <div class="item-view-row-text">
                <span class="item-name">${escapeHtml(item.name)}</span>
                ${note ? `<span class="item-note">${escapeHtml(note)}</span>` : ''}
              </div>
              <div class="item-view-row-badges">
                <span class="item-qty-badge">×${item.qty}</span>
              </div>
            </button>
            ${
              cloud.readOnly
                ? ''
                : `<div class="card-action-group">
                     <button type="button" class="row-icon-btn row-icon-btn-move" data-move-item="${escapeHtml(item.id)}" aria-label="移动">${MOVE_ICON_SVG}</button>
                     <button type="button" class="row-icon-btn" data-edit-item="${escapeHtml(item.id)}" aria-label="编辑">${EDIT_ICON_SVG}</button>
                     <button type="button" class="row-icon-btn row-icon-btn-danger" data-delete-item="${escapeHtml(item.id)}" aria-label="删除">${DELETE_ICON_SVG}</button>
                   </div>`
            }
          </div>
        `;
      })
      .join('');
  }

  function openBoxForm(boxId = null) {
    if (cloud.readOnly) return;
    const editing = boxId ? state.boxes.find((b) => b.id === boxId) : null;
    const isCarry = Boolean(editing && isCarryBox(editing));
    $('boxFormId').value = editing ? editing.id : '';
    $('boxFormTitle').textContent = isCarry ? '编辑随身收纳位' : (editing ? '编辑收纳位' : '新建收纳位');
    ui.formAutoCode = editing ? editing.code : nextAutoBoxCode();
    $('boxFormCodeBadge').textContent = isCarry ? '随身' : `#${ui.formAutoCode}`;
    $('boxFormCodeBadge').classList.toggle('box-code-badge-carry', isCarry);
    $('boxContainerTypeField').classList.toggle('hidden', isCarry);
    $('boxRoomField').classList.toggle('hidden', isCarry);
    $('boxNoteInput').value = editing ? (editing.note || '') : '';
    $('boxInitialItemsInput').value = '';
    $('boxInitialItemsField').classList.toggle('hidden', Boolean(editing));
    $('customTypeBox').classList.add('hidden');
    $('customTypeLabelInput').value = '';

    ui.boxFormPhotoUrl = editing ? (editing.photoUrl || '') : '';
    setPhotoPickerState('box', ui.boxFormPhotoUrl);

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

  async function deleteBoxById(boxId) {
    const box = state.boxes.find((b) => b.id === boxId);
    if (!box) return;
    const itemCount = state.items.filter((i) => i.boxId === boxId).length;
    const msg = itemCount > 0
      ? `确定删除 ${formatBoxSelectLabel(box)} 及其中的 ${itemCount} 件物品吗？`
      : `确定删除 ${formatBoxSelectLabel(box)} 吗？`;
    if (!(await confirmDialog(msg, { confirmText: '删除' }))) return;

    state.boxes = state.boxes.filter((b) => b.id !== boxId);
    state.items = state.items.filter((i) => i.boxId !== boxId);
    if (ui.activeBoxId === boxId) {
      ui.activeBoxId = null;
      closeSheet();
    }
    renderAll();

    await runCloudWrite(() =>
      apiRequest(`spaces/${encodeURIComponent(cloud.code)}/boxes/${encodeURIComponent(boxId)}`, {
        method: 'DELETE'
      })
    );
    showToast('已删除');
  }

  // ==================== LEVEL 4: ITEM VIEW & EDIT ====================

  function openItemDetail(itemId) {
    const item = state.items.find((i) => i.id === itemId);
    if (!item) return;
    ui.activeItemId = itemId;
    renderItemDetail(itemId);
    openSheet('itemDetailSheet');
  }

  function renderItemDetail(itemId) {
    const item = state.items.find((i) => i.id === itemId);
    if (!item) {
      closeSheet();
      return;
    }
    const box = state.boxes.find((b) => b.id === item.boxId);
    const room = box ? getRoomById(box.roomId) : getRoomById(FREE_ROOM_ID);
    const type = box ? getContainerTypeById(box.containerType) : getContainerTypeById('box');
    const boxNote = box ? String(box.note || '').trim() : '';

    $('itemViewName').textContent = item.name;
    $('itemViewQty').textContent = `×${item.qty}`;

    const itemPhoto = String(item.photoUrl || '').trim();
    $('itemViewPhotoWrap').classList.toggle('hidden', !itemPhoto);
    $('itemViewPhotoImg').src = itemPhoto ? resolvePhotoSrc(itemPhoto) : '';

    $('itemViewRoomBadge').textContent = `${room.emoji} ${room.name}`;
    $('itemViewBoxLine').innerHTML = box
      ? `<span class="search-hit-box-code">${escapeHtml(formatBoxCodeBadge(box))}</span>
         <span>${escapeHtml(type.emoji)} ${escapeHtml(isCarryBox(box) ? '随身携带' : type.label)}</span>
         ${boxNote ? `<span class="search-hit-box-note">（${escapeHtml(boxNote)}）</span>` : ''}`
      : '未知位置';

    const note = String(item.note || '').trim();
    $('itemViewNoteText').textContent = note;
    $('itemViewNoteCard').classList.toggle('hidden', !note);
    $('itemViewActions').classList.toggle('hidden', cloud.readOnly);
  }

  function openItemCreate(boxId) {
    if (cloud.readOnly) return;
    ui.activeBoxId = boxId;
    ui.itemFormQty = 1;
    ui.itemFormReturnTo = 'boxDetailSheet';
    ui.itemFormPhotoUrl = '';

    $('itemFormMode').value = 'create';
    $('itemFormId').value = '';
    $('itemFormTitle').textContent = '添加物品';
    $('itemFormNameInput').value = '';
    $('itemFormNameInput').placeholder = '如：充电线、充电宝*2';
    $('itemFormNoteInput').value = '';
    $('itemFormQtyVal').textContent = '1';
    setPhotoPickerState('item', '');
    $('itemFormMovePanel').classList.add('hidden');
    $('saveItemBtn').disabled = false;

    openSheet('itemFormSheet');
    $('itemFormNameInput').focus();
  }

  function openItemEdit(itemId, returnTo = null) {
    if (cloud.readOnly) return;
    const item = state.items.find((i) => i.id === itemId);
    if (!item) return;
    const currentBox = state.boxes.find((b) => b.id === item.boxId);
    const currentRoomId = currentBox ? currentBox.roomId : FREE_ROOM_ID;

    ui.activeItemId = itemId;
    ui.itemFormQty = Math.max(1, Number(item.qty) || 1);
    ui.itemFormReturnTo = returnTo;
    ui.itemFormPhotoUrl = item.photoUrl || '';

    $('itemFormMode').value = 'edit';
    $('itemFormId').value = item.id;
    $('itemFormTitle').textContent = '编辑物品';
    $('itemFormNameInput').value = item.name;
    $('itemFormNameInput').placeholder = '输入物品名称';
    $('itemFormNoteInput').value = item.note || '';
    $('itemFormQtyVal').textContent = String(ui.itemFormQty);
    setPhotoPickerState('item', ui.itemFormPhotoUrl);
    $('itemFormMovePanel').classList.remove('hidden');

    const roomCounts = new Map();
    for (const b of state.boxes) {
      roomCounts.set(b.roomId, (roomCounts.get(b.roomId) || 0) + 1);
    }
    $('editItemRoomSelect').innerHTML = state.rooms
      .map((r) => {
        const cnt = roomCounts.get(r.id) || 0;
        return `<option value="${escapeHtml(r.id)}" ${r.id === currentRoomId ? 'selected' : ''}>${escapeHtml(r.emoji)} ${escapeHtml(r.name)}（${cnt}）</option>`;
      })
      .join('');

    populateEditItemBoxOptions(currentRoomId, item.boxId);
    openSheet('itemFormSheet');
  }

  function populateEditItemBoxOptions(roomId, preferredBoxId = null) {
    const roomBoxes = state.boxes
      .filter((b) => b.roomId === roomId)
      .sort(compareBoxCodes);
    const select = $('editItemBoxSelect');
    const emptyEl = $('editItemBoxEmpty');
    const saveBtn = $('saveItemBtn');

    if (roomBoxes.length === 0) {
      select.innerHTML = `<option value="">暂无收纳位</option>`;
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

  function loadLastMoveBoxId() {
    if (!cloud.code) return '';
    try {
      return localStorage.getItem(`stash_last_move_box_${cloud.code}`) || '';
    } catch {
      return '';
    }
  }

  function saveLastMoveBoxId(boxId) {
    if (!cloud.code || !boxId) return;
    try {
      localStorage.setItem(`stash_last_move_box_${cloud.code}`, boxId);
    } catch {}
  }

  function findMatchingItemInBox(boxId, name, note, excludeItemId = null) {
    const keyName = String(name || '').trim();
    const keyNote = String(note || '').trim();
    return (
      state.items.find(
        (i) =>
          i.id !== excludeItemId &&
          i.boxId === boxId &&
          String(i.name || '').trim() === keyName &&
          String(i.note || '').trim() === keyNote
      ) || null
    );
  }

  function upsertLocalItemWithMerge(incoming, excludeItemId = null) {
    const cleanName = String(incoming.name || '').trim();
    const cleanNote = String(incoming.note || '').trim();
    const cleanQty = Math.max(1, Math.min(9999, Number(incoming.qty) || 1));
    const duplicate = findMatchingItemInBox(incoming.boxId, cleanName, cleanNote, excludeItemId || incoming.id);

    if (duplicate) {
      duplicate.qty = Math.min(9999, (Number(duplicate.qty) || 1) + cleanQty);
      if (!duplicate.photoUrl && incoming.photoUrl) {
        duplicate.photoUrl = incoming.photoUrl;
      }
      if (excludeItemId) {
        state.items = state.items.filter((i) => i.id !== excludeItemId);
      }
      return { merged: true, item: duplicate };
    }

    const existing = excludeItemId ? state.items.find((i) => i.id === excludeItemId) : null;
    if (existing) {
      existing.boxId = incoming.boxId;
      existing.name = cleanName;
      existing.qty = cleanQty;
      existing.note = cleanNote;
      existing.photoUrl = incoming.photoUrl || '';
      existing.unpacked = false;
      return { merged: false, item: existing };
    }

    const created = {
      id: incoming.id,
      boxId: incoming.boxId,
      name: cleanName,
      qty: cleanQty,
      note: cleanNote,
      photoUrl: incoming.photoUrl || '',
      unpacked: false,
      createdAt: incoming.createdAt || Date.now()
    };
    state.items.unshift(created);
    return { merged: false, item: created };
  }

  function syncServerItemIntoState(serverItem) {
    if (!serverItem || !serverItem.id) return;
    const normalized = {
      id: serverItem.id,
      boxId: serverItem.boxId,
      name: serverItem.name,
      qty: Math.max(1, Number(serverItem.qty) || 1),
      note: serverItem.note || '',
      photoUrl: serverItem.photoUrl || '',
      unpacked: false,
      createdAt: Number(serverItem.createdAt) || Date.now()
    };
    const idx = state.items.findIndex((i) => i.id === normalized.id);
    if (idx >= 0) {
      state.items[idx] = normalized;
    } else {
      state.items.unshift(normalized);
    }
  }

  function renderMoveQtyControl() {
    const maxQty = Math.max(1, ui.moveMaxQty || 1);
    const qty = Math.max(1, Math.min(maxQty, Number(ui.moveQty) || maxQty));
    ui.moveQty = qty;
    const input = $('moveItemQtyInput');
    if (input) {
      input.max = String(maxQty);
      input.value = String(qty);
      input.disabled = maxQty <= 1;
    }
    $('moveItemQtyTotal').textContent = `共 ${maxQty}`;
    $('moveItemQtyMinus').disabled = qty <= 1;
    $('moveItemQtyPlus').disabled = qty >= maxQty;
    $('moveItemQtyAllBtn').disabled = qty >= maxQty;
  }

  function openItemMove(itemId, returnTo = null) {
    if (cloud.readOnly) return;
    const item = state.items.find((i) => i.id === itemId);
    if (!item) return;
    if (state.boxes.length <= 1) {
      showToast('暂无其他收纳位可移动');
      return;
    }

    const currentBox = state.boxes.find((b) => b.id === item.boxId);
    const currentRoom = currentBox ? getRoomById(currentBox.roomId) : getRoomById(FREE_ROOM_ID);

    ui.activeItemId = item.id;
    ui.moveItemReturnTo = returnTo;
    ui.moveMaxQty = Math.max(1, Number(item.qty) || 1);
    ui.moveQty = ui.moveMaxQty;
    $('moveItemId').value = item.id;
    $('moveItemName').textContent = `${item.name}${item.qty > 1 ? ` ×${item.qty}` : ''}`;
    $('moveItemFrom').textContent = currentBox
      ? `${currentRoom.emoji} ${currentRoom.name} · ${formatBoxSelectLabel(currentBox)}`
      : '';
    renderMoveQtyControl();

    const roomCounts = new Map();
    for (const b of state.boxes) {
      roomCounts.set(b.roomId, (roomCounts.get(b.roomId) || 0) + 1);
    }

    // 1. Prefer remembered last move target box (if it still exists and differs from current box)
    const rememberedBoxId = loadLastMoveBoxId();
    const rememberedBox = rememberedBoxId && rememberedBoxId !== item.boxId
      ? state.boxes.find((b) => b.id === rememberedBoxId)
      : null;

    let initialRoomId;
    let preferredBoxId = null;
    if (rememberedBox) {
      initialRoomId = rememberedBox.roomId;
      preferredBoxId = rememberedBox.id;
    } else {
      // 2. Fallback: prefer current room if it has another box, else first room containing another box
      const sameRoomHasOther = currentBox && state.boxes.some((b) => b.roomId === currentBox.roomId && b.id !== currentBox.id);
      initialRoomId = currentRoom.id;
      if (!sameRoomHasOther) {
        const otherBox = state.boxes.find((b) => b.id !== item.boxId);
        if (otherBox) initialRoomId = otherBox.roomId;
      }
    }

    $('moveItemRoomSelect').innerHTML = state.rooms
      .map((r) => {
        const cnt = roomCounts.get(r.id) || 0;
        return `<option value="${escapeHtml(r.id)}" ${r.id === initialRoomId ? 'selected' : ''}>${escapeHtml(r.emoji)} ${escapeHtml(r.name)}（${cnt}）</option>`;
      })
      .join('');

    populateMoveItemBoxOptions(initialRoomId, item.boxId, preferredBoxId);
    openSheet('itemMoveSheet');
  }

  function populateMoveItemBoxOptions(roomId, currentBoxId, preferredBoxId = null) {
    const roomBoxes = state.boxes
      .filter((b) => b.roomId === roomId)
      .sort(compareBoxCodes);
    const select = $('moveItemBoxSelect');
    const emptyEl = $('moveItemBoxEmpty');
    const confirmBtn = $('confirmMoveItemBtn');

    if (roomBoxes.length === 0) {
      select.innerHTML = `<option value="">暂无收纳位</option>`;
      select.disabled = true;
      emptyEl.classList.remove('hidden');
      confirmBtn.disabled = true;
      return;
    }

    select.disabled = false;
    emptyEl.classList.add('hidden');

    const defaultTarget =
      (preferredBoxId && roomBoxes.find((b) => b.id === preferredBoxId)) ||
      roomBoxes.find((b) => b.id !== currentBoxId) ||
      roomBoxes[0];
    select.innerHTML = roomBoxes
      .map((b) => {
        const isCurrent = b.id === currentBoxId;
        const label = `${formatBoxSelectLabel(b)}${isCurrent ? '（当前）' : ''}`;
        return `<option value="${escapeHtml(b.id)}" ${b.id === defaultTarget.id ? 'selected' : ''}>${escapeHtml(label)}</option>`;
      })
      .join('');

    confirmBtn.disabled = select.value === currentBoxId;
  }

  async function deleteItemById(itemId) {
    const item = state.items.find((i) => i.id === itemId);
    if (!item) return;
    if (!(await confirmDialog(`确定删除「${item.name}」吗？`, { confirmText: '删除' }))) return;

    const wasBoxId = item.boxId;
    state.items = state.items.filter((i) => i.id !== itemId);

    if (ui.activeSheet === 'itemDetailSheet' && ui.activeItemId === itemId) {
      ui.activeItemId = null;
      closeSheet();
    } else if (ui.activeSheet === 'boxDetailSheet' && ui.activeBoxId === wasBoxId) {
      renderBoxDetail(wasBoxId);
    }
    renderAll();

    await runCloudWrite(() =>
      apiRequest(`spaces/${encodeURIComponent(cloud.code)}/items/${encodeURIComponent(itemId)}`, {
        method: 'DELETE'
      })
    );
    showToast('已删除');
  }

  // ==================== Quick Add Item (Continuous Entry) ====================

  function openQuickAddSheet() {
    if (cloud.readOnly) return;
    if (state.boxes.length === 0) {
      showToast('请先新建收纳位');
      openBoxForm(null);
      return;
    }

    const roomCounts = new Map();
    for (const b of state.boxes) {
      roomCounts.set(b.roomId, (roomCounts.get(b.roomId) || 0) + 1);
    }

    const hasBoxes = (rid) => rid && (roomCounts.get(rid) || 0) > 0;
    let initialRoomId = null;
    if (ui.activeRoom !== 'all' && hasBoxes(ui.activeRoom)) {
      initialRoomId = ui.activeRoom;
    } else if (hasBoxes(ui.quickRoomId)) {
      initialRoomId = ui.quickRoomId;
    } else {
      const firstNonEmpty = state.rooms.find((r) => hasBoxes(r.id));
      initialRoomId = firstNonEmpty ? firstNonEmpty.id : state.rooms[0].id;
    }
    ui.quickRoomId = initialRoomId;

    $('quickRoomSelect').innerHTML = state.rooms
      .map((r) => {
        const cnt = roomCounts.get(r.id) || 0;
        return `<option value="${escapeHtml(r.id)}" ${r.id === initialRoomId ? 'selected' : ''}>${escapeHtml(r.emoji)} ${escapeHtml(r.name)}（${cnt}）</option>`;
      })
      .join('');

    populateQuickBoxOptions(initialRoomId, ui.quickBoxId);

    ui.quickQty = 1;
    ui.quickPhotoUrl = '';
    $('quickQtyVal').textContent = '1';
    $('quickItemNameInput').value = '';
    $('quickItemNoteInput').value = '';
    setPhotoPickerState('quick', '');

    openSheet('quickAddSheet');
    $('quickItemNameInput').focus();
  }

  // ==================== Container Types Manager (Settings) ====================

  function openContainerTypesSheet() {
    if (cloud.readOnly) return;
    renderContainerTypesManageList();
    openSheet('containerTypesSheet');
  }

  function renderContainerTypesManageList() {
    const counts = new Map();
    for (const b of state.boxes) {
      const tid = LEGACY_TYPE_MAP[b.containerType] || b.containerType || 'box';
      counts.set(tid, (counts.get(tid) || 0) + 1);
    }

    $('containerTypesManageList').innerHTML = state.containerTypes
      .map((t) => {
        const cnt = counts.get(t.id) || 0;
        return `
          <div class="room-manage-row">
            <div class="room-manage-info">
              <span class="room-manage-emoji">${escapeHtml(t.emoji)}</span>
              <div>
                <div class="room-manage-name">${escapeHtml(t.label)}</div>
                <div class="room-manage-sub">${cnt} 处收纳</div>
              </div>
            </div>
            <div class="card-action-group">
              <button type="button" class="row-icon-btn" data-edit-ctype="${escapeHtml(t.id)}" aria-label="编辑容器类型">${EDIT_ICON_SVG}</button>
              <button type="button" class="row-icon-btn row-icon-btn-danger" data-delete-ctype="${escapeHtml(t.id)}" aria-label="删除容器类型">${DELETE_ICON_SVG}</button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function openContainerTypeForm(typeId = null) {
    const editing = typeId ? state.containerTypes.find((t) => t.id === typeId) : null;
    $('containerTypeFormId').value = editing ? editing.id : '';
    $('containerTypeFormTitle').textContent = editing ? '编辑容器类型' : '新建容器类型';
    $('containerTypeNameInput').value = editing ? editing.label : '';
    ui.selectedManageTypeEmoji = editing ? editing.emoji : '📦';
    renderManageTypeEmojiPicker();
    openSheet('containerTypeFormSheet');
    $('containerTypeNameInput').focus();
  }

  function renderManageTypeEmojiPicker() {
    $('manageTypeEmojiPicker').innerHTML = TYPE_EMOJIS
      .map((em) => `<button type="button" class="emoji-chip ${ui.selectedManageTypeEmoji === em ? 'active' : ''}" data-pick-manage-type-emoji="${em}">${em}</button>`)
      .join('');
  }

  function populateQuickBoxOptions(roomId, preferredBoxId = null) {
    const roomBoxes = state.boxes
      .filter((b) => b.roomId === roomId)
      .sort(compareBoxCodes);
    const select = $('quickBoxSelect');
    const emptyEl = $('quickBoxEmpty');
    const submitBtn = $('quickAddSubmitBtn');

    if (roomBoxes.length === 0) {
      select.innerHTML = `<option value="">暂无收纳位</option>`;
      select.disabled = true;
      emptyEl.classList.remove('hidden');
      submitBtn.disabled = true;
      ui.quickBoxId = null;
      return;
    }

    select.disabled = false;
    emptyEl.classList.add('hidden');
    submitBtn.disabled = false;

    const chosenId = roomBoxes.some((b) => b.id === preferredBoxId) ? preferredBoxId : roomBoxes[0].id;
    ui.quickBoxId = chosenId;
    select.innerHTML = roomBoxes
      .map((b) => `<option value="${escapeHtml(b.id)}" ${b.id === chosenId ? 'selected' : ''}>${escapeHtml(formatBoxSelectLabel(b))}</option>`)
      .join('');
  }

  // ==================== Backup (JSON Only, Overwrite) ====================

  function exportJsonBackup() {
    const payload = {
      app: 'stash',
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
    const dateStr = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `stash-${cloud.code || 'backup'}-${dateStr}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('已导出 JSON');
  }

  async function importJsonOverwrite(rawText) {
    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      showToast('JSON 格式无效');
      return;
    }
    if (!parsed || !Array.isArray(parsed.boxes) || !Array.isArray(parsed.items)) {
      showToast('缺少 boxes 或 items');
      return;
    }
    if (!(await confirmDialog(`导入将覆盖「${cloud.name}」当前全部数据（${parsed.boxes.length} 处 · ${parsed.items.length} 件），确定继续？`, { confirmText: '覆盖导入' }))) {
      return;
    }

    const nextRooms = ensureFreeRoom(parsed.rooms);
    const nextTypes = normalizeContainerTypes(parsed.containerTypes);
    const validRoomIds = new Set(nextRooms.map((r) => r.id));

    const nextBoxes = parsed.boxes
      .filter((b) => b && b.id)
      .map((b, idx) => ({
        id: String(b.id),
        code: String(b.code || String(idx + 1).padStart(2, '0')).trim(),
        name: '',
        containerType: LEGACY_TYPE_MAP[b.containerType] || String(b.containerType || 'box'),
        roomId: validRoomIds.has(b.roomId) ? b.roomId : FREE_ROOM_ID,
        status: 'active',
        tags: [],
        note: String(b.note || '').trim(),
        photoUrl: String(b.photoUrl || '').trim(),
        createdAt: Number(b.createdAt) || Date.now(),
        updatedAt: Number(b.updatedAt) || Date.now()
      }));

    const validBoxIds = new Set(nextBoxes.map((b) => b.id));
    const nextItems = parsed.items
      .filter((i) => i && i.id && i.boxId && validBoxIds.has(String(i.boxId)) && String(i.name || '').trim())
      .map((i) => ({
        id: String(i.id),
        boxId: String(i.boxId),
        name: String(i.name).trim(),
        qty: Math.max(1, Math.min(9999, Number(i.qty) || 1)),
        note: String(i.note || '').trim(),
        photoUrl: String(i.photoUrl || '').trim(),
        unpacked: false,
        createdAt: Number(i.createdAt) || Date.now()
      }));

    const res = await runCloudWrite(() =>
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

    if (res) {
      applyCloudBundle(res);
      closeSheet();
      showToast('已导入覆盖');
    }
  }

  // ==================== Event Bindings ====================

  function bindEvents() {
    // Password Eye Toggles
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-toggle-pwd]');
      if (!btn) return;
      const input = $(btn.dataset.togglePwd);
      if (!input) return;
      const showing = input.type === 'text';
      input.type = showing ? 'password' : 'text';
      const openIcon = btn.querySelector('.eye-open');
      const closedIcon = btn.querySelector('.eye-closed');
      if (openIcon) openIcon.classList.toggle('hidden', !showing);
      if (closedIcon) closedIcon.classList.toggle('hidden', showing);
      btn.setAttribute('aria-label', showing ? '显示密码' : '隐藏密码');
    });

    // Auth Gate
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
        resetAllPasswordVisibility();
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
      } catch (err) {
        errEl.textContent = err.message || '登录失败';
        errEl.classList.remove('hidden');
      } finally {
        btn.disabled = false;
      }
    });

    // Custom Confirm Modal
    $('confirmBackdrop').addEventListener('click', () => closeConfirmDialog(false));
    $('confirmCancelBtn').addEventListener('click', () => closeConfirmDialog(false));
    $('confirmOkBtn').addEventListener('click', () => closeConfirmDialog(true));

    // Quick Add Item FAB & Sheet
    $('openQuickAddBtn').addEventListener('click', openQuickAddSheet);
    $('quickRoomSelect').addEventListener('change', (e) => {
      ui.quickRoomId = e.target.value;
      populateQuickBoxOptions(ui.quickRoomId, null);
    });
    $('quickBoxSelect').addEventListener('change', (e) => {
      ui.quickBoxId = e.target.value;
    });
    $('quickQtyMinus').addEventListener('click', () => {
      ui.quickQty = Math.max(1, ui.quickQty - 1);
      $('quickQtyVal').textContent = String(ui.quickQty);
    });
    $('quickQtyPlus').addEventListener('click', () => {
      ui.quickQty = Math.min(9999, ui.quickQty + 1);
      $('quickQtyVal').textContent = String(ui.quickQty);
    });
    $('quickAddForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const targetBoxId = $('quickBoxSelect').value;
      const rawName = $('quickItemNameInput').value.trim();
      if (!targetBoxId || !rawName) return;

      const parsed = parseBulkItems(rawName, ui.quickQty);
      if (!parsed.length) return;
      const note = $('quickItemNoteInput').value.trim();
      const now = Date.now();
      const newItems = parsed.map((p) => ({
        id: uid('item'),
        boxId: targetBoxId,
        name: p.name,
        qty: p.qty,
        note,
        photoUrl: ui.quickPhotoUrl || '',
        unpacked: false,
        createdAt: now
      }));

      let anyMerged = false;
      for (const itemPayload of newItems) {
        const resLocal = upsertLocalItemWithMerge(itemPayload);
        if (resLocal.merged) anyMerged = true;
      }
      const box = state.boxes.find((b) => b.id === targetBoxId);
      if (box) box.updatedAt = now;
      ui.quickRoomId = $('quickRoomSelect').value;
      ui.quickBoxId = targetBoxId;

      // Keep sheet open + keep Region & Box selected; clear item fields for continuous entry
      $('quickItemNameInput').value = '';
      $('quickItemNoteInput').value = '';
      ui.quickQty = 1;
      ui.quickPhotoUrl = '';
      $('quickQtyVal').textContent = '1';
      setPhotoPickerState('quick', '');
      renderAll();
      $('quickItemNameInput').focus();

      const res = await runCloudWrite(() =>
        apiRequest(`spaces/${encodeURIComponent(cloud.code)}/items/batch`, {
          method: 'POST',
          headers: { 'Idempotency-Key': uid('qbatch') },
          body: JSON.stringify({ items: newItems })
        })
      );
      if (res && Array.isArray(res.items)) {
        const returnedIds = new Set(res.items.map((it) => it.id));
        for (const sent of newItems) {
          if (!returnedIds.has(sent.id)) {
            state.items = state.items.filter((i) => i.id !== sent.id);
          }
        }
        res.items.forEach(syncServerItemIntoState);
        renderAll();
      }
      const boxLabel = box ? formatBoxSelectLabel(box) : '收纳位';
      showToast(anyMerged || (res && res.merged) ? `已添加并归并至 ${boxLabel}` : `已添加到 ${boxLabel}`);
    });

    // Header Actions
    $('visitorLoginBtn').addEventListener('click', () => {
      auth.pendingShareCode = '';
      clearShareCodeFromUrl();
      showAuthGate();
    });
    $('openSpaceSheetBtn').addEventListener('click', () => {
      if (auth.user) openSpaceSheet();
    });
    $('openRoomsBtn').addEventListener('click', () => {
      if (!cloud.readOnly) openRoomsSheet();
    });
    $('openSettingsBtn').addEventListener('click', () => {
      if (!auth.user) return;
      renderAccountUi();
      renderReadOnlyControls();
      openSheet('settingsSheet');
    });

    // Mobile Hardware / Gesture Back Handler
    window.addEventListener('popstate', handleMobileBack);

    // Search
    $('searchInput').addEventListener('input', (e) => {
      ui.searchQuery = e.target.value;
      if (ui.searchQuery.trim()) {
        armHistoryGuard();
      }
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
      if (ui.activeRoom !== 'all') {
        armHistoryGuard();
      }
      renderRoomTabs();
      renderBoxList();
    });

    // Sort Toggle
    $('sortToggleBtn').addEventListener('click', () => {
      ui.sortBy = ui.sortBy === 'code' ? 'updated' : 'code';
      renderHeader();
      renderBoxList();
    });

    // Home Box List (View / Edit / Delete / New)
    $('boxList').addEventListener('click', (e) => {
      const editBtn = e.target.closest('[data-edit-box]');
      if (editBtn) {
        e.stopPropagation();
        openBoxForm(editBtn.dataset.editBox);
        return;
      }
      const delBtn = e.target.closest('[data-delete-box]');
      if (delBtn) {
        e.stopPropagation();
        deleteBoxById(delBtn.dataset.deleteBox);
        return;
      }
      if (e.target.closest('#inlineNewBoxBtn')) {
        openBoxForm(null);
        return;
      }
      const card = e.target.closest('[data-open-box]');
      if (card) {
        openBoxDetail(card.dataset.openBox);
      }
    });

    // Search Results (View Item / Quick Move / Edit Item / Delete Item)
    $('searchResultsSection').addEventListener('click', (e) => {
      const moveBtn = e.target.closest('[data-move-item]');
      if (moveBtn) {
        e.stopPropagation();
        openItemMove(moveBtn.dataset.moveItem, null);
        return;
      }
      const editBtn = e.target.closest('[data-edit-item]');
      if (editBtn) {
        e.stopPropagation();
        openItemEdit(editBtn.dataset.editItem, null);
        return;
      }
      const delBtn = e.target.closest('[data-delete-item]');
      if (delBtn) {
        e.stopPropagation();
        deleteItemById(delBtn.dataset.deleteItem);
        return;
      }
      const viewCard = e.target.closest('[data-view-item]');
      if (viewCard) {
        openItemDetail(viewCard.dataset.viewItem);
      }
    });

    // Backdrop & Close
    $('sheetBackdrop').addEventListener('click', closeSheet);
    document.querySelectorAll('[data-close-sheet]').forEach((btn) => {
      btn.addEventListener('click', closeSheet);
    });

    // ==================== Level 1: Space Events ====================

    $('mySpacesList').addEventListener('click', async (e) => {
      const shareBtn = e.target.closest('[data-share-space]');
      if (shareBtn) {
        const targetCode = shareBtn.dataset.shareSpace;
        const url = buildShareUrl(targetCode);
        copyText(url).then(() => showToast('已复制只读分享链接'));
        return;
      }
      const editBtn = e.target.closest('[data-edit-space]');
      if (editBtn) {
        openSpaceEditSheet(editBtn.dataset.editSpace);
        return;
      }
      const delBtn = e.target.closest('[data-delete-space]');
      if (delBtn) {
        await deleteSpaceByCode(delBtn.dataset.deleteSpace);
        return;
      }
      const leaveBtn = e.target.closest('[data-leave-space]');
      if (leaveBtn) {
        const targetCode = leaveBtn.dataset.leaveSpace;
        const sp = auth.spaces.find((s) => s.code === targetCode);
        if (!(await confirmDialog(`确定移除「${sp ? sp.name : targetCode}」吗？`, { confirmText: '移除' }))) return;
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
            closeSheet();
          } else {
            renderSpaceSheet();
          }
          showToast('已移除');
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
        }
      }
    });

    $('openCreateSpaceBtn').addEventListener('click', () => {
      $('createSpaceNameInput').value = '';
      openSheet('spaceCreateSheet');
      $('createSpaceNameInput').focus();
    });

    $('spaceEditBackBtn').addEventListener('click', openSpaceSheet);
    $('spaceCreateBackBtn').addEventListener('click', openSpaceSheet);

    $('createSpaceForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = $('createSpaceNameInput').value.trim();
      if (!name) return;
      const res = await runCloudWrite(() =>
        apiRequest('spaces', {
          method: 'POST',
          headers: { 'Idempotency-Key': uid('newsp') },
          body: JSON.stringify({
            name,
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
        closeSheet();
        showToast(`已创建「${cloud.name}」`);
      }
    });

    $('renameSpaceForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = $('editSpaceCode').value;
      const name = $('renameSpaceInput').value.trim();
      if (!code || !name) return;
      const res = await runCloudWrite(() =>
        apiRequest(`spaces/${encodeURIComponent(code)}`, {
          method: 'PATCH',
          body: JSON.stringify({ name })
        })
      );
      if (res) {
        if (code === cloud.code) {
          cloud.name = res.name || name;
        }
        if (Array.isArray(res.spaces)) {
          auth.spaces = res.spaces;
        }
        renderAll();
        showToast('已保存');
      }
    });

    $('deleteSpaceBtn').addEventListener('click', () => {
      const code = $('editSpaceCode').value;
      if (code) deleteSpaceByCode(code);
    });

    // ==================== Level 2: Room Events ====================

    $('openNewRoomBtn').addEventListener('click', () => openRoomForm(null));
    $('roomFormBackBtn').addEventListener('click', openRoomsSheet);

    $('roomEmojiPicker').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-room-emoji]');
      if (!btn) return;
      ui.selectedRoomEmoji = btn.dataset.pickRoomEmoji;
      renderRoomEmojiPicker();
    });

    $('roomForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const editId = $('roomFormId').value;
      const name = $('roomNameInput').value.trim().slice(0, 12);
      if (!name) return;

      const duplicate = state.rooms.some((r) => r.name === name && r.id !== editId);
      if (duplicate) {
        showToast('区域名已存在');
        return;
      }

      if (editId) {
        const target = state.rooms.find((r) => r.id === editId);
        if (!target) return;
        target.name = name;
        target.emoji = ui.selectedRoomEmoji || '📦';
      } else {
        state.rooms.push({
          id: uid('room'),
          name,
          emoji: ui.selectedRoomEmoji || '📦'
        });
      }

      renderAll();
      openRoomsSheet();

      await runCloudWrite(() =>
        apiRequest(`spaces/${encodeURIComponent(cloud.code)}/rooms`, {
          method: 'PUT',
          body: JSON.stringify({ rooms: state.rooms })
        })
      );
      showToast('已保存');
    });

    $('roomsManageList').addEventListener('click', async (e) => {
      const editBtn = e.target.closest('[data-edit-room]');
      if (editBtn) {
        openRoomForm(editBtn.dataset.editRoom);
        return;
      }
      const delBtn = e.target.closest('[data-delete-room]');
      if (!delBtn) return;
      const roomId = delBtn.dataset.deleteRoom;
      if (roomId === FREE_ROOM_ID) return;

      const affected = state.boxes.filter((b) => b.roomId === roomId).length;
      const msg = affected > 0
        ? `该区域下有 ${affected} 处收纳位，删除后将归入「自由区域」，确定删除？`
        : '确定删除该区域吗？';
      if (!(await confirmDialog(msg, { confirmText: '删除' }))) return;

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
      showToast('已删除');
    });

    // ==================== Level 3: Box Events ====================

    $('openNewItemBtn').addEventListener('click', () => {
      if (ui.activeBoxId) openItemCreate(ui.activeBoxId);
    });

    $('detailItemsList').addEventListener('click', (e) => {
      const moveBtn = e.target.closest('[data-move-item]');
      if (moveBtn) {
        e.stopPropagation();
        openItemMove(moveBtn.dataset.moveItem, 'boxDetailSheet');
        return;
      }
      const editBtn = e.target.closest('[data-edit-item]');
      if (editBtn) {
        e.stopPropagation();
        openItemEdit(editBtn.dataset.editItem, 'boxDetailSheet');
        return;
      }
      const delBtn = e.target.closest('[data-delete-item]');
      if (delBtn) {
        e.stopPropagation();
        deleteItemById(delBtn.dataset.deleteItem);
        return;
      }
      const viewBtn = e.target.closest('[data-view-item]');
      if (viewBtn) {
        openItemDetail(viewBtn.dataset.viewItem);
      }
    });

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
      if (!label) return;
      if (state.containerTypes.some((t) => t.label === label)) {
        showToast('类型已存在');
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
      showToast(`已添加「${label}」`);
    });

    $('boxForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const editId = $('boxFormId').value;
      const now = Date.now();
      const note = $('boxNoteInput').value.trim();

      let targetBox;
      let initialItems = [];

      if (editId) {
        targetBox = state.boxes.find((b) => b.id === editId);
        if (!targetBox) return;
        targetBox.name = '';
        if (isCarryBox(targetBox)) {
          targetBox.containerType = CARRY_CONTAINER_TYPE;
          targetBox.roomId = FREE_ROOM_ID;
        } else {
          targetBox.containerType = ui.formSelectedType;
          targetBox.roomId = ui.formSelectedRoom;
        }
        targetBox.status = 'active';
        targetBox.tags = [];
        targetBox.note = note;
        targetBox.photoUrl = ui.boxFormPhotoUrl || '';
        targetBox.updatedAt = now;
      } else {
        targetBox = {
          id: uid('box'),
          code: ui.formAutoCode || nextAutoBoxCode(),
          name: '',
          containerType: ui.formSelectedType,
          roomId: ui.formSelectedRoom,
          status: 'active',
          tags: [],
          note,
          photoUrl: ui.boxFormPhotoUrl || '',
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
            photoUrl: '',
            unpacked: false,
            createdAt: now
          }));
          for (const initItem of initialItems) {
            upsertLocalItemWithMerge(initItem);
          }
        }
      }

      renderAll();
      closeSheet();

      const res = await runCloudWrite(() =>
        apiRequest(`spaces/${encodeURIComponent(cloud.code)}/boxes/${encodeURIComponent(targetBox.id)}`, {
          method: 'PUT',
          body: JSON.stringify({
            ...targetBox,
            initialItems
          })
        })
      );
      if (res && res.code && res.code !== targetBox.code) {
        targetBox.code = res.code;
        renderAll();
      }
      showToast('已保存');
    });

    // ==================== Level 4: Item Events ====================

    $('itemViewGotoBoxBtn').addEventListener('click', () => {
      const item = state.items.find((i) => i.id === ui.activeItemId);
      if (item && item.boxId) {
        openBoxDetail(item.boxId);
      }
    });

    $('itemViewMoveBtn').addEventListener('click', () => {
      if (ui.activeItemId) {
        openItemMove(ui.activeItemId, 'itemDetailSheet');
      }
    });

    $('itemViewEditBtn').addEventListener('click', () => {
      if (ui.activeItemId) {
        openItemEdit(ui.activeItemId, 'itemDetailSheet');
      }
    });

    $('moveItemRoomSelect').addEventListener('change', (e) => {
      const item = state.items.find((i) => i.id === $('moveItemId').value);
      populateMoveItemBoxOptions(e.target.value, item ? item.boxId : null);
    });

    $('moveItemBoxSelect').addEventListener('change', (e) => {
      const item = state.items.find((i) => i.id === $('moveItemId').value);
      $('confirmMoveItemBtn').disabled = !e.target.value || (item && e.target.value === item.boxId);
    });

    $('moveItemQtyMinus').addEventListener('click', () => {
      ui.moveQty = Math.max(1, ui.moveQty - 1);
      renderMoveQtyControl();
    });

    $('moveItemQtyPlus').addEventListener('click', () => {
      ui.moveQty = Math.min(ui.moveMaxQty, ui.moveQty + 1);
      renderMoveQtyControl();
    });

    $('moveItemQtyAllBtn').addEventListener('click', () => {
      ui.moveQty = ui.moveMaxQty;
      renderMoveQtyControl();
    });

    $('moveItemQtyInput').addEventListener('input', (e) => {
      const raw = parseInt(e.target.value, 10);
      if (!Number.isNaN(raw)) {
        ui.moveQty = Math.max(1, Math.min(ui.moveMaxQty, raw));
        $('moveItemQtyMinus').disabled = ui.moveQty <= 1;
        $('moveItemQtyPlus').disabled = ui.moveQty >= ui.moveMaxQty;
        $('moveItemQtyAllBtn').disabled = ui.moveQty >= ui.moveMaxQty;
      }
    });

    $('moveItemQtyInput').addEventListener('blur', () => {
      renderMoveQtyControl();
    });

    $('itemMoveForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const itemId = $('moveItemId').value;
      const targetBoxId = $('moveItemBoxSelect').value;
      const item = state.items.find((i) => i.id === itemId);
      if (!item || !targetBoxId || item.boxId === targetBoxId) return;

      const currentQty = Math.max(1, Number(item.qty) || 1);
      const inputVal = parseInt($('moveItemQtyInput').value, 10);
      const moveQty = Number.isNaN(inputVal)
        ? currentQty
        : Math.max(1, Math.min(currentQty, inputVal));
      const isFullMove = moveQty >= currentQty;
      const newItemId = uid('item');

      const oldBox = state.boxes.find((b) => b.id === item.boxId);
      const targetBox = state.boxes.find((b) => b.id === targetBoxId);
      const now = Date.now();
      const duplicate = findMatchingItemInBox(targetBoxId, item.name, item.note, item.id);

      let localTargetId = item.id;
      let localMerged = false;

      if (isFullMove) {
        if (duplicate) {
          duplicate.qty = Math.min(9999, (Number(duplicate.qty) || 1) + moveQty);
          if (!duplicate.photoUrl && item.photoUrl) {
            duplicate.photoUrl = item.photoUrl;
          }
          state.items = state.items.filter((i) => i.id !== item.id);
          localTargetId = duplicate.id;
          localMerged = true;
        } else {
          item.boxId = targetBoxId;
          localTargetId = item.id;
        }
      } else {
        item.qty = currentQty - moveQty;
        if (duplicate) {
          duplicate.qty = Math.min(9999, (Number(duplicate.qty) || 1) + moveQty);
          if (!duplicate.photoUrl && item.photoUrl) {
            duplicate.photoUrl = item.photoUrl;
          }
          localTargetId = duplicate.id;
          localMerged = true;
        } else {
          state.items.unshift({
            id: newItemId,
            boxId: targetBoxId,
            name: item.name,
            qty: moveQty,
            note: item.note || '',
            photoUrl: item.photoUrl || '',
            unpacked: false,
            createdAt: now
          });
          localTargetId = newItemId;
        }
      }

      saveLastMoveBoxId(targetBoxId);
      if (oldBox) oldBox.updatedAt = now;
      if (targetBox) targetBox.updatedAt = now;

      renderAll();
      if (ui.moveItemReturnTo === 'itemDetailSheet') {
        openItemDetail(isFullMove ? localTargetId : item.id);
      } else if (ui.moveItemReturnTo === 'boxDetailSheet' && ui.activeBoxId) {
        openBoxDetail(ui.activeBoxId);
      } else {
        closeSheet();
      }

      const res = await runCloudWrite(() =>
        apiRequest(`spaces/${encodeURIComponent(cloud.code)}/items/${encodeURIComponent(itemId)}/move`, {
          method: 'POST',
          body: JSON.stringify({
            targetBoxId,
            qty: moveQty,
            newItemId
          })
        })
      );

      if (res) {
        if (res.deletedItemId) {
          state.items = state.items.filter((i) => i.id !== res.deletedItemId);
        }
        if (res.targetItem && res.targetItem.id !== newItemId) {
          state.items = state.items.filter((i) => i.id !== newItemId);
        }
        if (res.sourceItem) {
          syncServerItemIntoState(res.sourceItem);
        }
        if (res.targetItem) {
          syncServerItemIntoState(res.targetItem);
        }
        renderAll();
        if (ui.activeSheet === 'itemDetailSheet') {
          const nextDetailId = res.split
            ? (res.sourceItem ? res.sourceItem.id : ui.activeItemId)
            : (res.targetItem ? res.targetItem.id : ui.activeItemId);
          if (nextDetailId && state.items.some((i) => i.id === nextDetailId)) {
            ui.activeItemId = nextDetailId;
            renderItemDetail(nextDetailId);
          }
        } else if (ui.activeSheet === 'boxDetailSheet' && ui.activeBoxId) {
          renderBoxDetail(ui.activeBoxId);
        }

        const boxLabel = targetBox ? formatBoxSelectLabel(targetBox) : '新收纳位';
        const finalTargetQty = res.targetItem ? res.targetItem.qty : moveQty;
        if (res.split) {
          showToast(
            res.merged
              ? `已移动 ${res.movedQty} 件并归并至 ${boxLabel}（×${finalTargetQty}）`
              : `已移动 ${res.movedQty} 件至 ${boxLabel}`
          );
        } else {
          showToast(
            res.merged
              ? `已归并至 ${boxLabel}（×${finalTargetQty}）`
              : `已移至 ${boxLabel}`
          );
        }
      } else {
        const boxLabel = targetBox ? formatBoxSelectLabel(targetBox) : '新收纳位';
        showToast(localMerged ? `已归并至 ${boxLabel}` : `已移至 ${boxLabel}`);
      }
    });

    $('itemViewDeleteBtn').addEventListener('click', () => {
      if (ui.activeItemId) {
        deleteItemById(ui.activeItemId);
      }
    });

    $('itemFormQtyMinus').addEventListener('click', () => {
      ui.itemFormQty = Math.max(1, ui.itemFormQty - 1);
      $('itemFormQtyVal').textContent = String(ui.itemFormQty);
    });

    $('itemFormQtyPlus').addEventListener('click', () => {
      ui.itemFormQty = Math.min(9999, ui.itemFormQty + 1);
      $('itemFormQtyVal').textContent = String(ui.itemFormQty);
    });

    $('editItemRoomSelect').addEventListener('change', (e) => {
      populateEditItemBoxOptions(e.target.value, null);
    });

    $('itemForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const mode = $('itemFormMode').value;
      const rawName = $('itemFormNameInput').value.trim();
      if (!rawName) return;
      const note = $('itemFormNoteInput').value.trim();

      if (mode === 'create') {
        if (!ui.activeBoxId) return;
        const parsed = parseBulkItems(rawName, ui.itemFormQty);
        if (!parsed.length) return;
        const now = Date.now();
        const newItems = parsed.map((p) => ({
          id: uid('item'),
          boxId: ui.activeBoxId,
          name: p.name,
          qty: p.qty,
          note,
          photoUrl: ui.itemFormPhotoUrl || '',
          unpacked: false,
          createdAt: now
        }));

        let anyMerged = false;
        for (const itemPayload of newItems) {
          const resLocal = upsertLocalItemWithMerge(itemPayload);
          if (resLocal.merged) anyMerged = true;
        }
        const box = state.boxes.find((b) => b.id === ui.activeBoxId);
        if (box) box.updatedAt = now;

        renderAll();
        openBoxDetail(ui.activeBoxId);

        const res = await runCloudWrite(() =>
          apiRequest(`spaces/${encodeURIComponent(cloud.code)}/items/batch`, {
            method: 'POST',
            headers: { 'Idempotency-Key': uid('batch') },
            body: JSON.stringify({ items: newItems })
          })
        );
        if (res && Array.isArray(res.items)) {
          const returnedIds = new Set(res.items.map((it) => it.id));
          for (const sent of newItems) {
            if (!returnedIds.has(sent.id)) {
              state.items = state.items.filter((i) => i.id !== sent.id);
            }
          }
          res.items.forEach(syncServerItemIntoState);
          renderAll();
          if (ui.activeSheet === 'boxDetailSheet' && ui.activeBoxId) {
            renderBoxDetail(ui.activeBoxId);
          }
        }
        showToast(anyMerged || (res && res.merged) ? `已添加并归并` : `已添加 ${newItems.length} 项`);
        return;
      }

      const itemId = $('itemFormId').value;
      const item = state.items.find((i) => i.id === itemId);
      if (!item) return;

      const targetBoxId = $('editItemBoxSelect').value;
      if (!targetBoxId) {
        showToast('请选择目标收纳位');
        return;
      }

      const payload = {
        ...item,
        name: rawName,
        qty: ui.itemFormQty,
        note,
        photoUrl: ui.itemFormPhotoUrl || '',
        unpacked: false,
        boxId: targetBoxId
      };
      const localRes = upsertLocalItemWithMerge(payload, item.id);

      const targetBox = state.boxes.find((b) => b.id === targetBoxId);
      if (targetBox) targetBox.updatedAt = Date.now();

      renderAll();
      if (ui.itemFormReturnTo === 'itemDetailSheet') {
        openItemDetail(localRes.item.id);
      } else if (ui.itemFormReturnTo === 'boxDetailSheet' && ui.activeBoxId) {
        openBoxDetail(ui.activeBoxId);
      } else {
        closeSheet();
      }

      const res = await runCloudWrite(() =>
        apiRequest(`spaces/${encodeURIComponent(cloud.code)}/items/${encodeURIComponent(itemId)}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        })
      );
      if (res) {
        if (res.deletedItemId) {
          state.items = state.items.filter((i) => i.id !== res.deletedItemId);
        }
        if (res.item) {
          syncServerItemIntoState(res.item);
        }
        renderAll();
        if (ui.activeSheet === 'itemDetailSheet' && res.item) {
          ui.activeItemId = res.item.id;
          renderItemDetail(res.item.id);
        } else if (ui.activeSheet === 'boxDetailSheet' && ui.activeBoxId) {
          renderBoxDetail(ui.activeBoxId);
        }
        const finalQty = res.item ? res.item.qty : localRes.item.qty;
        showToast(res.merged ? `已保存并归并（×${finalQty}）` : '已保存');
      } else {
        showToast(localRes.merged ? `已保存并归并（×${localRes.item.qty}）` : '已保存');
      }
    });

    // ==================== Photos & Lightbox ====================

    function bindPhotoPicker(prefix, getUrl, setUrl) {
      const fileInput = $(`${prefix}PhotoFileInput`);
      $(`${prefix}PhotoPickBtn`).addEventListener('click', () => fileInput.click());
      $(`${prefix}PhotoReplaceBtn`).addEventListener('click', () => fileInput.click());
      $(`${prefix}PhotoRemoveBtn`).addEventListener('click', () => {
        setUrl('');
        setPhotoPickerState(prefix, '');
      });
      $(`${prefix}PhotoPreviewImg`).addEventListener('click', () => {
        if (getUrl()) openLightbox(getUrl());
      });
      fileInput.addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        e.target.value = '';
        if (!file) return;
        try {
          const url = await uploadPhotoFile(file);
          setUrl(url);
          setPhotoPickerState(prefix, url);
          showToast('照片已添加');
        } catch (err) {
          showToast(err.message || '照片上传失败');
        }
      });
    }

    bindPhotoPicker('box', () => ui.boxFormPhotoUrl, (u) => { ui.boxFormPhotoUrl = u; });
    bindPhotoPicker('item', () => ui.itemFormPhotoUrl, (u) => { ui.itemFormPhotoUrl = u; });
    bindPhotoPicker('quick', () => ui.quickPhotoUrl, (u) => { ui.quickPhotoUrl = u; });

    $('detailBoxPhotoWrap').addEventListener('click', () => {
      const box = state.boxes.find((b) => b.id === ui.activeBoxId);
      if (box && box.photoUrl) openLightbox(box.photoUrl);
    });
    $('itemViewPhotoWrap').addEventListener('click', () => {
      const item = state.items.find((i) => i.id === ui.activeItemId);
      if (item && item.photoUrl) openLightbox(item.photoUrl);
    });
    $('photoLightbox').addEventListener('click', closeLightbox);

    // ==================== Settings, Container Types, Password & Backup ====================

    $('openContainerTypesBtn').addEventListener('click', openContainerTypesSheet);
    $('containerTypesBackBtn').addEventListener('click', () => openSheet('settingsSheet'));
    $('openNewContainerTypeBtn').addEventListener('click', () => openContainerTypeForm(null));
    $('containerTypeFormBackBtn').addEventListener('click', openContainerTypesSheet);

    $('manageTypeEmojiPicker').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-manage-type-emoji]');
      if (!btn) return;
      ui.selectedManageTypeEmoji = btn.dataset.pickManageTypeEmoji;
      renderManageTypeEmojiPicker();
    });

    $('containerTypeForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const editId = $('containerTypeFormId').value;
      const label = $('containerTypeNameInput').value.trim().slice(0, 12);
      if (!label) return;
      const duplicate = state.containerTypes.some((t) => t.label === label && t.id !== editId);
      if (duplicate) {
        showToast('容器类型已存在');
        return;
      }

      if (editId) {
        const target = state.containerTypes.find((t) => t.id === editId);
        if (!target) return;
        target.label = label;
        target.emoji = ui.selectedManageTypeEmoji || '📦';
      } else {
        state.containerTypes.push({
          id: uid('ctype'),
          label,
          emoji: ui.selectedManageTypeEmoji || '📦'
        });
      }

      renderAll();
      openContainerTypesSheet();

      await runCloudWrite(() =>
        apiRequest(`spaces/${encodeURIComponent(cloud.code)}/container-types`, {
          method: 'PUT',
          body: JSON.stringify({ containerTypes: state.containerTypes })
        })
      );
      showToast('已保存');
    });

    $('containerTypesManageList').addEventListener('click', async (e) => {
      const editBtn = e.target.closest('[data-edit-ctype]');
      if (editBtn) {
        openContainerTypeForm(editBtn.dataset.editCtype);
        return;
      }
      const delBtn = e.target.closest('[data-delete-ctype]');
      if (!delBtn) return;
      const typeId = delBtn.dataset.deleteCtype;
      if (state.containerTypes.length <= 1) {
        showToast('至少保留 1 种容器类型');
        return;
      }

      const fallbackType = state.containerTypes.find((t) => t.id !== typeId);
      const affected = state.boxes.filter((b) => (LEGACY_TYPE_MAP[b.containerType] || b.containerType) === typeId).length;
      const msg = affected > 0
        ? `有 ${affected} 处收纳位正在使用该类型，删除后将归入「${fallbackType.label}」，确定删除？`
        : '确定删除该容器类型吗？';
      if (!(await confirmDialog(msg, { confirmText: '删除' }))) return;

      state.containerTypes = state.containerTypes.filter((t) => t.id !== typeId);
      for (const b of state.boxes) {
        if ((LEGACY_TYPE_MAP[b.containerType] || b.containerType) === typeId) {
          b.containerType = fallbackType.id;
        }
      }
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
          apiRequest(`spaces/${encodeURIComponent(cloud.code)}/container-types`, {
            method: 'PUT',
            body: JSON.stringify({ containerTypes: state.containerTypes })
          })
        );
      }
      showToast('已删除');
    });

    $('openPasswordBtn').addEventListener('click', () => {
      $('currentPwdInput').value = '';
      $('newPwdInput').value = '';
      resetAllPasswordVisibility();
      openSheet('passwordSheet');
    });

    $('openBackupFromSettingsBtn').addEventListener('click', () => {
      openSheet('backupSheet');
    });

    $('passwordBackBtn').addEventListener('click', () => {
      resetAllPasswordVisibility();
      openSheet('settingsSheet');
    });

    $('backupBackBtn').addEventListener('click', () => {
      openSheet('settingsSheet');
    });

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
        resetAllPasswordVisibility();
        openSheet('settingsSheet');
        showToast('密码已更新');
      }
    });

    $('exportJsonBtn').addEventListener('click', exportJsonBackup);
    $('importFileBtn').addEventListener('click', () => $('importFileInput').click());
    $('importFileInput').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => importJsonOverwrite(String(reader.result || ''));
      reader.readAsText(file, 'utf-8');
    });

    $('logoutBtn').addEventListener('click', async () => {
      if (!(await confirmDialog('确定退出登录吗？', { confirmText: '退出' }))) return;
      try {
        await apiRequest('auth/logout', { method: 'POST', body: '{}' });
      } catch {}
      saveAuthStorage('', null);
      auth.spaces = [];
      state.boxes = [];
      state.items = [];
      tripState.loaded = false;
      tripState.templates = [];
      tripState.activeTrip = null;
      tripState.recentTrips = [];
      ui.appMode = 'storage';
      showAuthGate();
      showToast('已退出');
    });

    bindTripEvents();
  }

  // ==================== TRIP MODE ====================

  function setAppMode(mode) {
    const next = mode === 'trip' ? 'trip' : 'storage';
    ui.appMode = next;
    if (next === 'trip') {
      armHistoryGuard();
      if (!tripState.loaded && cloud.code) {
        loadTripWorkspace();
      }
    }
    renderModeView();
    renderReadOnlyControls();
    if (next === 'trip') {
      renderTripSection();
    } else {
      renderBrowseOrSearch();
    }
    window.scrollTo(0, 0);
  }

  async function loadTripWorkspace() {
    if (!cloud.code) return;
    const reqCode = cloud.code;
    try {
      const res = await apiRequest(`spaces/${encodeURIComponent(reqCode)}/trips`, { method: 'GET' });
      if (cloud.code !== reqCode) return;
      tripState.loaded = true;
      tripState.templates = Array.isArray(res.templates) ? res.templates : [];
      tripState.activeTrip = res.activeTrip || null;
      tripState.recentTrips = Array.isArray(res.recentTrips) ? res.recentTrips : [];
      renderModeView();
      renderTripSection();
      if (ui.activeSheet === 'tripTemplatesSheet') {
        renderTripTemplatesSheet();
      }
    } catch {
      tripState.loaded = true;
    }
  }

  function applyTripDetailResponse(res) {
    if (!res) return;
    if (Array.isArray(res.spaceItems)) {
      state.items = res.spaceItems.map((i) => ({
        id: String(i.id),
        boxId: String(i.boxId),
        name: String(i.name || ''),
        qty: Math.max(1, Number(i.qty) || 1),
        note: String(i.note || ''),
        photoUrl: String(i.photoUrl || ''),
        unpacked: false,
        createdAt: Number(i.createdAt) || Date.now()
      }));
    }
    if (res.trip) {
      if (res.trip.phase === 'completed') {
        tripState.activeTrip = null;
        tripState.recentTrips = [res.trip, ...tripState.recentTrips.filter((t) => t.id !== res.trip.id)].slice(0, 10);
      } else {
        tripState.activeTrip = res.trip;
      }
    }
    renderAll();
  }

  function getSortedBoxesForTripPicker() {
    const priority = { carry: 0, backpack: 1, suitcase: 2 };
    return [...state.boxes].sort((a, b) => {
      const ta = isCarryBox(a) ? CARRY_CONTAINER_TYPE : (LEGACY_TYPE_MAP[a.containerType] || a.containerType || 'box');
      const tb = isCarryBox(b) ? CARRY_CONTAINER_TYPE : (LEGACY_TYPE_MAP[b.containerType] || b.containerType || 'box');
      const pa = ta in priority ? priority[ta] : 3;
      const pb = tb in priority ? priority[tb] : 3;
      if (pa !== pb) return pa - pb;
      return compareBoxCodes(a, b);
    });
  }

  function computeTripItemPackingState(trip, ti) {
    const bagSet = new Set(trip.bagBoxIds || []);
    const keyName = String(ti.name || '').trim();
    const keyNote = String(ti.note || '').trim();
    const hasSpecificTarget = ti.targetBoxId && bagSet.has(ti.targetBoxId);

    let inTargetQty = 0;
    const packedBagIds = new Set();
    const homeMatches = [];

    for (const inv of state.items) {
      if (String(inv.name || '').trim() !== keyName || String(inv.note || '').trim() !== keyNote) {
        continue;
      }
      if (bagSet.has(inv.boxId)) {
        if (!hasSpecificTarget || inv.boxId === ti.targetBoxId) {
          inTargetQty += Math.max(1, Number(inv.qty) || 1);
          packedBagIds.add(inv.boxId);
        }
      } else {
        homeMatches.push(inv);
      }
    }

    const planQty = Math.max(1, Number(ti.qty) || 1);
    return {
      inTargetQty,
      planQty,
      isPacked: inTargetQty >= planQty,
      packedBagIds: Array.from(packedBagIds),
      homeMatches
    };
  }

  function computeActiveTripProgress(trip) {
    if (!trip) return { done: 0, total: 0, allDone: false };
    const activeItems = (trip.items || []).filter((ti) => !ti.skipped);
    if (trip.phase === 'returning') {
      const effective = activeItems.filter((ti) => ti.returnStatus !== 'consumed');
      const done = effective.filter((ti) => ti.returnStatus === 'packed').length;
      return { done, total: effective.length, allDone: effective.length > 0 && done >= effective.length };
    }
    const done = activeItems.filter((ti) => computeTripItemPackingState(trip, ti).isPacked).length;
    return { done, total: activeItems.length, allDone: activeItems.length > 0 && done >= activeItems.length };
  }

  function renderModeView() {
    const isTrip = ui.appMode === 'trip';
    $('modeTabStorage').classList.toggle('active', !isTrip);
    $('modeTabStorage').setAttribute('aria-selected', String(!isTrip));
    $('modeTabTrip').classList.toggle('active', isTrip);
    $('modeTabTrip').setAttribute('aria-selected', String(isTrip));

    $('searchWrap').classList.toggle('hidden', isTrip);
    $('tripSection').classList.toggle('hidden', !isTrip);
    if (isTrip) {
      $('browseSection').classList.add('hidden');
      $('searchResultsSection').classList.add('hidden');
    } else {
      const q = ui.searchQuery.trim();
      $('browseSection').classList.toggle('hidden', Boolean(q));
      $('searchResultsSection').classList.toggle('hidden', !q);
    }

    const badge = $('modeTripBadge');
    const banner = $('activeTripBanner');
    const activeTrip = tripState.activeTrip;
    if (activeTrip) {
      const prog = computeActiveTripProgress(activeTrip);
      badge.textContent = prog.total > 0 ? `${prog.done}/${prog.total}` : '进行中';
      badge.classList.remove('hidden');
      badge.classList.toggle('is-done', prog.allDone);

      const phaseLabel = activeTrip.phase === 'returning' ? '返程清点' : '出发收拾';
      const goLabel = activeTrip.phase === 'returning' ? '去清点 ›' : '去整理 ›';
      banner.innerHTML = `
        <span class="active-trip-banner-left">
          <span>${escapeHtml(activeTrip.emoji || '🧳')}</span>
          <span>${escapeHtml(activeTrip.name)}</span>
          <span class="active-trip-banner-phase">${phaseLabel} ${prog.done}/${prog.total}</span>
        </span>
        <span class="active-trip-banner-go">${goLabel}</span>
      `;
      banner.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
      badge.classList.remove('is-done');
      banner.classList.add('hidden');
    }
  }

  function formatBoxShortLabel(boxId) {
    const box = state.boxes.find((b) => b.id === boxId);
    if (!box) return '未知收纳位';
    return formatBoxSelectLabel(box);
  }

  function formatBoxWithRoom(boxId) {
    const box = state.boxes.find((b) => b.id === boxId);
    if (!box) return '未知位置';
    const room = getRoomById(box.roomId);
    return `${room.emoji} ${room.name} · ${formatBoxSelectLabel(box)}`;
  }

  function renderTripSection() {
    const container = $('tripSection');
    if (!container || ui.appMode !== 'trip') return;

    const trip = tripState.activeTrip;
    if (trip) {
      renderActiveTripView(container, trip);
    } else {
      renderTripHomeView(container);
    }
  }

  function renderActiveTripView(container, trip) {
    const isReturning = trip.phase === 'returning';
    const prog = computeActiveTripProgress(trip);
    const pct = prog.total > 0 ? Math.round((prog.done / prog.total) * 100) : 0;
    const bags = (trip.bagBoxIds || [])
      .map((id) => state.boxes.find((b) => b.id === id))
      .filter(Boolean);

    if (ui.tripBagFilter !== 'all' && !bags.some((b) => b.id === ui.tripBagFilter)) {
      ui.tripBagFilter = 'all';
    }

    const bagChipsHtml = bags
      .map((b) => `<button type="button" class="trip-bag-chip" data-trip-open-bag="${escapeHtml(b.id)}">${escapeHtml(formatBoxSelectLabel(b))}</button>`)
      .join('');

    let filterHtml = '';
    if (bags.length >= 2) {
      filterHtml = `
        <div class="trip-filter-tabs">
          <button type="button" class="room-tab ${ui.tripBagFilter === 'all' ? 'active' : ''}" data-trip-bag-filter="all">全部</button>
          ${bags
            .map((b) => `<button type="button" class="room-tab ${ui.tripBagFilter === b.id ? 'active' : ''}" data-trip-bag-filter="${escapeHtml(b.id)}">${escapeHtml(formatBoxPillLabel(b))}</button>`)
            .join('')}
        </div>
      `;
    }

    const allItems = (trip.items || []).filter((ti) => {
      if (ui.tripBagFilter === 'all') return true;
      return !ti.targetBoxId || ti.targetBoxId === ui.tripBagFilter;
    });

    let checklistHtml = '';
    if (!isReturning) {
      // Outbound packing phase
      const activeItems = allItems.filter((ti) => !ti.skipped);
      const skippedItems = allItems.filter((ti) => ti.skipped);
      const unpacked = [];
      const packed = [];
      for (const ti of activeItems) {
        const st = computeTripItemPackingState(trip, ti);
        if (st.isPacked) packed.push({ ti, st });
        else unpacked.push({ ti, st });
      }

      if (unpacked.length > 0) {
        checklistHtml += `
          <div class="trip-group-title"><span>待收拾</span><span>${unpacked.length}</span></div>
          <div class="trip-items-list">${unpacked.map(({ ti, st }) => renderPackingItemCard(trip, ti, st, false)).join('')}</div>
        `;
      }
      if (packed.length > 0) {
        checklistHtml += `
          <div class="trip-group-title"><span>已装入</span><span>${packed.length}</span></div>
          <div class="trip-items-list">${packed.map(({ ti, st }) => renderPackingItemCard(trip, ti, st, true)).join('')}</div>
        `;
      }
      if (activeItems.length === 0) {
        checklistHtml += `<div class="detail-empty">清单为空</div>`;
      }
      if (skippedItems.length > 0) {
        checklistHtml += `
          <div class="trip-group-title"><span>本次不带</span><span>${skippedItems.length}</span></div>
          <div class="trip-items-list">${skippedItems.map((ti) => renderSkippedItemCard(ti)).join('')}</div>
        `;
      }
    } else {
      // Returning check phase
      const carryItems = allItems.filter((ti) => !ti.skipped);
      const pending = carryItems.filter((ti) => ti.returnStatus !== 'packed' && ti.returnStatus !== 'consumed');
      const recovered = carryItems.filter((ti) => ti.returnStatus === 'packed');
      const consumed = carryItems.filter((ti) => ti.returnStatus === 'consumed');

      if (pending.length > 0) {
        checklistHtml += `
          <div class="trip-group-title"><span>待收回</span><span>${pending.length}</span></div>
          <div class="trip-items-list">${pending.map((ti) => renderReturnItemCard(trip, ti, 'pending')).join('')}</div>
        `;
      }
      if (recovered.length > 0) {
        checklistHtml += `
          <div class="trip-group-title"><span>已收回</span><span>${recovered.length}</span></div>
          <div class="trip-items-list">${recovered.map((ti) => renderReturnItemCard(trip, ti, 'packed')).join('')}</div>
        `;
      }
      if (carryItems.length === 0) {
        checklistHtml += `<div class="detail-empty">本次无待清点物品</div>`;
      }
      if (consumed.length > 0) {
        checklistHtml += `
          <div class="trip-group-title"><span>已消耗 / 留当地</span><span>${consumed.length}</span></div>
          <div class="trip-items-list">${consumed.map((ti) => renderReturnItemCard(trip, ti, 'consumed')).join('')}</div>
        `;
      }
    }

    container.innerHTML = `
      <div class="trip-hero-card">
        <div class="trip-hero-top">
          <div class="trip-hero-title">
            <span class="trip-hero-emoji">${escapeHtml(trip.emoji || '🧳')}</span>
            <h2 class="trip-hero-name">${escapeHtml(trip.name)}</h2>
          </div>
          ${
            cloud.readOnly
              ? ''
              : `<div class="card-action-group">
                   <button type="button" class="mini-pill-btn" data-open-trip-templates>模板</button>
                   <button type="button" class="row-icon-btn" data-edit-active-trip aria-label="出行设置">${EDIT_ICON_SVG}</button>
                 </div>`
          }
        </div>
        ${bagChipsHtml ? `<div class="trip-bags-row">${bagChipsHtml}</div>` : ''}
        <div class="trip-phase-tabs" role="tablist">
          <button type="button" class="trip-phase-tab ${!isReturning ? 'active' : ''}" data-trip-phase="packing">出发收拾</button>
          <button type="button" class="trip-phase-tab ${isReturning ? 'active' : ''}" data-trip-phase="returning">返程清点</button>
        </div>
        <div class="trip-progress-wrap">
          <div class="trip-progress-meta">
            <span>${isReturning ? '返程收回进度' : '出发收拾进度'}</span>
            <span>${prog.done} / ${prog.total}</span>
          </div>
          <div class="trip-progress-track">
            <div class="trip-progress-bar ${prog.allDone ? 'is-done' : ''}" style="width:${pct}%"></div>
          </div>
        </div>
      </div>

      ${filterHtml}
      ${checklistHtml}

      ${
        cloud.readOnly
          ? ''
          : `<div class="trip-footer-bar">
               <button type="button" class="add-box-dashed-card" id="openTripAddItemBtn">
                 <span aria-hidden="true">＋</span>
                 <span>临时添加物品</span>
               </button>
               ${
                 !isReturning
                   ? `<button type="button" class="btn btn-primary btn-block" data-trip-phase="returning">进入返程清点</button>`
                   : `<button type="button" class="btn btn-primary btn-block" id="openTripCompleteBtn">结束出行</button>`
               }
             </div>`
      }
    `;
  }

  function renderPackingItemCard(trip, ti, st, isPacked) {
    const note = String(ti.note || '').trim();
    const targetBox = ti.targetBoxId ? state.boxes.find((b) => b.id === ti.targetBoxId) : null;
    const qtyBadge = !isPacked && st.inTargetQty > 0
      ? `${st.inTargetQty}/${st.planQty}`
      : `×${st.planQty}`;

    let locHtml = '';
    if (isPacked) {
      const bagId = ti.targetBoxId || st.packedBagIds[0];
      if (bagId) {
        locHtml += `<span class="trip-item-loc-pill is-packed-bag">${escapeHtml(formatBoxShortLabel(bagId))}</span>`;
      }
      if (ti.originBoxId && state.boxes.some((b) => b.id === ti.originBoxId)) {
        locHtml += `<span class="trip-item-loc-pill">原：${escapeHtml(formatBoxShortLabel(ti.originBoxId))}</span>`;
      }
    } else {
      if (targetBox) {
        locHtml += `<span class="trip-item-loc-pill is-target">→ ${escapeHtml(formatBoxShortLabel(targetBox.id))}</span>`;
      }
      if (st.homeMatches.length > 0) {
        const first = st.homeMatches[0];
        const extra = st.homeMatches.length > 1 ? ` 等${st.homeMatches.length}处` : '';
        locHtml += `<span class="trip-item-loc-pill">📍 ${escapeHtml(formatBoxWithRoom(first.boxId))} ×${first.qty}${extra}</span>`;
      } else {
        locHtml += `<span class="trip-item-loc-pill">未在库</span>`;
      }
    }

    const actionsHtml = cloud.readOnly
      ? ''
      : isPacked
        ? `<div class="trip-item-actions">
             <button type="button" class="trip-ghost-btn" data-trip-unpack="${escapeHtml(ti.id)}">撤回</button>
           </div>`
        : `<div class="trip-item-actions">
             <button type="button" class="trip-pack-btn" data-trip-pack="${escapeHtml(ti.id)}">装入</button>
             <button type="button" class="trip-ghost-btn" data-trip-skip="${escapeHtml(ti.id)}">不带</button>
           </div>`;

    return `
      <div class="trip-item-card ${isPacked ? 'is-packed' : 'is-unpacked'}">
        <div class="trip-item-main">
          <span class="trip-item-status-dot">${isPacked ? '✓' : ''}</span>
          <div class="trip-item-info">
            <div class="trip-item-name-row">
              <span class="trip-item-name">${escapeHtml(ti.name)}</span>
              <span class="item-qty-badge">${escapeHtml(qtyBadge)}</span>
            </div>
            ${note ? `<span class="trip-item-note">${escapeHtml(note)}</span>` : ''}
            <div class="trip-item-sub">${locHtml}</div>
          </div>
        </div>
        ${actionsHtml}
      </div>
    `;
  }

  function renderSkippedItemCard(ti) {
    const note = String(ti.note || '').trim();
    return `
      <div class="trip-item-card is-muted">
        <div class="trip-item-main">
          <div class="trip-item-info">
            <div class="trip-item-name-row">
              <span class="trip-item-name">${escapeHtml(ti.name)}</span>
              <span class="item-qty-badge">×${ti.qty}</span>
            </div>
            ${note ? `<span class="trip-item-note">${escapeHtml(note)}</span>` : ''}
          </div>
        </div>
        ${
          cloud.readOnly
            ? ''
            : `<div class="trip-item-actions">
                 <button type="button" class="trip-ghost-btn" data-trip-unskip="${escapeHtml(ti.id)}">恢复</button>
               </div>`
        }
      </div>
    `;
  }

  function renderReturnItemCard(trip, ti, status) {
    const note = String(ti.note || '').trim();
    const st = computeTripItemPackingState(trip, ti);
    const bagId = ti.targetBoxId || st.packedBagIds[0] || (trip.bagBoxIds && trip.bagBoxIds[0]);
    const isPacked = status === 'packed';
    const isConsumed = status === 'consumed';
    const cls = isPacked ? 'is-packed' : isConsumed ? 'is-muted' : 'is-unpacked';

    let actionsHtml = '';
    if (!cloud.readOnly) {
      if (isConsumed) {
        actionsHtml = `
          <div class="trip-item-actions">
            <button type="button" class="trip-ghost-btn" data-trip-return-status="${escapeHtml(ti.id)}" data-status="pending">撤销</button>
          </div>
        `;
      } else if (isPacked) {
        actionsHtml = `
          <div class="trip-item-actions">
            <button type="button" class="trip-ghost-btn" data-trip-return-status="${escapeHtml(ti.id)}" data-status="pending">取消</button>
          </div>
        `;
      } else {
        actionsHtml = `
          <div class="trip-item-actions">
            <button type="button" class="trip-pack-btn" data-trip-return-status="${escapeHtml(ti.id)}" data-status="packed">已收回</button>
            <button type="button" class="trip-ghost-btn" data-trip-return-status="${escapeHtml(ti.id)}" data-status="consumed">已消耗</button>
          </div>
        `;
      }
    }

    return `
      <div class="trip-item-card ${cls}">
        <button type="button" class="trip-item-main" ${!cloud.readOnly && !isConsumed ? `data-trip-return-status="${escapeHtml(ti.id)}" data-status="${isPacked ? 'pending' : 'packed'}"` : ''}>
          <span class="trip-item-status-dot">${isPacked ? '✓' : ''}</span>
          <div class="trip-item-info">
            <div class="trip-item-name-row">
              <span class="trip-item-name">${escapeHtml(ti.name)}</span>
              <span class="item-qty-badge">×${ti.qty}</span>
            </div>
            ${note ? `<span class="trip-item-note">${escapeHtml(note)}</span>` : ''}
            <div class="trip-item-sub">
              ${bagId ? `<span class="trip-item-loc-pill ${isPacked ? 'is-packed-bag' : ''}">${escapeHtml(formatBoxShortLabel(bagId))}</span>` : ''}
            </div>
          </div>
        </button>
        ${actionsHtml}
      </div>
    `;
  }

  function renderTripHomeView(container) {
    const templatesHtml = tripState.templates.length > 0
      ? tripState.templates.map((tpl) => renderTripTemplateCard(tpl)).join('')
      : `<div class="detail-empty">暂无出行模板</div>`;

    const recentHtml = tripState.recentTrips.length > 0
      ? `
        <div class="trip-block-header">
          <h3 class="trip-block-title">最近出行</h3>
        </div>
        <div class="entity-list">
          ${tripState.recentTrips
            .map((t) => {
              const dt = t.updatedAt ? new Date(t.updatedAt).toLocaleDateString('zh-CN') : '';
              const cnt = (t.items || []).filter((i) => !i.skipped).length;
              return `
                <div class="trip-template-card">
                  <div class="trip-template-main">
                    <span class="trip-template-emoji">${escapeHtml(t.emoji || '🧳')}</span>
                    <div class="trip-template-meta">
                      <span class="trip-template-name">${escapeHtml(t.name)}</span>
                      <span class="trip-template-sub">${dt} · ${cnt} 项</span>
                    </div>
                  </div>
                  ${
                    cloud.readOnly
                      ? ''
                      : `<div class="card-action-group">
                           <button type="button" class="row-icon-btn row-icon-btn-danger" data-delete-trip="${escapeHtml(t.id)}" aria-label="删除">${DELETE_ICON_SVG}</button>
                         </div>`
                  }
                </div>
              `;
            })
            .join('')}
        </div>
      `
      : '';

    container.innerHTML = `
      <div class="trip-block-header">
        <h3 class="trip-block-title">出行模板</h3>
        ${
          cloud.readOnly
            ? ''
            : `<button type="button" class="mini-pill-btn" id="startBlankTripBtn">＋ 空白出行</button>`
        }
      </div>
      <div class="entity-list">${templatesHtml}</div>
      ${
        cloud.readOnly
          ? ''
          : `<button type="button" class="add-box-dashed-card" id="openNewTripTemplateBtn">
               <span aria-hidden="true">＋</span>
               <span>新建出行模板</span>
             </button>`
      }
      ${recentHtml}
    `;
  }

  function renderTripTemplateCard(tpl, allowStart = true) {
    const bagLabels = (tpl.bagBoxIds || [])
      .map((id) => state.boxes.find((b) => b.id === id))
      .filter(Boolean)
      .map((b) => (isCarryBox(b) ? '👤 随身' : `${getContainerTypeById(b.containerType).emoji} #${b.code}`))
      .join(' · ');
    const itemCount = Array.isArray(tpl.items) ? tpl.items.length : 0;
    const sub = [bagLabels, `${itemCount} 项`].filter(Boolean).join(' · ');

    return `
      <div class="trip-template-card">
        <button type="button" class="trip-template-main" ${allowStart && !cloud.readOnly ? `data-start-from-template="${escapeHtml(tpl.id)}"` : ''}>
          <span class="trip-template-emoji">${escapeHtml(tpl.emoji || '🧳')}</span>
          <div class="trip-template-meta">
            <span class="trip-template-name">${escapeHtml(tpl.name)}</span>
            <span class="trip-template-sub">${escapeHtml(sub)}</span>
          </div>
        </button>
        ${
          cloud.readOnly
            ? ''
            : `<div class="card-action-group">
                 <button type="button" class="row-icon-btn" data-edit-trip-template="${escapeHtml(tpl.id)}" aria-label="编辑模板">${EDIT_ICON_SVG}</button>
                 <button type="button" class="row-icon-btn row-icon-btn-danger" data-delete-trip-template="${escapeHtml(tpl.id)}" aria-label="删除模板">${DELETE_ICON_SVG}</button>
               </div>`
        }
      </div>
    `;
  }

  function renderTripTemplatesSheet() {
    const listEl = $('tripTemplatesSheetList');
    if (!tripState.templates.length) {
      listEl.innerHTML = `<div class="detail-empty">暂无模板</div>`;
      return;
    }
    listEl.innerHTML = tripState.templates
      .map((tpl) => renderTripTemplateCard(tpl, !tripState.activeTrip))
      .join('');
  }

  function renderTripBagChips(containerId, selectedIds, { compact = false, showAll = true } = {}) {
    const boxes = getSortedBoxesForTripPicker();
    const selSet = new Set(selectedIds);
    const el = $(containerId);
    if (!boxes.length) {
      el.innerHTML = `<div class="detail-empty">请先在收纳里新建书包或行李箱</div>`;
      return { hiddenCount: 0 };
    }
    const isCarryType = (b) => {
      const t = LEGACY_TYPE_MAP[b.containerType] || b.containerType || 'box';
      return isCarryBox(b) || t === 'backpack' || t === 'suitcase';
    };
    const carryOrSelected = boxes.filter((b) => isCarryType(b) || selSet.has(b.id));
    const useCompact = compact && !showAll && carryOrSelected.length > 0 && carryOrSelected.length < boxes.length;
    const visibleBoxes = useCompact ? carryOrSelected : boxes;

    el.innerHTML = visibleBoxes
      .map((b) => {
        const active = selSet.has(b.id);
        return `
          <button type="button" class="choice-chip ${active ? 'active' : ''}" data-toggle-trip-bag="${escapeHtml(b.id)}">
            <span>${escapeHtml(formatBoxSelectLabel(b))}</span>
          </button>
        `;
      })
      .join('');
    return { hiddenCount: boxes.length - visibleBoxes.length };
  }

  function openTripTemplateForm(templateId = null) {
    if (cloud.readOnly) return;
    const editing = templateId ? tripState.templates.find((t) => t.id === templateId) : null;
    $('tripTemplateFormId').value = editing ? editing.id : '';
    $('tripTemplateFormTitle').textContent = editing ? '编辑出行模板' : '新建出行模板';
    $('tripTemplateNameInput').value = editing ? editing.name : '';
    ui.tripTplEmoji = editing ? (editing.emoji || '🧳') : '🧳';

    const validBoxIds = new Set(state.boxes.map((b) => b.id));
    if (editing) {
      ui.tripTplBagIds = (editing.bagBoxIds || []).filter((id) => validBoxIds.has(id));
      ui.tripTplItems = (editing.items || []).map((it) => ({
        id: it.id || uid('tpi'),
        name: it.name,
        qty: Math.max(1, Number(it.qty) || 1),
        note: it.note || '',
        targetBoxId: it.targetBoxId && validBoxIds.has(it.targetBoxId) ? it.targetBoxId : ''
      }));
    } else {
      const defaultBags = getSortedBoxesForTripPicker()
        .filter((b) => {
          const t = LEGACY_TYPE_MAP[b.containerType] || b.containerType;
          return isCarryBox(b) || t === 'backpack' || t === 'suitcase';
        })
        .slice(0, 3)
        .map((b) => b.id);
      ui.tripTplBagIds = defaultBags.length ? defaultBags : (state.boxes[0] ? [state.boxes[0].id] : []);
      ui.tripTplItems = [];
    }

    ui.tripTplDraftQty = 1;
    ui.tripTplDraftTargetBoxId = ui.tripTplBagIds.length === 1 ? ui.tripTplBagIds[0] : '';
    ui.tripTplShowAllBoxes = false;
    ui.tripTplEditingIdx = -1;
    $('tripTplItemNameInput').value = '';
    $('tripTplItemNoteInput').value = '';
    $('tripTplQtyVal').textContent = '1';
    $('tripTplSuggestList').classList.add('hidden');

    renderTripTemplateFormUi();
    openSheet('tripTemplateFormSheet');
  }

  function commitInlineTemplateItemEdit() {
    const idx = ui.tripTplEditingIdx;
    if (idx < 0 || idx >= ui.tripTplItems.length) {
      ui.tripTplEditingIdx = -1;
      return;
    }
    const card = $('tripTemplateItemsList').querySelector(`[data-tpl-edit-card="${idx}"]`);
    if (!card) {
      ui.tripTplEditingIdx = -1;
      return;
    }
    const nameInput = card.querySelector('.trip-draft-edit-name');
    const noteInput = card.querySelector('.trip-draft-edit-note');
    const cleanName = nameInput ? nameInput.value.trim() : '';
    if (cleanName) {
      ui.tripTplItems[idx].name = cleanName.slice(0, 120);
    }
    if (noteInput) {
      ui.tripTplItems[idx].note = noteInput.value.trim().slice(0, 200);
    }
    ui.tripTplEditingIdx = -1;
  }

  function renderTripTemplateFormUi() {
    $('tripTemplateEmojiPicker').innerHTML = TRIP_EMOJIS
      .map((em) => `<button type="button" class="emoji-chip ${ui.tripTplEmoji === em ? 'active' : ''}" data-pick-tpl-emoji="${em}">${em}</button>`)
      .join('');

    const { hiddenCount } = renderTripBagChips('tripTemplateBagChoices', ui.tripTplBagIds, {
      compact: true,
      showAll: ui.tripTplShowAllBoxes
    });
    const toggleAllBtn = $('tripTplToggleAllBoxesBtn');
    const hasNonCarry = state.boxes.some((b) => {
      const t = LEGACY_TYPE_MAP[b.containerType] || b.containerType || 'box';
      return !isCarryBox(b) && t !== 'backpack' && t !== 'suitcase' && !ui.tripTplBagIds.includes(b.id);
    });
    toggleAllBtn.classList.toggle('hidden', !hasNonCarry && !ui.tripTplShowAllBoxes);
    toggleAllBtn.textContent = ui.tripTplShowAllBoxes ? '仅看随行包' : `全部收纳位 (+${hiddenCount})`;

    // Sync targetBoxId selection with selected carry bags
    const selectedBagSet = new Set(ui.tripTplBagIds);
    const selectedBags = ui.tripTplBagIds
      .map((id) => state.boxes.find((b) => b.id === id))
      .filter(Boolean);

    for (const it of ui.tripTplItems) {
      if (it.targetBoxId && !selectedBagSet.has(it.targetBoxId)) {
        it.targetBoxId = selectedBags.length === 1 ? selectedBags[0].id : '';
      }
    }

    if (selectedBags.length === 1) {
      ui.tripTplDraftTargetBoxId = selectedBags[0].id;
    } else if (selectedBags.length === 0 || (ui.tripTplDraftTargetBoxId && !selectedBagSet.has(ui.tripTplDraftTargetBoxId))) {
      ui.tripTplDraftTargetBoxId = '';
    }

    const pillsEl = $('tripTplTargetBagPills');
    if (selectedBags.length >= 2) {
      pillsEl.classList.remove('hidden');
      pillsEl.innerHTML =
        `<button type="button" class="trip-tpl-bag-pill ${!ui.tripTplDraftTargetBoxId ? 'active' : ''}" data-pick-tpl-draft-bag="">不限</button>` +
        selectedBags
          .map((b) => {
            const active = ui.tripTplDraftTargetBoxId === b.id;
            return `<button type="button" class="trip-tpl-bag-pill ${active ? 'active' : ''}" data-pick-tpl-draft-bag="${escapeHtml(b.id)}">${escapeHtml(formatBoxPillLabel(b))}</button>`;
          })
          .join('');
    } else {
      pillsEl.classList.add('hidden');
      pillsEl.innerHTML = '';
    }

    $('tripTemplateItemsCount').textContent = `${ui.tripTplItems.length} 项`;
    const listEl = $('tripTemplateItemsList');
    if (!ui.tripTplItems.length) {
      listEl.innerHTML = `<div class="detail-empty">暂未添加物品</div>`;
      return;
    }

    const multiBag = selectedBags.length >= 2;
    listEl.innerHTML = ui.tripTplItems
      .map((it, idx) => {
        if (ui.tripTplEditingIdx === idx) {
          const bagChipsHtml = multiBag
            ? `<div class="trip-tpl-bag-pills">
                 <button type="button" class="trip-tpl-bag-pill ${!it.targetBoxId ? 'active' : ''}" data-edit-tpl-item-bag="${idx}" data-bag-id="">不限</button>
                 ${selectedBags
                   .map((b) => {
                     const active = it.targetBoxId === b.id;
                     return `<button type="button" class="trip-tpl-bag-pill ${active ? 'active' : ''}" data-edit-tpl-item-bag="${idx}" data-bag-id="${escapeHtml(b.id)}">${escapeHtml(formatBoxPillLabel(b))}</button>`;
                   })
                   .join('')}
               </div>`
            : '';
          return `
            <div class="trip-draft-edit-card" data-tpl-edit-card="${idx}">
              <input type="text" class="field-input field-input-sm trip-draft-edit-name" value="${escapeHtml(it.name)}" maxlength="120" placeholder="物品名称" />
              <div class="trip-draft-add-row">
                <div class="qty-control qty-control-sm">
                  <button type="button" class="qty-btn" data-tpl-item-qty-delta="${idx}" data-delta="-1" aria-label="减少">−</button>
                  <span class="qty-val">${it.qty}</span>
                  <button type="button" class="qty-btn" data-tpl-item-qty-delta="${idx}" data-delta="1" aria-label="增加">＋</button>
                </div>
                <input type="text" class="field-input field-input-sm trip-draft-edit-note" value="${escapeHtml(it.note || '')}" maxlength="200" placeholder="备注（选填）" />
              </div>
              ${bagChipsHtml}
              <div class="trip-draft-edit-footer">
                <button type="button" class="mini-pill-btn mini-pill-danger" data-remove-tpl-item="${idx}">删除</button>
                <button type="button" class="mini-pill-btn" data-done-edit-tpl-item="${idx}">完成</button>
              </div>
            </div>
          `;
        }

        const bagLabel = it.targetBoxId ? formatBoxShortLabel(it.targetBoxId) : '任意包';
        return `
          <div class="trip-draft-row">
            <div class="trip-draft-row-main">
              <button type="button" class="trip-draft-info" data-open-edit-tpl-item="${idx}" style="text-align:left">
                <span class="trip-draft-name">${escapeHtml(it.name)}</span>
                ${it.note ? `<span class="trip-draft-sub">${escapeHtml(it.note)}</span>` : ''}
              </button>
              ${
                multiBag
                  ? `<button type="button" class="trip-draft-bag-tag ${it.targetBoxId ? '' : 'is-any'}" data-cycle-tpl-item-bag="${idx}">→ ${escapeHtml(bagLabel)}</button>`
                  : ''
              }
            </div>
            <div class="trip-draft-row-right">
              <div class="trip-draft-mini-qty">
                <button type="button" class="trip-draft-mini-qty-btn" data-tpl-item-qty-delta="${idx}" data-delta="-1" aria-label="减少">−</button>
                <span class="trip-draft-mini-qty-val">${it.qty}</span>
                <button type="button" class="trip-draft-mini-qty-btn" data-tpl-item-qty-delta="${idx}" data-delta="1" aria-label="增加">＋</button>
              </div>
              <button type="button" class="row-icon-btn" data-open-edit-tpl-item="${idx}" aria-label="编辑">${EDIT_ICON_SVG}</button>
              <button type="button" class="row-icon-btn row-icon-btn-danger" data-remove-tpl-item="${idx}" aria-label="移除">${DELETE_ICON_SVG}</button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderInventorySuggestions(query, listEl) {
    const q = String(query || '').trim().toLowerCase();
    const seen = new Set();
    const suggestions = [];
    for (const inv of state.items) {
      const key = `${inv.name.trim()}||${String(inv.note || '').trim()}`;
      if (seen.has(key)) continue;
      if (q && !inv.name.toLowerCase().includes(q) && !String(inv.note || '').toLowerCase().includes(q)) {
        continue;
      }
      seen.add(key);
      suggestions.push(inv);
      if (suggestions.length >= 6) break;
    }
    if (!suggestions.length) {
      listEl.classList.add('hidden');
      return;
    }
    listEl.innerHTML = suggestions
      .map((inv) => {
        const note = String(inv.note || '').trim();
        return `
          <button type="button" class="trip-suggest-item" data-suggest-name="${escapeHtml(inv.name)}" data-suggest-note="${escapeHtml(note)}">
            <span>${escapeHtml(inv.name)}${note ? `（${escapeHtml(note)}）` : ''}</span>
            <span class="trip-suggest-loc">${escapeHtml(formatBoxShortLabel(inv.boxId))}</span>
          </button>
        `;
      })
      .join('');
    listEl.classList.remove('hidden');
  }

  function openTripStartSheet(templateId = null) {
    if (cloud.readOnly) return;
    if (state.boxes.length === 0) {
      showToast('请先新建书包或行李箱收纳位');
      return;
    }
    const tpl = templateId ? tripState.templates.find((t) => t.id === templateId) : null;
    $('tripStartTemplateId').value = tpl ? tpl.id : '';
    $('tripStartTitle').textContent = tpl ? `出发 · ${tpl.name}` : '空白出行';
    $('tripStartNameInput').value = tpl ? tpl.name : '';
    ui.tripStartEmoji = tpl ? (tpl.emoji || '🧳') : '🧳';

    const validBoxIds = new Set(state.boxes.map((b) => b.id));
    if (tpl && Array.isArray(tpl.bagBoxIds)) {
      ui.tripStartBagIds = tpl.bagBoxIds.filter((id) => validBoxIds.has(id));
    } else {
      const defaults = getSortedBoxesForTripPicker()
        .filter((b) => {
          const t = LEGACY_TYPE_MAP[b.containerType] || b.containerType;
          return isCarryBox(b) || t === 'backpack' || t === 'suitcase';
        })
        .slice(0, 3)
        .map((b) => b.id);
      ui.tripStartBagIds = defaults.length ? defaults : [state.boxes[0].id];
    }

    renderTripStartSheetUi();
    openSheet('tripStartSheet');
  }

  function renderTripStartSheetUi() {
    $('tripStartEmojiPicker').innerHTML = TRIP_EMOJIS
      .map((em) => `<button type="button" class="emoji-chip ${ui.tripStartEmoji === em ? 'active' : ''}" data-pick-start-emoji="${em}">${em}</button>`)
      .join('');
    renderTripBagChips('tripStartBagChoices', ui.tripStartBagIds);
    $('tripStartSubmitBtn').disabled = ui.tripStartBagIds.length === 0;
  }

  function openTripEditSheet() {
    const trip = tripState.activeTrip;
    if (!trip || cloud.readOnly) return;
    $('tripEditNameInput').value = trip.name || '';
    const validBoxIds = new Set(state.boxes.map((b) => b.id));
    ui.tripEditBagIds = (trip.bagBoxIds || []).filter((id) => validBoxIds.has(id));
    renderTripBagChips('tripEditBagChoices', ui.tripEditBagIds);
    openSheet('tripEditSheet');
  }

  function openTripAddItemSheet() {
    const trip = tripState.activeTrip;
    if (!trip || cloud.readOnly) return;
    ui.tripAddQty = 1;
    $('tripAddNameInput').value = '';
    $('tripAddNoteInput').value = '';
    $('tripAddQtyVal').textContent = '1';
    $('tripAddSuggestList').classList.add('hidden');

    const bags = (trip.bagBoxIds || [])
      .map((id) => state.boxes.find((b) => b.id === id))
      .filter(Boolean);
    $('tripAddTargetBoxSelect').innerHTML =
      `<option value="">任意随行收纳位</option>` +
      bags.map((b) => `<option value="${escapeHtml(b.id)}">${escapeHtml(formatBoxSelectLabel(b))}</option>`).join('');
    if (ui.tripBagFilter !== 'all' && bags.some((b) => b.id === ui.tripBagFilter)) {
      $('tripAddTargetBoxSelect').value = ui.tripBagFilter;
    }

    openSheet('tripAddItemSheet');
    $('tripAddNameInput').focus();
  }

  async function handlePackTripItem(tripItemId) {
    const trip = tripState.activeTrip;
    if (!trip || cloud.readOnly) return;
    const ti = (trip.items || []).find((i) => i.id === tripItemId);
    if (!ti) return;

    const st = computeTripItemPackingState(trip, ti);
    const bags = (trip.bagBoxIds || []).filter((id) => state.boxes.some((b) => b.id === id));
    const hasSpecificTarget = ti.targetBoxId && bags.includes(ti.targetBoxId);
    const needsBagChoice = !hasSpecificTarget && bags.length > 1;
    const needsSourceChoice = st.homeMatches.length > 1;

    if (!needsBagChoice && !needsSourceChoice) {
      const targetBoxId = hasSpecificTarget ? ti.targetBoxId : (bags[0] || '');
      const sourceItemId = st.homeMatches.length === 1 ? st.homeMatches[0].id : '';
      await executePackTripItem(trip.id, ti.id, sourceItemId, targetBoxId);
      return;
    }

    $('tripPackItemId').value = ti.id;
    $('tripPackItemName').textContent = `${ti.name} ×${ti.qty}`;
    $('tripPackItemSub').textContent = ti.note ? `备注：${ti.note}` : '选择装入位置';

    const sourceField = $('tripPackSourceField');
    const sourceSelect = $('tripPackSourceSelect');
    if (st.homeMatches.length > 0) {
      sourceField.classList.remove('hidden');
      sourceSelect.innerHTML =
        st.homeMatches
          .map((inv) => `<option value="${escapeHtml(inv.id)}">${escapeHtml(formatBoxWithRoom(inv.boxId))}（现有 ×${inv.qty}）</option>`)
          .join('') +
        `<option value="">不从原收纳位移动（直接新增入包）</option>`;
    } else {
      sourceField.classList.add('hidden');
      sourceSelect.innerHTML = `<option value="">直接新增入包</option>`;
    }

    const targetSelect = $('tripPackTargetSelect');
    targetSelect.innerHTML = bags
      .map((id) => `<option value="${escapeHtml(id)}" ${id === ti.targetBoxId ? 'selected' : ''}>${escapeHtml(formatBoxShortLabel(id))}</option>`)
      .join('');

    openSheet('tripPackPickerSheet');
  }

  async function executePackTripItem(tripId, tripItemId, sourceItemId, targetBoxId) {
    const res = await runCloudWrite(() =>
      apiRequest(`spaces/${encodeURIComponent(cloud.code)}/trips/${encodeURIComponent(tripId)}/items/${encodeURIComponent(tripItemId)}/pack`, {
        method: 'POST',
        body: JSON.stringify({
          sourceItemId: sourceItemId || '',
          targetBoxId: targetBoxId || ''
        })
      })
    );
    if (res) {
      applyTripDetailResponse(res);
      showToast(`已装入 ${targetBoxId ? formatBoxShortLabel(targetBoxId) : '随行包'}`);
    }
  }

  function openTripCompleteSheet() {
    const trip = tripState.activeTrip;
    if (!trip || cloud.readOnly) return;

    const restorable = [];
    for (const ti of trip.items || []) {
      if (ti.skipped || ti.returnStatus === 'consumed') continue;
      if (!ti.originBoxId || !state.boxes.some((b) => b.id === ti.originBoxId)) continue;
      const st = computeTripItemPackingState(trip, ti);
      if (st.inTargetQty <= 0) continue;
      const moveQty = ti.packedQty > 0 ? Math.min(ti.packedQty, st.inTargetQty) : Math.min(ti.qty, st.inTargetQty);
      if (moveQty <= 0) continue;
      restorable.push({ ti, moveQty });
    }

    const restoreSection = $('tripRestoreSection');
    const restoreList = $('tripRestoreList');
    const confirmBtn = $('confirmCompleteTripBtn');
    const skipRestoreBtn = $('completeWithoutRestoreBtn');

    if (restorable.length > 0) {
      restoreSection.classList.remove('hidden');
      skipRestoreBtn.classList.remove('hidden');
      restoreList.innerHTML = restorable
        .map(({ ti, moveQty }) => `
          <label class="trip-restore-row">
            <input type="checkbox" class="trip-restore-checkbox" value="${escapeHtml(ti.id)}" checked />
            <div class="trip-restore-text">
              <span class="trip-restore-name">${escapeHtml(ti.name)} ×${moveQty}</span>
              <span class="trip-restore-dest">→ ${escapeHtml(formatBoxWithRoom(ti.originBoxId))}</span>
            </div>
          </label>
        `)
        .join('');
      updateTripCompleteButtonText();
    } else {
      restoreSection.classList.add('hidden');
      skipRestoreBtn.classList.add('hidden');
      restoreList.innerHTML = '';
      confirmBtn.textContent = '结束出行';
    }

    openSheet('tripCompleteSheet');
  }

  function updateTripCompleteButtonText() {
    const boxes = Array.from(document.querySelectorAll('.trip-restore-checkbox'));
    const checked = boxes.filter((c) => c.checked).length;
    $('confirmCompleteTripBtn').textContent = checked > 0 ? `归位并结束（${checked} 项）` : '结束出行';
    $('tripRestoreToggleAllBtn').textContent = checked === boxes.length ? '全不选' : '全选';
  }

  async function submitCompleteTrip(restoreIds) {
    const trip = tripState.activeTrip;
    if (!trip) return;
    const res = await runCloudWrite(() =>
      apiRequest(`spaces/${encodeURIComponent(cloud.code)}/trips/${encodeURIComponent(trip.id)}/complete`, {
        method: 'POST',
        body: JSON.stringify({ restoreTripItemIds: restoreIds })
      })
    );
    if (res) {
      closeSheet();
      applyTripDetailResponse(res);
      showToast(res.restoredCount > 0 ? `出行已结束，已归位 ${res.restoredCount} 项` : '出行已结束');
    }
  }

  function bindTripEvents() {
    // Top mode switcher & active trip banner
    $('modeSwitcher').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-app-mode]');
      if (!btn) return;
      setAppMode(btn.dataset.appMode);
    });
    $('activeTripBanner').addEventListener('click', () => setAppMode('trip'));

    // Main Trip Section event delegation
    $('tripSection').addEventListener('click', async (e) => {
      const openBagBtn = e.target.closest('[data-trip-open-bag]');
      if (openBagBtn) {
        openBoxDetail(openBagBtn.dataset.tripOpenBag);
        return;
      }

      if (e.target.closest('[data-open-trip-templates]')) {
        renderTripTemplatesSheet();
        openSheet('tripTemplatesSheet');
        return;
      }

      if (e.target.closest('[data-edit-active-trip]')) {
        openTripEditSheet();
        return;
      }

      const phaseBtn = e.target.closest('[data-trip-phase]');
      if (phaseBtn && tripState.activeTrip) {
        const nextPhase = phaseBtn.dataset.tripPhase;
        if (nextPhase === tripState.activeTrip.phase || cloud.readOnly) return;
        const res = await runCloudWrite(() =>
          apiRequest(`spaces/${encodeURIComponent(cloud.code)}/trips/${encodeURIComponent(tripState.activeTrip.id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ phase: nextPhase })
          })
        );
        if (res) {
          applyTripDetailResponse(res);
          showToast(nextPhase === 'returning' ? '已进入返程清点' : '已切回出发收拾');
        }
        return;
      }

      const filterBtn = e.target.closest('[data-trip-bag-filter]');
      if (filterBtn) {
        ui.tripBagFilter = filterBtn.dataset.tripBagFilter;
        renderTripSection();
        return;
      }

      const packBtn = e.target.closest('[data-trip-pack]');
      if (packBtn) {
        await handlePackTripItem(packBtn.dataset.tripPack);
        return;
      }

      const unpackBtn = e.target.closest('[data-trip-unpack]');
      if (unpackBtn && tripState.activeTrip) {
        const itemId = unpackBtn.dataset.tripUnpack;
        const res = await runCloudWrite(() =>
          apiRequest(`spaces/${encodeURIComponent(cloud.code)}/trips/${encodeURIComponent(tripState.activeTrip.id)}/items/${encodeURIComponent(itemId)}/unpack`, {
            method: 'POST',
            body: '{}'
          })
        );
        if (res) {
          applyTripDetailResponse(res);
          showToast('已撤回');
        }
        return;
      }

      const skipBtn = e.target.closest('[data-trip-skip]');
      if (skipBtn && tripState.activeTrip) {
        const itemId = skipBtn.dataset.tripSkip;
        const res = await runCloudWrite(() =>
          apiRequest(`spaces/${encodeURIComponent(cloud.code)}/trips/${encodeURIComponent(tripState.activeTrip.id)}/items/${encodeURIComponent(itemId)}`, {
            method: 'PATCH',
            body: JSON.stringify({ skipped: true })
          })
        );
        if (res) {
          applyTripDetailResponse(res);
          showToast('已标记本次不带');
        }
        return;
      }

      const unskipBtn = e.target.closest('[data-trip-unskip]');
      if (unskipBtn && tripState.activeTrip) {
        const itemId = unskipBtn.dataset.tripUnskip;
        const res = await runCloudWrite(() =>
          apiRequest(`spaces/${encodeURIComponent(cloud.code)}/trips/${encodeURIComponent(tripState.activeTrip.id)}/items/${encodeURIComponent(itemId)}`, {
            method: 'PATCH',
            body: JSON.stringify({ skipped: false })
          })
        );
        if (res) {
          applyTripDetailResponse(res);
          showToast('已恢复携带');
        }
        return;
      }

      const retBtn = e.target.closest('[data-trip-return-status]');
      if (retBtn && tripState.activeTrip && !cloud.readOnly) {
        const itemId = retBtn.dataset.tripReturnStatus;
        const status = retBtn.dataset.status;
        const res = await runCloudWrite(() =>
          apiRequest(`spaces/${encodeURIComponent(cloud.code)}/trips/${encodeURIComponent(tripState.activeTrip.id)}/items/${encodeURIComponent(itemId)}`, {
            method: 'PATCH',
            body: JSON.stringify({ returnStatus: status })
          })
        );
        if (res) {
          applyTripDetailResponse(res);
          if (status === 'consumed') showToast('已标记消耗并扣减库存');
          else if (status === 'packed') showToast('已收回');
        }
        return;
      }

      if (e.target.closest('#openTripAddItemBtn')) {
        openTripAddItemSheet();
        return;
      }

      if (e.target.closest('#openTripCompleteBtn')) {
        openTripCompleteSheet();
        return;
      }

      if (e.target.closest('#openNewTripTemplateBtn')) {
        openTripTemplateForm(null);
        return;
      }

      if (e.target.closest('#startBlankTripBtn')) {
        openTripStartSheet(null);
        return;
      }

      const startTplBtn = e.target.closest('[data-start-from-template]');
      if (startTplBtn) {
        openTripStartSheet(startTplBtn.dataset.startFromTemplate);
        return;
      }

      const editTplBtn = e.target.closest('[data-edit-trip-template]');
      if (editTplBtn) {
        openTripTemplateForm(editTplBtn.dataset.editTripTemplate);
        return;
      }

      const delTplBtn = e.target.closest('[data-delete-trip-template]');
      if (delTplBtn) {
        await deleteTripTemplateById(delTplBtn.dataset.deleteTripTemplate);
        return;
      }

      const delTripBtn = e.target.closest('[data-delete-trip]');
      if (delTripBtn) {
        const tripId = delTripBtn.dataset.deleteTrip;
        if (!(await confirmDialog('确定删除这条出行记录吗？', { confirmText: '删除' }))) return;
        const res = await runCloudWrite(() =>
          apiRequest(`spaces/${encodeURIComponent(cloud.code)}/trips/${encodeURIComponent(tripId)}`, { method: 'DELETE' })
        );
        if (res) {
          tripState.recentTrips = tripState.recentTrips.filter((t) => t.id !== tripId);
          renderTripSection();
          showToast('已删除');
        }
      }
    });

    // Templates Sheet (when active trip is running)
    $('openNewTemplateFromSheetBtn').addEventListener('click', () => openTripTemplateForm(null));
    $('tripTemplatesSheetList').addEventListener('click', async (e) => {
      const editBtn = e.target.closest('[data-edit-trip-template]');
      if (editBtn) {
        openTripTemplateForm(editBtn.dataset.editTripTemplate);
        return;
      }
      const delBtn = e.target.closest('[data-delete-trip-template]');
      if (delBtn) {
        await deleteTripTemplateById(delBtn.dataset.deleteTripTemplate);
      }
    });

    // Template Form Sheet
    $('tripTemplateEmojiPicker').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-tpl-emoji]');
      if (!btn) return;
      ui.tripTplEmoji = btn.dataset.pickTplEmoji;
      renderTripTemplateFormUi();
    });

    $('tripTplToggleAllBoxesBtn').addEventListener('click', () => {
      ui.tripTplShowAllBoxes = !ui.tripTplShowAllBoxes;
      renderTripTemplateFormUi();
    });

    $('tripTemplateBagChoices').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-toggle-trip-bag]');
      if (!btn) return;
      commitInlineTemplateItemEdit();
      const id = btn.dataset.toggleTripBag;
      if (ui.tripTplBagIds.includes(id)) {
        ui.tripTplBagIds = ui.tripTplBagIds.filter((x) => x !== id);
      } else {
        ui.tripTplBagIds.push(id);
      }
      renderTripTemplateFormUi();
    });

    $('tripTplTargetBagPills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-tpl-draft-bag]');
      if (!btn) return;
      ui.tripTplDraftTargetBoxId = btn.dataset.pickTplDraftBag || '';
      renderTripTemplateFormUi();
    });

    $('tripTplQtyMinus').addEventListener('click', () => {
      ui.tripTplDraftQty = Math.max(1, ui.tripTplDraftQty - 1);
      $('tripTplQtyVal').textContent = String(ui.tripTplDraftQty);
    });
    $('tripTplQtyPlus').addEventListener('click', () => {
      ui.tripTplDraftQty = Math.min(9999, ui.tripTplDraftQty + 1);
      $('tripTplQtyVal').textContent = String(ui.tripTplDraftQty);
    });

    $('tripTplItemNameInput').addEventListener('input', (e) => {
      renderInventorySuggestions(e.target.value, $('tripTplSuggestList'));
    });
    $('tripTplItemNameInput').addEventListener('focus', (e) => {
      renderInventorySuggestions(e.target.value, $('tripTplSuggestList'));
    });
    $('tripTplSuggestList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-suggest-name]');
      if (!btn) return;
      $('tripTplItemNameInput').value = btn.dataset.suggestName;
      $('tripTplItemNoteInput').value = btn.dataset.suggestNote || '';
      $('tripTplSuggestList').classList.add('hidden');
    });

    const addDraftTemplateItem = () => {
      const rawName = $('tripTplItemNameInput').value.trim();
      if (!rawName) return;
      commitInlineTemplateItemEdit();
      const parsed = parseBulkItems(rawName, ui.tripTplDraftQty);
      const note = $('tripTplItemNoteInput').value.trim();
      const targetBoxId = ui.tripTplBagIds.length === 1
        ? ui.tripTplBagIds[0]
        : (ui.tripTplDraftTargetBoxId || '');
      for (const p of parsed) {
        ui.tripTplItems.push({
          id: uid('tpi'),
          name: p.name,
          qty: p.qty,
          note,
          targetBoxId
        });
      }
      $('tripTplItemNameInput').value = '';
      $('tripTplItemNoteInput').value = '';
      ui.tripTplDraftQty = 1;
      $('tripTplQtyVal').textContent = '1';
      $('tripTplSuggestList').classList.add('hidden');
      renderTripTemplateFormUi();
      $('tripTplItemNameInput').focus();
    };

    $('tripTplAddItemBtn').addEventListener('click', addDraftTemplateItem);
    ['tripTplItemNameInput', 'tripTplItemNoteInput'].forEach((inputId) => {
      $(inputId).addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          addDraftTemplateItem();
        }
      });
    });

    $('tripTemplateItemsList').addEventListener('click', (e) => {
      const qtyBtn = e.target.closest('[data-tpl-item-qty-delta]');
      if (qtyBtn) {
        const idx = Number(qtyBtn.dataset.tplItemQtyDelta);
        const delta = Number(qtyBtn.dataset.delta);
        if (!Number.isNaN(idx) && ui.tripTplItems[idx]) {
          // Preserve in-progress text inputs if currently editing this row
          if (ui.tripTplEditingIdx === idx) {
            const card = $('tripTemplateItemsList').querySelector(`[data-tpl-edit-card="${idx}"]`);
            if (card) {
              const nameInput = card.querySelector('.trip-draft-edit-name');
              const noteInput = card.querySelector('.trip-draft-edit-note');
              if (nameInput && nameInput.value.trim()) ui.tripTplItems[idx].name = nameInput.value.trim().slice(0, 120);
              if (noteInput) ui.tripTplItems[idx].note = noteInput.value.trim().slice(0, 200);
            }
          }
          ui.tripTplItems[idx].qty = Math.max(1, Math.min(9999, (ui.tripTplItems[idx].qty || 1) + delta));
          renderTripTemplateFormUi();
        }
        return;
      }

      const editBagBtn = e.target.closest('[data-edit-tpl-item-bag]');
      if (editBagBtn) {
        const idx = Number(editBagBtn.dataset.editTplItemBag);
        if (!Number.isNaN(idx) && ui.tripTplItems[idx]) {
          const card = $('tripTemplateItemsList').querySelector(`[data-tpl-edit-card="${idx}"]`);
          if (card) {
            const nameInput = card.querySelector('.trip-draft-edit-name');
            const noteInput = card.querySelector('.trip-draft-edit-note');
            if (nameInput && nameInput.value.trim()) ui.tripTplItems[idx].name = nameInput.value.trim().slice(0, 120);
            if (noteInput) ui.tripTplItems[idx].note = noteInput.value.trim().slice(0, 200);
          }
          ui.tripTplItems[idx].targetBoxId = editBagBtn.dataset.bagId || '';
          renderTripTemplateFormUi();
        }
        return;
      }

      const cycleBagBtn = e.target.closest('[data-cycle-tpl-item-bag]');
      if (cycleBagBtn) {
        const idx = Number(cycleBagBtn.dataset.cycleTplItemBag);
        if (!Number.isNaN(idx) && ui.tripTplItems[idx] && ui.tripTplBagIds.length >= 2) {
          const cycle = ['', ...ui.tripTplBagIds];
          const curPos = cycle.indexOf(ui.tripTplItems[idx].targetBoxId || '');
          ui.tripTplItems[idx].targetBoxId = cycle[(curPos + 1) % cycle.length];
          renderTripTemplateFormUi();
        }
        return;
      }

      const openEditBtn = e.target.closest('[data-open-edit-tpl-item]');
      if (openEditBtn) {
        const idx = Number(openEditBtn.dataset.openEditTplItem);
        if (!Number.isNaN(idx) && ui.tripTplItems[idx]) {
          commitInlineTemplateItemEdit();
          ui.tripTplEditingIdx = idx;
          renderTripTemplateFormUi();
          const nameEl = $('tripTemplateItemsList').querySelector(`[data-tpl-edit-card="${idx}"] .trip-draft-edit-name`);
          if (nameEl) nameEl.focus();
        }
        return;
      }

      const doneBtn = e.target.closest('[data-done-edit-tpl-item]');
      if (doneBtn) {
        commitInlineTemplateItemEdit();
        renderTripTemplateFormUi();
        return;
      }

      const delBtn = e.target.closest('[data-remove-tpl-item]');
      if (delBtn) {
        const idx = Number(delBtn.dataset.removeTplItem);
        if (!Number.isNaN(idx)) {
          if (ui.tripTplEditingIdx === idx) {
            ui.tripTplEditingIdx = -1;
          } else if (ui.tripTplEditingIdx > idx) {
            ui.tripTplEditingIdx -= 1;
          }
          ui.tripTplItems.splice(idx, 1);
          renderTripTemplateFormUi();
        }
      }
    });

    $('tripTemplateItemsList').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.closest('.trip-draft-edit-card')) {
        e.preventDefault();
        commitInlineTemplateItemEdit();
        renderTripTemplateFormUi();
      }
    });

    $('tripTemplateForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      commitInlineTemplateItemEdit();
      const name = $('tripTemplateNameInput').value.trim();
      if (!name) return;

      // Also absorb pending typed item if user forgot to click "+ 加入"
      const pendingName = $('tripTplItemNameInput').value.trim();
      if (pendingName) {
        const parsed = parseBulkItems(pendingName, ui.tripTplDraftQty);
        const note = $('tripTplItemNoteInput').value.trim();
        const targetBoxId = ui.tripTplBagIds.length === 1
          ? ui.tripTplBagIds[0]
          : (ui.tripTplDraftTargetBoxId || '');
        for (const p of parsed) {
          ui.tripTplItems.push({ id: uid('tpi'), name: p.name, qty: p.qty, note, targetBoxId });
        }
      }

      const templateId = $('tripTemplateFormId').value || uid('tpl');
      const res = await runCloudWrite(() =>
        apiRequest(`spaces/${encodeURIComponent(cloud.code)}/trips/templates/${encodeURIComponent(templateId)}`, {
          method: 'PUT',
          body: JSON.stringify({
            name,
            emoji: ui.tripTplEmoji || '🧳',
            bagBoxIds: ui.tripTplBagIds,
            items: ui.tripTplItems
          })
        })
      );
      if (res && res.template) {
        const idx = tripState.templates.findIndex((t) => t.id === res.template.id);
        if (idx >= 0) tripState.templates[idx] = res.template;
        else tripState.templates.unshift(res.template);
        closeSheet();
        renderTripSection();
        showToast('模板已保存');
      }
    });

    // Start Trip Sheet
    $('tripStartEmojiPicker').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-start-emoji]');
      if (!btn) return;
      ui.tripStartEmoji = btn.dataset.pickStartEmoji;
      renderTripStartSheetUi();
    });

    $('tripStartBagChoices').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-toggle-trip-bag]');
      if (!btn) return;
      const id = btn.dataset.toggleTripBag;
      if (ui.tripStartBagIds.includes(id)) {
        ui.tripStartBagIds = ui.tripStartBagIds.filter((x) => x !== id);
      } else {
        ui.tripStartBagIds.push(id);
      }
      renderTripStartSheetUi();
    });

    $('tripStartForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = $('tripStartNameInput').value.trim();
      if (!name || !ui.tripStartBagIds.length) return;
      const templateId = $('tripStartTemplateId').value || '';
      const res = await runCloudWrite(() =>
        apiRequest(`spaces/${encodeURIComponent(cloud.code)}/trips`, {
          method: 'POST',
          body: JSON.stringify({
            templateId,
            name,
            emoji: ui.tripStartEmoji || '🧳',
            bagBoxIds: ui.tripStartBagIds
          })
        })
      );
      if (res) {
        closeSheet();
        applyTripDetailResponse(res);
        showToast('开始收拾');
      }
    });

    // Edit Active Trip Sheet
    $('tripEditBagChoices').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-toggle-trip-bag]');
      if (!btn) return;
      const id = btn.dataset.toggleTripBag;
      if (ui.tripEditBagIds.includes(id)) {
        if (ui.tripEditBagIds.length <= 1) {
          showToast('至少保留 1 个随行收纳位');
          return;
        }
        ui.tripEditBagIds = ui.tripEditBagIds.filter((x) => x !== id);
      } else {
        ui.tripEditBagIds.push(id);
      }
      renderTripBagChips('tripEditBagChoices', ui.tripEditBagIds);
    });

    $('tripEditForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const trip = tripState.activeTrip;
      const name = $('tripEditNameInput').value.trim();
      if (!trip || !name || !ui.tripEditBagIds.length) return;
      const res = await runCloudWrite(() =>
        apiRequest(`spaces/${encodeURIComponent(cloud.code)}/trips/${encodeURIComponent(trip.id)}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name,
            bagBoxIds: ui.tripEditBagIds
          })
        })
      );
      if (res) {
        closeSheet();
        applyTripDetailResponse(res);
        showToast('已保存');
      }
    });

    $('deleteActiveTripBtn').addEventListener('click', async () => {
      const trip = tripState.activeTrip;
      if (!trip) return;
      if (!(await confirmDialog(`确定取消「${trip.name}」本次出行吗？`, { confirmText: '取消出行' }))) return;
      const res = await runCloudWrite(() =>
        apiRequest(`spaces/${encodeURIComponent(cloud.code)}/trips/${encodeURIComponent(trip.id)}`, {
          method: 'DELETE'
        })
      );
      if (res) {
        tripState.activeTrip = null;
        closeSheet();
        renderAll();
        showToast('已取消出行');
      }
    });

    // Add Ad-hoc Item Sheet
    $('tripAddQtyMinus').addEventListener('click', () => {
      ui.tripAddQty = Math.max(1, ui.tripAddQty - 1);
      $('tripAddQtyVal').textContent = String(ui.tripAddQty);
    });
    $('tripAddQtyPlus').addEventListener('click', () => {
      ui.tripAddQty = Math.min(9999, ui.tripAddQty + 1);
      $('tripAddQtyVal').textContent = String(ui.tripAddQty);
    });
    $('tripAddNameInput').addEventListener('input', (e) => {
      renderInventorySuggestions(e.target.value, $('tripAddSuggestList'));
    });
    $('tripAddNameInput').addEventListener('focus', (e) => {
      renderInventorySuggestions(e.target.value, $('tripAddSuggestList'));
    });
    $('tripAddSuggestList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-suggest-name]');
      if (!btn) return;
      $('tripAddNameInput').value = btn.dataset.suggestName;
      $('tripAddNoteInput').value = btn.dataset.suggestNote || '';
      $('tripAddSuggestList').classList.add('hidden');
    });

    $('tripAddItemForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const trip = tripState.activeTrip;
      const rawName = $('tripAddNameInput').value.trim();
      if (!trip || !rawName) return;
      const parsed = parseBulkItems(rawName, ui.tripAddQty);
      const note = $('tripAddNoteInput').value.trim();
      const targetBoxId = $('tripAddTargetBoxSelect').value || '';
      const res = await runCloudWrite(() =>
        apiRequest(`spaces/${encodeURIComponent(cloud.code)}/trips/${encodeURIComponent(trip.id)}/items`, {
          method: 'POST',
          body: JSON.stringify({
            items: parsed.map((p) => ({ name: p.name, qty: p.qty, note, targetBoxId })),
            packImmediately: false
          })
        })
      );
      if (res) {
        closeSheet();
        applyTripDetailResponse(res);
        showToast('已添加到清单');
      }
    });

    // Pack Picker Sheet
    $('tripPackPickerForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const trip = tripState.activeTrip;
      const tripItemId = $('tripPackItemId').value;
      const sourceItemId = $('tripPackSourceSelect').value || '';
      const targetBoxId = $('tripPackTargetSelect').value || '';
      if (!trip || !tripItemId || !targetBoxId) return;
      closeSheet();
      await executePackTripItem(trip.id, tripItemId, sourceItemId, targetBoxId);
    });

    // Complete Trip & Restore Sheet
    $('tripRestoreList').addEventListener('change', updateTripCompleteButtonText);
    $('tripRestoreToggleAllBtn').addEventListener('click', () => {
      const boxes = Array.from(document.querySelectorAll('.trip-restore-checkbox'));
      const allChecked = boxes.every((c) => c.checked);
      boxes.forEach((c) => { c.checked = !allChecked; });
      updateTripCompleteButtonText();
    });
    $('confirmCompleteTripBtn').addEventListener('click', async () => {
      const restoreIds = Array.from(document.querySelectorAll('.trip-restore-checkbox'))
        .filter((c) => c.checked)
        .map((c) => c.value);
      await submitCompleteTrip(restoreIds);
    });
    $('completeWithoutRestoreBtn').addEventListener('click', async () => {
      await submitCompleteTrip([]);
    });

    // Hide autocomplete dropdown on outside click
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.trip-suggest-wrap')) {
        $('tripTplSuggestList').classList.add('hidden');
        $('tripAddSuggestList').classList.add('hidden');
      }
    });
  }

  async function deleteTripTemplateById(templateId) {
    const tpl = tripState.templates.find((t) => t.id === templateId);
    if (!(await confirmDialog(`确定删除模板「${tpl ? tpl.name : ''}」吗？`, { confirmText: '删除' }))) return;
    const res = await runCloudWrite(() =>
      apiRequest(`spaces/${encodeURIComponent(cloud.code)}/trips/templates/${encodeURIComponent(templateId)}`, {
        method: 'DELETE'
      })
    );
    if (res) {
      tripState.templates = tripState.templates.filter((t) => t.id !== templateId);
      renderTripSection();
      if (ui.activeSheet === 'tripTemplatesSheet') {
        renderTripTemplatesSheet();
      }
      showToast('已删除模板');
    }
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }

  bindEvents();
  bootApp();
})();
