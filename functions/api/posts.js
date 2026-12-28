import { checkRateLimit, json, sanitizeUrl, verifyToken } from '../_lib/auth.js';

const KV_KEY = 'posts_v1';

const SEED_POSTS = [
  {
    id: 1,
    type: 'text',
    title: 'Xush kelibsiz — Housiy Galereyasi',
    titleEn: 'Welcome — Housiy Gallery',
    content: 'Yangi minimalist san’at galereyasi va shaxsiy hayot arxiviga xush kelibsiz. Bu yerda fikrlar, rasmlar, videolar, audio yozuvlar va foydali havolalar jamlanadi.',
    contentEn: 'Welcome to the new minimalist art gallery and personal life archive. Thoughts, images, videos, voice notes, and curated links live here.',
    mediaUrl: '',
    mediaUrls: [],
    linkUrl: '',
    linkLabel: '',
    tags: ['galereya', 'boshlanish'],
    year: '2026',
    pinned: true,
    draft: false,
    date: '25.12.2026',
    likes: 1,
    views: 0
  }
];

async function readPosts(env) {
  if (!env.HOUSIY_KV) return SEED_POSTS;
  const raw = await env.HOUSIY_KV.get(KV_KEY);
  if (!raw) return SEED_POSTS;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : SEED_POSTS;
  } catch {
    return SEED_POSTS;
  }
}

function normalizePost(body, existing = null) {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const dateStr = existing?.date || `${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()}`;
  const validTypes = ['text', 'image', 'video', 'audio', 'link'];
  const tags = Array.isArray(body.tags)
    ? body.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean).slice(0, 10)
    : typeof body.tags === 'string'
      ? body.tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 10)
      : (existing?.tags || []);

  const mediaUrls = Array.isArray(body.mediaUrls)
    ? body.mediaUrls
        .map((u) => sanitizeUrl(u, { allowRelative: true }))
        .filter(Boolean)
        .slice(0, 12)
    : (existing?.mediaUrls || []);

  const rawMediaUrl = body.mediaUrl !== undefined
    ? sanitizeUrl(body.mediaUrl, { allowRelative: true })
    : (existing?.mediaUrl || '');

  const rawLinkUrl = body.linkUrl !== undefined
    ? sanitizeUrl(body.linkUrl)
    : (existing?.linkUrl || '');

  return {
    id: existing?.id || Date.now(),
    type: validTypes.includes(body.type) ? body.type : (existing?.type || 'text'),
    title: String(body.title ?? existing?.title ?? '').slice(0, 180),
    titleEn: String(body.titleEn ?? existing?.titleEn ?? body.title ?? '').slice(0, 180),
    content: String(body.content ?? existing?.content ?? '').slice(0, 8000),
    contentEn: String(body.contentEn ?? existing?.contentEn ?? body.content ?? '').slice(0, 8000),
    mediaUrl: rawMediaUrl,
    mediaUrls,
    linkUrl: rawLinkUrl,
    linkLabel: String(body.linkLabel ?? existing?.linkLabel ?? '').slice(0, 140),
    tags,
    year: String(body.year ?? existing?.year ?? now.getFullYear()).slice(0, 10),
    pinned: Boolean(body.pinned ?? existing?.pinned ?? false),
    draft: Boolean(body.draft ?? existing?.draft ?? false),
    date: dateStr,
    likes: existing?.likes || 0,
    views: existing?.views || 0
  };
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const includeDrafts = url.searchParams.get('includeDrafts') === '1' && (await verifyToken(request, env));
  let posts = await readPosts(env);
  if (!includeDrafts) {
    posts = posts.filter((p) => !p.draft);
  }
  posts.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.id - a.id);
  return json({ posts });
}

export async function onRequestPost({ request, env }) {
  if (!(await verifyToken(request, env))) {
    return json({ error: 'Unauthorized' }, 401);
  }
  if (!env.HOUSIY_KV) {
    return json({ error: 'KV storage not bound' }, 500);
  }

  try {
    const body = await request.json();
    const posts = await readPosts(env);
    const newPost = normalizePost(body);
    posts.unshift(newPost);
    await env.HOUSIY_KV.put(KV_KEY, JSON.stringify(posts));
    return json({ ok: true, post: newPost }, 201);
  } catch {
    return json({ error: 'Invalid payload' }, 400);
  }
}

export async function onRequestPut({ request, env }) {
  if (!(await verifyToken(request, env))) {
    return json({ error: 'Unauthorized' }, 401);
  }
  if (!env.HOUSIY_KV) {
    return json({ error: 'KV storage not bound' }, 500);
  }

  try {
    const body = await request.json();
    const id = Number(body.id);
    const posts = await readPosts(env);
    const idx = posts.findIndex((p) => p.id === id);
    if (idx === -1) return json({ error: 'Post not found' }, 404);
    posts[idx] = normalizePost(body, posts[idx]);
    await env.HOUSIY_KV.put(KV_KEY, JSON.stringify(posts));
    return json({ ok: true, post: posts[idx] });
  } catch {
    return json({ error: 'Invalid payload' }, 400);
  }
}

export async function onRequestPatch({ request, env }) {
  if (!checkRateLimit(request, 'posts-patch', 30, 60 * 1000)) {
    return json({ error: 'Too many requests' }, 429);
  }
  if (!env.HOUSIY_KV) return json({ error: 'KV storage not bound' }, 500);
  try {
    const body = await request.json();
    const id = Number(body.id);
    if (!Number.isFinite(id) || id <= 0) {
      return json({ error: 'Invalid id' }, 400);
    }
    const action = body.action || 'like';
    if (!['like', 'unlike', 'view'].includes(action)) {
      return json({ error: 'Invalid action' }, 400);
    }

    const posts = await readPosts(env);
    const idx = posts.findIndex((p) => p.id === id);
    if (idx === -1) return json({ error: 'Not found' }, 404);

    if (action === 'unlike') {
      posts[idx].likes = Math.max(0, (posts[idx].likes || 0) - 1);
    } else if (action === 'view') {
      posts[idx].views = (posts[idx].views || 0) + 1;
    } else {
      posts[idx].likes = (posts[idx].likes || 0) + 1;
    }

    await env.HOUSIY_KV.put(KV_KEY, JSON.stringify(posts));
    return json({ ok: true, likes: posts[idx].likes || 0, views: posts[idx].views || 0 });
  } catch {
    return json({ error: 'Invalid payload' }, 400);
  }
}

export async function onRequestDelete({ request, env }) {
  if (!(await verifyToken(request, env))) {
    return json({ error: 'Unauthorized' }, 401);
  }
  if (!env.HOUSIY_KV) return json({ error: 'KV storage not bound' }, 500);

  const url = new URL(request.url);
  const id = Number(url.searchParams.get('id'));
  const posts = await readPosts(env);
  const filtered = posts.filter((p) => p.id !== id);
  await env.HOUSIY_KV.put(KV_KEY, JSON.stringify(filtered));
  return json({ ok: true });
}
