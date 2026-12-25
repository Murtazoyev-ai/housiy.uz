import { json, verifyToken } from '../_lib/auth.js';

const KV_KEY = 'timeline_v1';

const SEED_TIMELINE = [
  {
    id: 1,
    year: '2026',
    titleUz: 'Housiy.uz — Shaxsiy Raqamli Muzey',
    titleEn: 'Housiy.uz — Personal Digital Museum',
    descUz: 'San’at galereyasi uslubidagi shaxsiy platforma, blog va hayot xronologiyasi ishga tushirildi.',
    descEn: 'Launched personal platform, blog, and life archive in a minimalist art gallery format.',
    category: 'Loyiha / Project'
  },
  {
    id: 2,
    year: '2025',
    titleUz: 'Rapoo.uz & Ankicard.uz',
    titleEn: 'Rapoo.uz & Ankicard.uz',
    descUz: 'Elektron tijorat va ta’lim texnologiyalari yo‘nalishida yangi loyihalar yaratildi.',
    descEn: 'Built new platforms in e-commerce and spaced-repetition education tech.',
    category: 'Karera / Career'
  }
];

async function readTimeline(env) {
  if (!env.HOUSIY_KV) return SEED_TIMELINE;
  const raw = await env.HOUSIY_KV.get(KV_KEY);
  if (!raw) return SEED_TIMELINE;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : SEED_TIMELINE;
  } catch {
    return SEED_TIMELINE;
  }
}

export async function onRequestGet({ env }) {
  const items = await readTimeline(env);
  items.sort((a, b) => String(b.year).localeCompare(String(a.year)) || b.id - a.id);
  return json({ items });
}

export async function onRequestPost({ request, env }) {
  if (!(await verifyToken(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (!env.HOUSIY_KV) return json({ error: 'KV not bound' }, 500);
  try {
    const body = await request.json();
    const items = await readTimeline(env);
    const entry = {
      id: Date.now(),
      year: String(body.year || '2026').slice(0, 12),
      titleUz: String(body.titleUz || '').slice(0, 160),
      titleEn: String(body.titleEn || body.titleUz || '').slice(0, 160),
      descUz: String(body.descUz || '').slice(0, 1000),
      descEn: String(body.descEn || body.descUz || '').slice(0, 1000),
      category: String(body.category || 'Voqea').slice(0, 60)
    };
    items.unshift(entry);
    await env.HOUSIY_KV.put(KV_KEY, JSON.stringify(items));
    return json({ ok: true, item: entry }, 201);
  } catch {
    return json({ error: 'Invalid payload' }, 400);
  }
}

export async function onRequestDelete({ request, env }) {
  if (!(await verifyToken(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (!env.HOUSIY_KV) return json({ error: 'KV not bound' }, 500);
  const id = Number(new URL(request.url).searchParams.get('id'));
  const items = await readTimeline(env);
  await env.HOUSIY_KV.put(KV_KEY, JSON.stringify(items.filter((x) => x.id !== id)));
  return json({ ok: true });
}
