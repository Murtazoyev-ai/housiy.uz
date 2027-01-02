import { CANONICAL_ORIGIN, readPublishedPosts } from './_lib/posts.js';

function toIsoDate(dateStr) {
  const m = String(dateStr || '').match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (!m) return new Date().toISOString().slice(0, 10);
  return `${m[3]}-${m[2]}-${m[1]}`;
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function onRequestGet({ env }) {
  const posts = await readPublishedPosts(env);

  const staticPaths = [
    { loc: `${CANONICAL_ORIGIN}/`, priority: '1.0', changefreq: 'weekly' }
  ];

  const staticXml = staticPaths
    .map(
      (item) => `  <url>
    <loc>${escapeXml(item.loc)}</loc>
    <changefreq>${item.changefreq}</changefreq>
    <priority>${item.priority}</priority>
  </url>`
    )
    .join('\n');

  const postXml = posts
    .map(
      (p) => `  <url>
    <loc>${escapeXml(`${CANONICAL_ORIGIN}/?post=${encodeURIComponent(p.id)}`)}</loc>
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
