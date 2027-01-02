import { CANONICAL_ORIGIN, readPublishedPosts } from './_lib/posts.js';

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

export async function onRequestGet({ env }) {
  const posts = await readPublishedPosts(env);

  const itemsXml = posts
    .map((p) => {
      const title = escapeXml(p.title || p.titleEn || `Post #${p.id}`);
      const desc = escapeXml(p.content || p.contentEn || p.linkLabel || p.linkUrl || '');
      const link = `${CANONICAL_ORIGIN}/?post=${encodeURIComponent(p.id)}`;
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
    <link>${CANONICAL_ORIGIN}/</link>
    <description>Minimalist MoMA-inspired art gallery, thoughts, and personal life archive.</description>
    <language>uz</language>
    <atom:link href="${CANONICAL_ORIGIN}/rss.xml" rel="self" type="application/rss+xml" />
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
