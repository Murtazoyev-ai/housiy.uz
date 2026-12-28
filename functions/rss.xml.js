const KV_KEY = 'posts_v1';

const SEED_POSTS = [
  {
    id: 1,
    type: 'text',
    title: 'Xush kelibsiz — Housiy Galereyasi',
    titleEn: 'Welcome — Housiy Gallery',
    content: 'Yangi minimalist san’at galereyasi va shaxsiy hayot arxiviga xush kelibsiz. Bu yerda fikrlar, rasmlar, videolar, audio yozuvlar va foydali havolalar jamlanadi.',
    tags: ['galereya', 'boshlanish'],
    pinned: true,
    draft: false,
    date: '25.12.2026'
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

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toRfc822(dateStr) {
  const m = String(dateStr || '').match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (!m) return new Date().toUTCString();
  const d = new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 12, 0, 0));
  return Number.isNaN(d.getTime()) ? new Date().toUTCString() : d.toUTCString();
}

export async function onRequestGet({ request, env }) {
  const origin = new URL(request.url).origin;
  const posts = (await readPosts(env)).filter((p) => !p.draft);
  posts.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.id - a.id);

  const itemsXml = posts
    .map((p) => {
      const title = escapeXml(p.title || p.titleEn || `Post #${p.id}`);
      const desc = escapeXml(p.content || p.contentEn || p.linkLabel || p.linkUrl || '');
      const link = `${origin}/?post=${encodeURIComponent(p.id)}#posts`;
      const categories = (p.tags || []).map((t) => `<category>${escapeXml(t)}</category>`).join('');
      return `    <item>
      <title>${title}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="false">housiy-post-${escapeXml(p.id)}</guid>
      <pubDate>${toRfc822(p.date)}</pubDate>
      <description>${desc}</description>
      ${categories}
    </item>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>HOUSIY — Journal &amp; Life Archive</title>
    <link>${origin}/</link>
    <description>Minimalist MoMA-inspired art gallery, thoughts, and personal life archive.</description>
    <language>uz</language>
    <atom:link href="${origin}/rss.xml" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300'
    }
  });
}
