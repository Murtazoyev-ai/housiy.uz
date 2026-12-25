import { json, verifyToken } from '../_lib/auth.js';

const KV_KEY = 'posts_v1';

const SEED_POSTS = [
  {
    id: 1,
    type: 'text',
    title: 'Xush kelibsiz — Housiy Galereyasi',
    titleEn: 'Welcome — Housiy Gallery',
    content: 'Yangi minimalist san’at galereyasi va shaxsiy postlar makoniga xush kelibsiz. Bu yerda fikrlar, rasmlar, videolar va foydali havolalar jamlanadi.',
    contentEn: 'Welcome to the new minimalist art gallery and personal posts space. Thoughts, images, videos, and curated links live here.',
    mediaUrl: '',
    linkUrl: '',
    linkLabel: '',
    date: '25.12.2026',
    likes: 1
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

export async function onRequestGet({ env }) {
  const posts = await readPosts(env);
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
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const dateStr = `${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()}`;

    const newPost = {
      id: Date.now(),
      type: ['text', 'image', 'video', 'link'].includes(body.type) ? body.type : 'text',
      title: String(body.title || '').slice(0, 180),
      titleEn: String(body.titleEn || body.title || '').slice(0, 180),
      content: String(body.content || '').slice(0, 4000),
      contentEn: String(body.contentEn || body.content || '').slice(0, 4000),
      mediaUrl: String(body.mediaUrl || '').slice(0, 1500000),
      linkUrl: String(body.linkUrl || '').slice(0, 1000),
      linkLabel: String(body.linkLabel || '').slice(0, 120),
      date: dateStr,
      likes: 0
    };

    posts.unshift(newPost);
    await env.HOUSIY_KV.put(KV_KEY, JSON.stringify(posts));
    return json({ ok: true, post: newPost }, 201);
  } catch {
    return json({ error: 'Invalid payload' }, 400);
  }
}

export async function onRequestPatch({ request, env }) {
  if (!env.HOUSIY_KV) return json({ error: 'KV storage not bound' }, 500);
  try {
    const body = await request.json();
    const id = Number(body.id);
    const posts = await readPosts(env);
    const idx = posts.findIndex((p) => p.id === id);
    if (idx === -1) return json({ error: 'Not found' }, 404);
    posts[idx].likes = (posts[idx].likes || 0) + 1;
    await env.HOUSIY_KV.put(KV_KEY, JSON.stringify(posts));
    return json({ ok: true, likes: posts[idx].likes });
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
