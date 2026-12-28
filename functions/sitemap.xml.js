const KV_KEY = 'posts_v1';

const SEED_POSTS = [
  {
    id: 1,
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

function toIsoDate(dateStr) {
  const m = String(dateStr || '').match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (!m) return new Date().toISOString().slice(0, 10);
  return `${m[3]}-${m[2]}-${m[1]}`;
}

export async function onRequestGet({ request, env }) {
  const origin = new URL(request.url).origin;
  const posts = (await readPosts(env)).filter((p) => !p.draft);
  posts.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.id - a.id);

  const staticPaths = [
    { loc: `${origin}/`, priority: '1.0', changefreq: 'weekly' },
    { loc: `${origin}/#gallery`, priority: '0.9', changefreq: 'weekly' },
    { loc: `${origin}/#posts`, priority: '0.9', changefreq: 'daily' },
    { loc: `${origin}/#timeline`, priority: '0.7', changefreq: 'monthly' },
    { loc: `${origin}/#collection`, priority: '0.7', changefreq: 'monthly' },
    { loc: `${origin}/#contact`, priority: '0.6', changefreq: 'monthly' }
  ];

  const staticXml = staticPaths
    .map(
      (item) => `  <url>
    <loc>${item.loc}</loc>
    <changefreq>${item.changefreq}</changefreq>
    <priority>${item.priority}</priority>
  </url>`
    )
    .join('\n');

  const postXml = posts
    .map(
      (p) => `  <url>
    <loc>${origin}/?post=${encodeURIComponent(p.id)}#posts</loc>
    <lastmod>${toIsoDate(p.date)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${staticXml}
${postXml}
</urlset>
`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300'
    }
  });
}
