import { checkRateLimit, json, verifyToken } from '../_lib/auth.js';

const KV_KEY = 'comments_v1';

async function readComments(env) {
  if (!env.HOUSIY_KV) return [];
  const raw = await env.HOUSIY_KV.get(KV_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const targetId = url.searchParams.get('targetId');
  const includePending = url.searchParams.get('includePending') === '1' && (await verifyToken(request, env));
  let comments = await readComments(env);
  if (!includePending) {
    comments = comments.filter((c) => c.approved !== false);
  }
  if (targetId) {
    comments = comments.filter((c) => String(c.targetId) === String(targetId));
  }
  return json({ comments });
}

export async function onRequestPost({ request, env }) {
  if (!checkRateLimit(request, 'comments', 5, 60 * 1000)) {
    return json({ error: 'Too many comments. Please wait a minute.' }, 429);
  }
  if (!env.HOUSIY_KV) return json({ error: 'KV not bound' }, 500);
  try {
    const body = await request.json();
    // Honeypot anti-spam field
    if (body.website) {
      return json({ ok: true });
    }
    const author = String(body.author || '').trim().slice(0, 60);
    const text = String(body.text || '').trim().slice(0, 800);
    const rawTarget = String(body.targetId || 'guestbook').trim().slice(0, 40);
    const targetId = /^[a-zA-Z0-9_-]+$/.test(rawTarget) ? rawTarget : 'guestbook';
    if (!author || !text) {
      return json({ error: 'Author and text required' }, 400);
    }

    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const date = `${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()}`;

    const comments = await readComments(env);
    const isGuestbook = targetId === 'guestbook';
    const entry = {
      id: Date.now(),
      targetId,
      author,
      text,
      date,
      approved: !isGuestbook
    };
    comments.unshift(entry);
    await env.HOUSIY_KV.put(KV_KEY, JSON.stringify(comments.slice(0, 500)));
    return json({ ok: true, pending: isGuestbook, comment: isGuestbook ? null : entry }, 201);
  } catch {
    return json({ error: 'Invalid payload' }, 400);
  }
}

export async function onRequestPatch({ request, env }) {
  if (!(await verifyToken(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (!env.HOUSIY_KV) return json({ error: 'KV not bound' }, 500);
  try {
    const body = await request.json();
    const id = Number(body.id);
    const comments = await readComments(env);
    const idx = comments.findIndex((c) => c.id === id);
    if (idx === -1) return json({ error: 'Comment not found' }, 404);
    if (body.approved !== undefined) {
      comments[idx].approved = body.approved !== false;
    }
    if (body.author !== undefined) {
      const author = String(body.author).trim().slice(0, 60);
      if (author) comments[idx].author = author;
    }
    if (body.text !== undefined) {
      const text = String(body.text).trim().slice(0, 800);
      if (text) comments[idx].text = text;
    }
    await env.HOUSIY_KV.put(KV_KEY, JSON.stringify(comments));
    return json({ ok: true, comment: comments[idx] });
  } catch {
    return json({ error: 'Invalid payload' }, 400);
  }
}

export async function onRequestDelete({ request, env }) {
  if (!(await verifyToken(request, env))) return json({ error: 'Unauthorized' }, 401);
  if (!env.HOUSIY_KV) return json({ error: 'KV not bound' }, 500);
  const id = Number(new URL(request.url).searchParams.get('id'));
  const comments = await readComments(env);
  await env.HOUSIY_KV.put(KV_KEY, JSON.stringify(comments.filter((c) => c.id !== id)));
  return json({ ok: true });
}
