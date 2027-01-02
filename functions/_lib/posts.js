export const CANONICAL_ORIGIN = 'https://housiy.uz';

const KV_KEY = 'posts_v1';

const SEED_POSTS = [
  {
    id: 1,
    type: 'text',
    title: 'Xush kelibsiz — Housiy Galereyasi',
    titleEn: 'Welcome — Housiy Gallery',
    content: 'Yangi minimalist san’at galereyasi va shaxsiy hayot arxiviga xush kelibsiz. Bu yerda fikrlar, rasmlar, videolar, audio yozuvlar va foydali havolalar jamlanadi.',
    contentEn: 'Welcome to the new minimalist art gallery and personal life archive. Thoughts, images, videos, voice notes, and curated links live here.',
    tags: ['galereya', 'boshlanish'],
    pinned: true,
    draft: false,
    date: '25.12.2026'
  }
];

export async function readPublishedPosts(env) {
  let posts = SEED_POSTS;
  if (env?.HOUSIY_KV) {
    const raw = await env.HOUSIY_KV.get(KV_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) posts = parsed;
      } catch {}
    }
  }
  const published = posts.filter((p) => !p.draft);
  published.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.id - a.id);
  return published;
}
