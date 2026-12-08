const DEFAULT_ROOMS = [
  { id: 'room_living', name: '客厅', emoji: '🛋️' },
  { id: 'room_master', name: '主卧', emoji: '🛏️' },
  { id: 'room_second', name: '次卧', emoji: '🪴' },
  { id: 'room_kitchen', name: '厨房', emoji: '🍳' },
  { id: 'room_bath', name: '卫生间', emoji: '🧴' },
  { id: 'room_study', name: '书房', emoji: '💻' },
  { id: 'room_balcony', name: '阳台', emoji: '🧺' },
  { id: 'room_entry', name: '玄关/储物', emoji: '📦' }
];

const SHARE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateShareCode(length = 6) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += SHARE_ALPHABET[bytes[i] % SHARE_ALPHABET.length];
  }
  return out;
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

async function findSpaceByCode(db, rawCode) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code || !/^[A-Z0-9]{4,12}$/.test(code)) return null;
  return await db
    .prepare('SELECT id, code, name, rooms_json, is_sample, created_at, updated_at FROM spaces WHERE code = ?')
    .bind(code)
    .first();
}

async function loadSpaceBundle(db, spaceRow) {
  const [boxesRes, itemsRes] = await db.batch([
    db.prepare('SELECT id, code, name, room_id, status, tags_json, note, created_at, updated_at FROM boxes WHERE space_id = ?').bind(spaceRow.id),
    db.prepare('SELECT id, box_id, name, qty, note, unpacked, created_at FROM items WHERE space_id = ?').bind(spaceRow.id)
  ]);

  const rooms = safeJsonParse(spaceRow.rooms_json, DEFAULT_ROOMS);
  const boxes = (boxesRes.results || []).map((b) => ({
    id: b.id,
    code: b.code,
    name: b.name || '',
    roomId: b.room_id || '',
    status: b.status || 'packing',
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

  return {
    space: {
      id: spaceRow.id,
      code: spaceRow.code,
      name: spaceRow.name,
      isSample: Boolean(spaceRow.is_sample),
      updatedAt: Number(spaceRow.updated_at) || Date.now()
    },
    rooms: Array.isArray(rooms) && rooms.length ? rooms : DEFAULT_ROOMS,
    boxes,
    items
  };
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
        'INSERT INTO boxes (id, space_id, code, name, room_id, status, tags_json, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).bind(
        bid,
        spaceId,
        String(b.code || '01').slice(0, 24),
        String(b.name || '').slice(0, 64),
        String(b.roomId || ''),
        String(b.status || 'packing'),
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

async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();
  const db = env.DB;

  // Health check
  if (path === '/api/health' && method === 'GET') {
    await db.prepare('SELECT 1 AS ok').first();
    return jsonResponse({ ok: true, service: 'moving-inventory', timestamp: Date.now() });
  }

  // POST /api/spaces -> create a new cloud space
  if (path === '/api/spaces' && method === 'POST') {
    const body = await readJsonBody(request);
    const now = Date.now();
    const spaceId = crypto.randomUUID();
    const spaceName = String(body.name || '我的搬家清单').trim().slice(0, 32) || '我的搬家清单';
    const rooms = Array.isArray(body.rooms) && body.rooms.length ? body.rooms : DEFAULT_ROOMS;
    const isSample = body.isSample ? 1 : 0;

    let shareCode = '';
    for (let attempt = 0; attempt < 8; attempt++) {
      const candidate = generateShareCode(6);
      const exists = await db.prepare('SELECT id FROM spaces WHERE code = ?').bind(candidate).first();
      if (!exists) {
        shareCode = candidate;
        break;
      }
    }
    if (!shareCode) {
      shareCode = generateShareCode(8);
    }

    const stmts = [
      db.prepare(
        'INSERT INTO spaces (id, code, name, rooms_json, is_sample, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).bind(spaceId, shareCode, spaceName, JSON.stringify(rooms), isSample, now, now)
    ];

    if (Array.isArray(body.boxes) && body.boxes.length > 0) {
      const validBoxIds = new Set();
      for (const b of body.boxes) {
        if (!b || !b.id) continue;
        const bid = String(b.id);
        validBoxIds.add(bid);
        stmts.push(
          db.prepare(
            'INSERT INTO boxes (id, space_id, code, name, room_id, status, tags_json, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
          ).bind(
            bid,
            spaceId,
            String(b.code || '01').slice(0, 24),
            String(b.name || '').slice(0, 64),
            String(b.roomId || ''),
            String(b.status || 'packing'),
            JSON.stringify(Array.isArray(b.tags) ? b.tags : []),
            String(b.note || '').slice(0, 200),
            Number(b.createdAt) || now,
            Number(b.updatedAt) || now
          )
        );
      }
      for (const it of Array.isArray(body.items) ? body.items : []) {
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
    const created = await findSpaceByCode(db, shareCode);
    const bundle = await loadSpaceBundle(db, created);
    return jsonResponse({ ok: true, ...bundle }, 201);
  }

  // Space-scoped routes: /api/spaces/:code/...
  const spaceMatch = path.match(/^\/api\/spaces\/([A-Za-z0-9]+)(?:\/(.*))?$/);
  if (!spaceMatch) {
    return jsonResponse({ ok: false, error: '接口不存在' }, 404);
  }

  const rawCode = spaceMatch[1];
  const subPath = spaceMatch[2] || '';
  const spaceRow = await findSpaceByCode(db, rawCode);
  if (!spaceRow) {
    return jsonResponse({ ok: false, error: '同步码对应的搬家空间不存在' }, 404);
  }

  // GET /api/spaces/:code
  if (subPath === '' && method === 'GET') {
    const bundle = await loadSpaceBundle(db, spaceRow);
    return jsonResponse({ ok: true, ...bundle });
  }

  // PATCH /api/spaces/:code (rename space)
  if (subPath === '' && method === 'PATCH') {
    const body = await readJsonBody(request);
    const name = String(body.name || '').trim().slice(0, 32);
    if (!name) return jsonResponse({ ok: false, error: '空间名称不能为空' }, 400);
    const now = Date.now();
    await db.prepare('UPDATE spaces SET name = ?, updated_at = ? WHERE id = ?').bind(name, now, spaceRow.id).run();
    return jsonResponse({ ok: true, name, updatedAt: now });
  }

  // PUT /api/spaces/:code/state (full replace: import / clear / load sample)
  if (subPath === 'state' && method === 'PUT') {
    const body = await readJsonBody(request);
    const now = Date.now();
    const stmts = buildReplaceStatements(db, spaceRow.id, body, now);
    await db.batch(stmts);
    const refreshed = await findSpaceByCode(db, spaceRow.code);
    const bundle = await loadSpaceBundle(db, refreshed);
    return jsonResponse({ ok: true, ...bundle });
  }

  // PUT /api/spaces/:code/rooms
  if (subPath === 'rooms' && method === 'PUT') {
    const body = await readJsonBody(request);
    if (!Array.isArray(body.rooms) || body.rooms.length === 0) {
      return jsonResponse({ ok: false, error: '房间列表不能为空' }, 400);
    }
    const now = Date.now();
    await db
      .prepare('UPDATE spaces SET rooms_json = ?, updated_at = ? WHERE id = ?')
      .bind(JSON.stringify(body.rooms), now, spaceRow.id)
      .run();
    return jsonResponse({ ok: true, updatedAt: now });
  }

  // PUT / DELETE /api/spaces/:code/boxes/:boxId
  const boxMatch = subPath.match(/^boxes\/([^/]+)$/);
  if (boxMatch) {
    const boxId = decodeURIComponent(boxMatch[1]);
    const now = Date.now();

    if (method === 'PUT') {
      const b = await readJsonBody(request);
      const stmts = [
        db.prepare(
          `INSERT INTO boxes (id, space_id, code, name, room_id, status, tags_json, note, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             code = excluded.code,
             name = excluded.name,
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
          String(b.roomId || ''),
          String(b.status || 'packing'),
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

  // POST /api/spaces/:code/items/batch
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

  // PUT / DELETE /api/spaces/:code/items/:itemId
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
