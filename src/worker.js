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

const SHARE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PBKDF2_ITERATIONS = 100000;
const SESSION_TTL_MS = 90 * 24 * 60 * 60 * 1000;

function generateShareCode(length = 6) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += SHARE_ALPHABET[bytes[i] % SHARE_ALPHABET.length];
  }
  return out;
}

function bytesToBase64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function bytesToBase64Url(bytes) {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function bytesToHex(bytes) {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

async function sha256Hex(text) {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

async function hashPassword(password) {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return `pbkdf2$${PBKDF2_ITERATIONS}$${bytesToBase64(salt)}$${bytesToBase64(new Uint8Array(bits))}`;
}

async function verifyPassword(password, storedHash) {
  try {
    const parts = String(storedHash || '').split('$');
    if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
    const iterations = Number(parts[1]);
    if (!Number.isFinite(iterations) || iterations < 1000 || iterations > PBKDF2_ITERATIONS) return false;
    const salt = base64ToBytes(parts[2]);
    const expected = base64ToBytes(parts[3]);
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(password),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
      keyMaterial,
      expected.length * 8
    );
    const actual = new Uint8Array(bits);
    if (actual.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < actual.length; i++) {
      diff |= actual[i] ^ expected[i];
    }
    return diff === 0;
  } catch {
    return false;
  }
}

function generateSessionToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

function extractBearerToken(request) {
  const auth = request.headers.get('authorization') || '';
  const m = auth.match(/^Bearer\s+([A-Za-z0-9\-_]+)$/i);
  return m ? m[1] : '';
}

async function getAuthUser(request, db) {
  const token = extractBearerToken(request);
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const row = await db
    .prepare(
      `SELECT u.id, u.username, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`
    )
    .bind(tokenHash)
    .first();
  if (!row) return null;
  if (Number(row.expires_at) <= Date.now()) {
    await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
    return null;
  }
  return { id: row.id, username: row.username };
}

async function createSession(db, userId, now) {
  const token = generateSessionToken();
  const tokenHash = await sha256Hex(token);
  const expiresAt = now + SESSION_TTL_MS;
  await db.batch([
    db.prepare('DELETE FROM sessions WHERE user_id = ? AND expires_at <= ?').bind(userId, now),
    db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
      .bind(tokenHash, userId, now, expiresAt)
  ]);
  return token;
}

function validateUsername(raw) {
  const username = String(raw || '').trim();
  if (username.length < 2 || username.length > 24) {
    return { error: '用户名长度需为 2~24 个字符' };
  }
  if (!/^[a-zA-Z0-9_\-\u4e00-\u9fa5]+$/.test(username)) {
    return { error: '用户名仅支持中文、字母、数字、下划线和短横线' };
  }
  return { username, usernameLower: username.toLowerCase() };
}

function validatePassword(raw) {
  const password = String(raw || '');
  if (password.length < 4 || password.length > 64) {
    return { error: '密码长度需为 4~64 位' };
  }
  return { password };
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

async function readJsonBody(request, maxBytes = 1024 * 1024) {
  const contentLength = Number(request.headers.get('content-length') || '0');
  if (contentLength > maxBytes) {
    throw Object.assign(new Error('请求体过大'), { status: 413 });
  }
  const text = await request.text();
  if (text.length > maxBytes) {
    throw Object.assign(new Error('请求体过大'), { status: 413 });
  }
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw Object.assign(new Error('JSON 格式无效'), { status: 400 });
  }
}

function safeJsonParse(raw, fallback) {
  try {
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

async function allocateUniqueShareCode(db) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = generateShareCode(6);
    const exists = await db.prepare('SELECT id FROM spaces WHERE code = ?').bind(candidate).first();
    if (!exists) return candidate;
  }
  return generateShareCode(8);
}

async function findSpaceByCode(db, rawCode) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code || !/^[A-Z0-9]{4,12}$/.test(code)) return null;
  return await db
    .prepare(
      `SELECT s.id, s.code, s.name, s.rooms_json, s.is_sample, s.owner_user_id, s.share_enabled, s.created_at, s.updated_at,
              u.username AS owner_username
       FROM spaces s
       LEFT JOIN users u ON u.id = s.owner_user_id
       WHERE s.code = ?`
    )
    .bind(code)
    .first();
}

async function getSpaceMembership(db, userId, spaceId) {
  if (!userId || !spaceId) return null;
  return await db
    .prepare('SELECT role FROM space_members WHERE user_id = ? AND space_id = ?')
    .bind(userId, spaceId)
    .first();
}

function isSpaceOwner(spaceRow, authUser, membership) {
  if (!spaceRow.owner_user_id) return true;
  if (!authUser) return false;
  if (spaceRow.owner_user_id === authUser.id) return true;
  return Boolean(membership && membership.role === 'owner');
}

function canAccessSpace(spaceRow, authUser, membership) {
  if (membership) return true;
  if (spaceRow.owner_user_id && authUser && spaceRow.owner_user_id === authUser.id) return true;
  return spaceRow.share_enabled === null || spaceRow.share_enabled === undefined || Number(spaceRow.share_enabled) !== 0;
}

async function listUserSpaces(db, userId) {
  const res = await db
    .prepare(
      `SELECT s.id, s.code, s.name, s.is_sample, s.owner_user_id, s.share_enabled, s.updated_at,
              sm.role,
              u.username AS owner_username,
              (SELECT COUNT(*) FROM boxes b WHERE b.space_id = s.id) AS box_count,
              (SELECT COUNT(*) FROM items i WHERE i.space_id = s.id) AS item_count
       FROM space_members sm
       JOIN spaces s ON s.id = sm.space_id
       LEFT JOIN users u ON u.id = s.owner_user_id
       WHERE sm.user_id = ?
       ORDER BY CASE WHEN sm.role = 'owner' THEN 0 ELSE 1 END, s.updated_at DESC`
    )
    .bind(userId)
    .all();

  return (res.results || []).map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    role: row.role || 'editor',
    ownerUsername: row.owner_username || '',
    shareEnabled: row.share_enabled === null || row.share_enabled === undefined ? true : Boolean(row.share_enabled),
    isSample: Boolean(row.is_sample),
    boxCount: Number(row.box_count) || 0,
    itemCount: Number(row.item_count) || 0,
    updatedAt: Number(row.updated_at) || Date.now()
  }));
}

async function loadSpaceBundle(db, spaceRow, authUser = null, membership = null) {
  const [boxesRes, itemsRes] = await db.batch([
    db.prepare('SELECT id, code, name, container_type, room_id, status, tags_json, note, created_at, updated_at FROM boxes WHERE space_id = ?').bind(spaceRow.id),
    db.prepare('SELECT id, box_id, name, qty, note, unpacked, created_at FROM items WHERE space_id = ?').bind(spaceRow.id)
  ]);

  const rooms = safeJsonParse(spaceRow.rooms_json, DEFAULT_ROOMS);
  const boxes = (boxesRes.results || []).map((b) => ({
    id: b.id,
    code: b.code,
    name: b.name || '',
    containerType: b.container_type || 'box',
    roomId: b.room_id || '',
    status: b.status || 'active',
    tags: safeJsonParse(b.tags_json, []),
    note: b.note || '',
    createdAt: Number(b.created_at) || Date.now(),
    updatedAt: Number(b.updated_at) || Date.now()
  }));
  const items = (itemsRes.results || []).map((it) => ({
    id: it.id,
    boxId: it.box_id,
    name: it.name,
    qty: Math.max(1, Number(it.qty) || 1),
    note: it.note || '',
    unpacked: Boolean(it.unpacked),
    createdAt: Number(it.created_at) || Date.now()
  }));

  const owner = isSpaceOwner(spaceRow, authUser, membership);
  const shareEnabled = spaceRow.share_enabled === null || spaceRow.share_enabled === undefined
    ? true
    : Boolean(spaceRow.share_enabled);

  return {
    space: {
      id: spaceRow.id,
      code: spaceRow.code,
      name: spaceRow.name,
      isSample: Boolean(spaceRow.is_sample),
      shareEnabled,
      ownerUsername: spaceRow.owner_username || '',
      hasOwner: Boolean(spaceRow.owner_user_id),
      isOwner: owner,
      role: membership ? membership.role : (owner && spaceRow.owner_user_id ? 'owner' : 'guest'),
      updatedAt: Number(spaceRow.updated_at) || Date.now()
    },
    rooms: Array.isArray(rooms) && rooms.length ? rooms : DEFAULT_ROOMS,
    boxes,
    items
  };
}

async function createNewSpaceInDb(db, { name, rooms, boxes, items, isSample, ownerUserId, now }) {
  const spaceId = crypto.randomUUID();
  const shareCode = await allocateUniqueShareCode(db);
  const spaceName = String(name || 'Stash').trim().slice(0, 32) || 'Stash';
  const finalRooms = Array.isArray(rooms) && rooms.length ? rooms : DEFAULT_ROOMS;
  const sampleFlag = isSample ? 1 : 0;

  const stmts = [
    db.prepare(
      'INSERT INTO spaces (id, code, name, rooms_json, is_sample, owner_user_id, share_enabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)'
    ).bind(spaceId, shareCode, spaceName, JSON.stringify(finalRooms), sampleFlag, ownerUserId || null, now, now)
  ];

  if (ownerUserId) {
    stmts.push(
      db.prepare('INSERT OR IGNORE INTO space_members (user_id, space_id, role, joined_at) VALUES (?, ?, ?, ?)')
        .bind(ownerUserId, spaceId, 'owner', now)
    );
  }

  if (Array.isArray(boxes) && boxes.length > 0) {
    const validBoxIds = new Set();
    for (const b of boxes) {
      if (!b || !b.id) continue;
      const bid = String(b.id);
      validBoxIds.add(bid);
      stmts.push(
        db.prepare(
          'INSERT INTO boxes (id, space_id, code, name, container_type, room_id, status, tags_json, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        ).bind(
          bid,
          spaceId,
          String(b.code || '01').slice(0, 24),
          String(b.name || '').slice(0, 64),
          String(b.containerType || 'box').slice(0, 24),
          String(b.roomId || ''),
          String(b.status || 'active'),
          JSON.stringify(Array.isArray(b.tags) ? b.tags : []),
          String(b.note || '').slice(0, 200),
          Number(b.createdAt) || now,
          Number(b.updatedAt) || now
        )
      );
    }
    for (const it of Array.isArray(items) ? items : []) {
      if (!it || !it.id || !it.boxId || !it.name || !validBoxIds.has(String(it.boxId))) continue;
      stmts.push(
        db.prepare(
          'INSERT INTO items (id, space_id, box_id, name, qty, note, unpacked, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        ).bind(
          String(it.id),
          spaceId,
          String(it.boxId),
          String(it.name).slice(0, 120),
          Math.max(1, Math.min(9999, Number(it.qty) || 1)),
          String(it.note || '').slice(0, 200),
          it.unpacked ? 1 : 0,
          Number(it.createdAt) || now
        )
      );
    }
  }

  await db.batch(stmts);
  return await findSpaceByCode(db, shareCode);
}

function buildReplaceStatements(db, spaceId, payload, now) {
  const rooms = Array.isArray(payload.rooms) && payload.rooms.length ? payload.rooms : DEFAULT_ROOMS;
  const boxes = Array.isArray(payload.boxes) ? payload.boxes : [];
  const items = Array.isArray(payload.items) ? payload.items : [];
  const isSample = payload.isSample ? 1 : 0;

  const stmts = [
    db.prepare('DELETE FROM items WHERE space_id = ?').bind(spaceId),
    db.prepare('DELETE FROM boxes WHERE space_id = ?').bind(spaceId),
    db.prepare('UPDATE spaces SET rooms_json = ?, is_sample = ?, updated_at = ? WHERE id = ?')
      .bind(JSON.stringify(rooms), isSample, now, spaceId)
  ];

  const validBoxIds = new Set();
  for (const b of boxes) {
    if (!b || !b.id) continue;
    const bid = String(b.id);
    validBoxIds.add(bid);
    stmts.push(
      db.prepare(
        'INSERT INTO boxes (id, space_id, code, name, container_type, room_id, status, tags_json, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).bind(
        bid,
        spaceId,
        String(b.code || '01').slice(0, 24),
        String(b.name || '').slice(0, 64),
        String(b.containerType || 'box').slice(0, 24),
        String(b.roomId || ''),
        String(b.status || 'active'),
        JSON.stringify(Array.isArray(b.tags) ? b.tags : []),
        String(b.note || '').slice(0, 200),
        Number(b.createdAt) || now,
        Number(b.updatedAt) || now
      )
    );
  }

  for (const it of items) {
    if (!it || !it.id || !it.boxId || !it.name) continue;
    if (!validBoxIds.has(String(it.boxId))) continue;
    stmts.push(
      db.prepare(
        'INSERT INTO items (id, space_id, box_id, name, qty, note, unpacked, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      ).bind(
        String(it.id),
        spaceId,
        String(it.boxId),
        String(it.name).slice(0, 120),
        Math.max(1, Math.min(9999, Number(it.qty) || 1)),
        String(it.note || '').slice(0, 200),
        it.unpacked ? 1 : 0,
        Number(it.createdAt) || now
      )
    );
  }

  return stmts;
}

export async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();
  const db = env.DB;

  if (path === '/api/health' && method === 'GET') {
    await db.prepare('SELECT 1 AS ok').first();
    return jsonResponse({ ok: true, service: 'stash', timestamp: Date.now() });
  }

  // ==================== Auth Endpoints ====================

  if (path === '/api/auth/register' && method === 'POST') {
    const body = await readJsonBody(request);
    const uCheck = validateUsername(body.username);
    if (uCheck.error) return jsonResponse({ ok: false, error: uCheck.error }, 400);
    const pCheck = validatePassword(body.password);
    if (pCheck.error) return jsonResponse({ ok: false, error: pCheck.error }, 400);

    const existing = await db
      .prepare('SELECT id FROM users WHERE username_lower = ?')
      .bind(uCheck.usernameLower)
      .first();
    if (existing) {
      return jsonResponse({ ok: false, error: '该用户名已被注册，请换一个或直接登录' }, 409);
    }

    const now = Date.now();
    const userId = crypto.randomUUID();
    const passwordHash = await hashPassword(pCheck.password);

    await db
      .prepare('INSERT INTO users (id, username, username_lower, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(userId, uCheck.username, uCheck.usernameLower, passwordHash, now, now)
      .run();

    const token = await createSession(db, userId, now);
    const authUser = { id: userId, username: uCheck.username };

    let activeSpaceRow = null;
    const claimCode = String(body.claimSpaceCode || '').trim().toUpperCase();
    if (claimCode) {
      const candidate = await findSpaceByCode(db, claimCode);
      if (candidate) {
        if (!candidate.owner_user_id) {
          await db.batch([
            db.prepare('UPDATE spaces SET owner_user_id = ?, updated_at = ? WHERE id = ?').bind(userId, now, candidate.id),
            db.prepare('INSERT OR IGNORE INTO space_members (user_id, space_id, role, joined_at) VALUES (?, ?, ?, ?)')
              .bind(userId, candidate.id, 'owner', now)
          ]);
          activeSpaceRow = await findSpaceByCode(db, candidate.code);
        } else if (canAccessSpace(candidate, authUser, null)) {
          await db
            .prepare('INSERT OR IGNORE INTO space_members (user_id, space_id, role, joined_at) VALUES (?, ?, ?, ?)')
            .bind(userId, candidate.id, 'editor', now)
            .run();
          activeSpaceRow = candidate;
        }
      }
    }

    if (!activeSpaceRow) {
      const init = body.initialSpace && typeof body.initialSpace === 'object' ? body.initialSpace : {};
      activeSpaceRow = await createNewSpaceInDb(db, {
        name: init.name || `${uCheck.username} 的收纳`,
        rooms: init.rooms,
        boxes: init.boxes,
        items: init.items,
        isSample: init.isSample,
        ownerUserId: userId,
        now
      });
    }

    const membership = await getSpaceMembership(db, userId, activeSpaceRow.id);
    const activeBundle = await loadSpaceBundle(db, activeSpaceRow, authUser, membership);
    const spaces = await listUserSpaces(db, userId);

    return jsonResponse({ ok: true, token, user: authUser, spaces, activeBundle }, 201);
  }

  if (path === '/api/auth/login' && method === 'POST') {
    const body = await readJsonBody(request);
    const username = String(body.username || '').trim();
    const password = String(body.password || '');
    if (!username || !password) {
      return jsonResponse({ ok: false, error: '请输入用户名和密码' }, 400);
    }

    const userRow = await db
      .prepare('SELECT id, username, password_hash FROM users WHERE username_lower = ?')
      .bind(username.toLowerCase())
      .first();
    if (!userRow) {
      return jsonResponse({ ok: false, error: '用户名或密码错误' }, 401);
    }

    const valid = await verifyPassword(password, userRow.password_hash);
    if (!valid) {
      return jsonResponse({ ok: false, error: '用户名或密码错误' }, 401);
    }

    const now = Date.now();
    const token = await createSession(db, userRow.id, now);
    const authUser = { id: userRow.id, username: userRow.username };

    // Optional: if user was viewing a shared/unowned space before logging in and passed attachSpaceCode
    const attachCode = String(body.attachSpaceCode || '').trim().toUpperCase();
    if (attachCode) {
      const candidate = await findSpaceByCode(db, attachCode);
      if (candidate && canAccessSpace(candidate, authUser, null)) {
        const existingMember = await getSpaceMembership(db, userRow.id, candidate.id);
        if (!existingMember) {
          if (!candidate.owner_user_id && !candidate.is_sample) {
            await db.batch([
              db.prepare('UPDATE spaces SET owner_user_id = ?, updated_at = ? WHERE id = ?').bind(userRow.id, now, candidate.id),
              db.prepare('INSERT OR IGNORE INTO space_members (user_id, space_id, role, joined_at) VALUES (?, ?, ?, ?)')
                .bind(userRow.id, candidate.id, 'owner', now)
            ]);
          } else if (candidate.owner_user_id) {
            await db
              .prepare('INSERT OR IGNORE INTO space_members (user_id, space_id, role, joined_at) VALUES (?, ?, ?, ?)')
              .bind(userRow.id, candidate.id, 'editor', now)
              .run();
          }
        }
      }
    }

    let spaces = await listUserSpaces(db, userRow.id);
    if (spaces.length === 0) {
      await createNewSpaceInDb(db, {
        name: `${userRow.username} 的收纳`,
        rooms: DEFAULT_ROOMS,
        boxes: [],
        items: [],
        isSample: false,
        ownerUserId: userRow.id,
        now
      });
      spaces = await listUserSpaces(db, userRow.id);
    }

    const firstRow = await findSpaceByCode(db, spaces[0].code);
    const membership = await getSpaceMembership(db, userRow.id, firstRow.id);
    const activeBundle = await loadSpaceBundle(db, firstRow, authUser, membership);

    return jsonResponse({ ok: true, token, user: authUser, spaces, activeBundle });
  }

  if (path === '/api/auth/me' && method === 'GET') {
    const authUser = await getAuthUser(request, db);
    if (!authUser) {
      return jsonResponse({ ok: false, error: '未登录或登录已过期' }, 401);
    }
    const spaces = await listUserSpaces(db, authUser.id);
    return jsonResponse({ ok: true, user: authUser, spaces });
  }

  if (path === '/api/auth/logout' && method === 'POST') {
    const token = extractBearerToken(request);
    if (token) {
      const tokenHash = await sha256Hex(token);
      await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
    }
    return jsonResponse({ ok: true });
  }

  if (path === '/api/auth/password' && method === 'POST') {
    const authUser = await getAuthUser(request, db);
    if (!authUser) return jsonResponse({ ok: false, error: '请先登录' }, 401);
    const body = await readJsonBody(request);
    const pCheck = validatePassword(body.newPassword);
    if (pCheck.error) return jsonResponse({ ok: false, error: pCheck.error }, 400);

    const userRow = await db.prepare('SELECT password_hash FROM users WHERE id = ?').bind(authUser.id).first();
    const ok = await verifyPassword(String(body.currentPassword || ''), userRow.password_hash);
    if (!ok) return jsonResponse({ ok: false, error: '当前密码不正确' }, 400);

    const nextHash = await hashPassword(pCheck.password);
    await db
      .prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
      .bind(nextHash, Date.now(), authUser.id)
      .run();
    return jsonResponse({ ok: true });
  }

  // ==================== Spaces Endpoints ====================

  const authUser = await getAuthUser(request, db);

  if (path === '/api/spaces' && method === 'POST') {
    const body = await readJsonBody(request);
    const now = Date.now();
    const created = await createNewSpaceInDb(db, {
      name: body.name || (authUser ? `${authUser.username} 的收纳` : 'Stash'),
      rooms: body.rooms,
      boxes: body.boxes,
      items: body.items,
      isSample: body.isSample,
      ownerUserId: authUser ? authUser.id : null,
      now
    });
    const membership = authUser ? await getSpaceMembership(db, authUser.id, created.id) : null;
    const bundle = await loadSpaceBundle(db, created, authUser, membership);
    const extra = authUser ? { spaces: await listUserSpaces(db, authUser.id) } : {};
    return jsonResponse({ ok: true, ...bundle, ...extra }, 201);
  }

  const spaceMatch = path.match(/^\/api\/spaces\/([A-Za-z0-9]+)(?:\/(.*))?$/);
  if (!spaceMatch) {
    return jsonResponse({ ok: false, error: '接口不存在' }, 404);
  }

  const rawCode = spaceMatch[1];
  const subPath = spaceMatch[2] || '';
  const spaceRow = await findSpaceByCode(db, rawCode);
  if (!spaceRow) {
    return jsonResponse({ ok: false, error: '同步码对应的收纳空间不存在' }, 404);
  }

  const membership = authUser ? await getSpaceMembership(db, authUser.id, spaceRow.id) : null;
  if (!canAccessSpace(spaceRow, authUser, membership)) {
    return jsonResponse({ ok: false, error: '该空间已关闭对外共享，请登录对应账号后访问' }, 403);
  }

  if (subPath === '' && method === 'GET') {
    const bundle = await loadSpaceBundle(db, spaceRow, authUser, membership);
    return jsonResponse({ ok: true, ...bundle });
  }

  if (subPath === 'join' && method === 'POST') {
    if (!authUser) {
      return jsonResponse({ ok: false, error: '请先登录后再将共享空间加入账号' }, 401);
    }
    const now = Date.now();
    let nextMembership = membership;
    if (!nextMembership) {
      if (!spaceRow.owner_user_id) {
        await db.batch([
          db.prepare('UPDATE spaces SET owner_user_id = ?, updated_at = ? WHERE id = ?').bind(authUser.id, now, spaceRow.id),
          db.prepare('INSERT OR IGNORE INTO space_members (user_id, space_id, role, joined_at) VALUES (?, ?, ?, ?)')
            .bind(authUser.id, spaceRow.id, 'owner', now)
        ]);
        nextMembership = { role: 'owner' };
      } else {
        await db
          .prepare('INSERT OR IGNORE INTO space_members (user_id, space_id, role, joined_at) VALUES (?, ?, ?, ?)')
          .bind(authUser.id, spaceRow.id, 'editor', now)
          .run();
        nextMembership = { role: 'editor' };
      }
    }
    const refreshed = await findSpaceByCode(db, spaceRow.code);
    const bundle = await loadSpaceBundle(db, refreshed, authUser, nextMembership);
    const spaces = await listUserSpaces(db, authUser.id);
    return jsonResponse({ ok: true, ...bundle, spaces });
  }

  if (subPath === 'leave' && method === 'POST') {
    if (!authUser) {
      return jsonResponse({ ok: false, error: '请先登录' }, 401);
    }
    if (isSpaceOwner(spaceRow, authUser, membership)) {
      return jsonResponse({ ok: false, error: '你是该空间的拥有者，无法直接退出' }, 400);
    }
    await db
      .prepare('DELETE FROM space_members WHERE user_id = ? AND space_id = ?')
      .bind(authUser.id, spaceRow.id)
      .run();
    const spaces = await listUserSpaces(db, authUser.id);
    return jsonResponse({ ok: true, spaces });
  }

  if (subPath === 'share' && method === 'PATCH') {
    if (!isSpaceOwner(spaceRow, authUser, membership)) {
      return jsonResponse({ ok: false, error: '仅空间拥有者可修改共享设置' }, 403);
    }
    const body = await readJsonBody(request);
    const now = Date.now();
    let nextCode = spaceRow.code;
    let nextShareEnabled = spaceRow.share_enabled === null || spaceRow.share_enabled === undefined
      ? 1
      : Number(spaceRow.share_enabled);

    if (typeof body.shareEnabled === 'boolean') {
      nextShareEnabled = body.shareEnabled ? 1 : 0;
    }
    if (body.rotateCode === true) {
      nextCode = await allocateUniqueShareCode(db);
    }

    await db
      .prepare('UPDATE spaces SET code = ?, share_enabled = ?, updated_at = ? WHERE id = ?')
      .bind(nextCode, nextShareEnabled, now, spaceRow.id)
      .run();

    const spaces = authUser ? await listUserSpaces(db, authUser.id) : undefined;
    return jsonResponse({
      ok: true,
      code: nextCode,
      shareEnabled: Boolean(nextShareEnabled),
      updatedAt: now,
      ...(spaces ? { spaces } : {})
    });
  }

  if (subPath === '' && method === 'PATCH') {
    const body = await readJsonBody(request);
    const name = String(body.name || '').trim().slice(0, 32);
    if (!name) return jsonResponse({ ok: false, error: '空间名称不能为空' }, 400);
    const now = Date.now();
    await db.prepare('UPDATE spaces SET name = ?, updated_at = ? WHERE id = ?').bind(name, now, spaceRow.id).run();
    const spaces = authUser ? await listUserSpaces(db, authUser.id) : undefined;
    return jsonResponse({ ok: true, name, updatedAt: now, ...(spaces ? { spaces } : {}) });
  }

  if (subPath === 'state' && method === 'PUT') {
    const body = await readJsonBody(request);
    const now = Date.now();
    const stmts = buildReplaceStatements(db, spaceRow.id, body, now);
    await db.batch(stmts);
    const refreshed = await findSpaceByCode(db, spaceRow.code);
    const bundle = await loadSpaceBundle(db, refreshed, authUser, membership);
    return jsonResponse({ ok: true, ...bundle });
  }

  if (subPath === 'rooms' && method === 'PUT') {
    const body = await readJsonBody(request);
    if (!Array.isArray(body.rooms) || body.rooms.length === 0) {
      return jsonResponse({ ok: false, error: '区域列表不能为空' }, 400);
    }
    const now = Date.now();
    await db
      .prepare('UPDATE spaces SET rooms_json = ?, updated_at = ? WHERE id = ?')
      .bind(JSON.stringify(body.rooms), now, spaceRow.id)
      .run();
    return jsonResponse({ ok: true, updatedAt: now });
  }

  const boxMatch = subPath.match(/^boxes\/([^/]+)$/);
  if (boxMatch) {
    const boxId = decodeURIComponent(boxMatch[1]);
    const now = Date.now();

    if (method === 'PUT') {
      const b = await readJsonBody(request);
      const stmts = [
        db.prepare(
          `INSERT INTO boxes (id, space_id, code, name, container_type, room_id, status, tags_json, note, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             code = excluded.code,
             name = excluded.name,
             container_type = excluded.container_type,
             room_id = excluded.room_id,
             status = excluded.status,
             tags_json = excluded.tags_json,
             note = excluded.note,
             updated_at = excluded.updated_at
           WHERE boxes.space_id = excluded.space_id`
        ).bind(
          boxId,
          spaceRow.id,
          String(b.code || '01').slice(0, 24),
          String(b.name || '').slice(0, 64),
          String(b.containerType || 'box').slice(0, 24),
          String(b.roomId || ''),
          String(b.status || 'active'),
          JSON.stringify(Array.isArray(b.tags) ? b.tags : []),
          String(b.note || '').slice(0, 200),
          Number(b.createdAt) || now,
          Number(b.updatedAt) || now
        ),
        db.prepare('UPDATE spaces SET is_sample = 0, updated_at = ? WHERE id = ?').bind(now, spaceRow.id)
      ];

      if (Array.isArray(b.initialItems)) {
        for (const it of b.initialItems) {
          if (!it || !it.id || !it.name) continue;
          stmts.push(
            db.prepare(
              'INSERT OR REPLACE INTO items (id, space_id, box_id, name, qty, note, unpacked, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
            ).bind(
              String(it.id),
              spaceRow.id,
              boxId,
              String(it.name).slice(0, 120),
              Math.max(1, Math.min(9999, Number(it.qty) || 1)),
              String(it.note || '').slice(0, 200),
              it.unpacked ? 1 : 0,
              Number(it.createdAt) || now
            )
          );
        }
      }

      await db.batch(stmts);
      return jsonResponse({ ok: true, updatedAt: now });
    }

    if (method === 'DELETE') {
      await db.batch([
        db.prepare('DELETE FROM items WHERE space_id = ? AND box_id = ?').bind(spaceRow.id, boxId),
        db.prepare('DELETE FROM boxes WHERE space_id = ? AND id = ?').bind(spaceRow.id, boxId),
        db.prepare('UPDATE spaces SET updated_at = ? WHERE id = ?').bind(now, spaceRow.id)
      ]);
      return jsonResponse({ ok: true, updatedAt: now });
    }
  }

  if (subPath === 'items/batch' && method === 'POST') {
    const body = await readJsonBody(request);
    const items = Array.isArray(body.items) ? body.items : [];
    const now = Date.now();
    const stmts = [
      db.prepare('UPDATE spaces SET is_sample = 0, updated_at = ? WHERE id = ?').bind(now, spaceRow.id)
    ];
    const touchedBoxes = new Set();
    for (const it of items) {
      if (!it || !it.id || !it.boxId || !it.name) continue;
      touchedBoxes.add(String(it.boxId));
      stmts.push(
        db.prepare(
          'INSERT OR REPLACE INTO items (id, space_id, box_id, name, qty, note, unpacked, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        ).bind(
          String(it.id),
          spaceRow.id,
          String(it.boxId),
          String(it.name).slice(0, 120),
          Math.max(1, Math.min(9999, Number(it.qty) || 1)),
          String(it.note || '').slice(0, 200),
          it.unpacked ? 1 : 0,
          Number(it.createdAt) || now
        )
      );
    }
    for (const bid of touchedBoxes) {
      stmts.push(db.prepare('UPDATE boxes SET updated_at = ? WHERE space_id = ? AND id = ?').bind(now, spaceRow.id, bid));
    }
    await db.batch(stmts);
    return jsonResponse({ ok: true, updatedAt: now });
  }

  const itemMatch = subPath.match(/^items\/([^/]+)$/);
  if (itemMatch) {
    const itemId = decodeURIComponent(itemMatch[1]);
    const now = Date.now();

    if (method === 'PUT') {
      const it = await readJsonBody(request);
      if (!it.boxId || !it.name) {
        return jsonResponse({ ok: false, error: '物品缺少 boxId 或 name' }, 400);
      }
      await db.batch([
        db.prepare(
          `INSERT INTO items (id, space_id, box_id, name, qty, note, unpacked, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             box_id = excluded.box_id,
             name = excluded.name,
             qty = excluded.qty,
             note = excluded.note,
             unpacked = excluded.unpacked
           WHERE items.space_id = excluded.space_id`
        ).bind(
          itemId,
          spaceRow.id,
          String(it.boxId),
          String(it.name).slice(0, 120),
          Math.max(1, Math.min(9999, Number(it.qty) || 1)),
          String(it.note || '').slice(0, 200),
          it.unpacked ? 1 : 0,
          Number(it.createdAt) || now
        ),
        db.prepare('UPDATE boxes SET updated_at = ? WHERE space_id = ? AND id = ?').bind(now, spaceRow.id, String(it.boxId)),
        db.prepare('UPDATE spaces SET is_sample = 0, updated_at = ? WHERE id = ?').bind(now, spaceRow.id)
      ]);
      return jsonResponse({ ok: true, updatedAt: now });
    }

    if (method === 'DELETE') {
      await db.batch([
        db.prepare('DELETE FROM items WHERE space_id = ? AND id = ?').bind(spaceRow.id, itemId),
        db.prepare('UPDATE spaces SET updated_at = ? WHERE id = ?').bind(now, spaceRow.id)
      ]);
      return jsonResponse({ ok: true, updatedAt: now });
    }
  }

  return jsonResponse({ ok: false, error: '不支持的接口路径或方法' }, 405);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      try {
        return await handleApi(request, env);
      } catch (err) {
        const status = err && err.status ? err.status : 500;
        console.error(JSON.stringify({ event: 'api_error', path: url.pathname, method: request.method, status, message: err.message }));
        return jsonResponse({ ok: false, error: err.message || '服务端异常' }, status);
      }
    }
    return env.ASSETS.fetch(request);
  }
};
