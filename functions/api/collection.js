import { json, sanitizeUrl, verifyToken } from '../_lib/auth.js';

const KV_KEY = 'collection_v1';

const SEED_COLLECTION = [
  {
    id: 1,
    kind: 'book',
    title: 'Zero to One',
    creator: 'Peter Thiel',
    noteUz: 'Noldan bir yaratish va texnologik fikrlash haqida muhim kitob.',
    noteEn: 'Essential notes on building something genuinely new from zero to one.',
    url: ''
  },
  {
    id: 2,
    kind: 'film',
    title: 'Interstellar',
    creator: 'Christopher Nolan · 2014',
    noteUz: 'Vaqt, makon va insoniy bog‘liqlik haqidagi sevimli film.',
    noteEn: 'A timeless visual meditation on time, space, and human connection.',
    url: ''
  },
  {
    id: 3,
    kind: 'quote',
    title: '“Simplicity is about subtracting the obvious and adding the meaningful.”',
    creator: 'John Maeda',
    noteUz: 'Minimalizm va dizayn falsafasi.',
    noteEn: 'Minimalism and design philosophy.',
    url: ''
  }
];

async function readCollection(env) {
  if (!env.HOUSIY_KV) return SEED_COLLECTION;
  const raw = await env.HOUSIY_KV.get(KV_KEY);
  if (!raw) return SEED_COLLECTION;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : SEED_COLLECTION;
  } catch {
    return SEED_COLLECTION;
  }
}

export async function onRequestGet({ env }) {
  const items = await readCollection(env);
  return json({ items });
}

export async function onRequestPost({ request, env }) {
  if (!(await verifyToken(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (!env.HOUSIY_KV) return json({ error: 'KV not bound' }, 500);
  try {
    const body = await request.json();
    const items = await readCollection(env);
    const kind = ['book', 'film', 'music', 'quote', 'project'].includes(body.kind) ? body.kind : 'book';
    const entry = {
      id: Date.now(),
      kind,
      title: String(body.title || '').slice(0, 220),
      creator: String(body.creator || '').slice(0, 140),
      noteUz: String(body.noteUz || '').slice(0, 600),
      noteEn: String(body.noteEn || body.noteUz || '').slice(0, 600),
      url: sanitizeUrl(body.url)
    };
    items.unshift(entry);
    await env.HOUSIY_KV.put(KV_KEY, JSON.stringify(items));
    return json({ ok: true, item: entry }, 201);
  } catch {
    return json({ error: 'Invalid payload' }, 400);
  }
}

export async function onRequestPut({ request, env }) {
  if (!(await verifyToken(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (!env.HOUSIY_KV) return json({ error: 'KV not bound' }, 500);
  try {
    const body = await request.json();
    const id = Number(body.id);
    const items = await readCollection(env);
    const idx = items.findIndex((x) => x.id === id);
    if (idx === -1) return json({ error: 'Collection item not found' }, 404);
    const prev = items[idx];
    const kind = body.kind !== undefined && ['book', 'film', 'music', 'quote', 'project'].includes(body.kind) ? body.kind : prev.kind;
    const noteUz = body.noteUz !== undefined ? String(body.noteUz).slice(0, 600) : prev.noteUz;
    items[idx] = {
      ...prev,
      kind,
      title: body.title !== undefined ? String(body.title).slice(0, 220) : prev.title,
      creator: body.creator !== undefined ? String(body.creator).slice(0, 140) : prev.creator,
      noteUz,
      noteEn: body.noteEn !== undefined ? String(body.noteEn || noteUz).slice(0, 600) : (prev.noteEn === prev.noteUz ? noteUz : prev.noteEn),
      url: body.url !== undefined ? sanitizeUrl(body.url) : prev.url
    };
    await env.HOUSIY_KV.put(KV_KEY, JSON.stringify(items));
    return json({ ok: true, item: items[idx] });
  } catch {
    return json({ error: 'Invalid payload' }, 400);
  }
}

export async function onRequestDelete({ request, env }) {
  if (!(await verifyToken(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (!env.HOUSIY_KV) return json({ error: 'KV not bound' }, 500);
  const id = Number(new URL(request.url).searchParams.get('id'));
  const items = await readCollection(env);
  await env.HOUSIY_KV.put(KV_KEY, JSON.stringify(items.filter((x) => x.id !== id)));
  return json({ ok: true });
}
