import { CANONICAL_ORIGIN, readPublishedPosts } from './_lib/posts.js';

function truncate(str, max = 160) {
  const clean = String(str || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trimEnd()}…`;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function onRequest({ request, env, next }) {
  const url = new URL(request.url);

  // Redirect www to apex canonical domain
  if (url.hostname === 'www.housiy.uz') {
    return Response.redirect(`${CANONICAL_ORIGIN}${url.pathname}${url.search}`, 301);
  }

  const response = await next();

  // Prevent indexing of Cloudflare Pages preview/staging subdomains
  if (url.hostname.endsWith('.pages.dev')) {
    const headers = new Headers(response.headers);
    headers.set('X-Robots-Tag', 'noindex, nofollow');
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers
    });
  }

  const contentType = response.headers.get('content-type') || '';
  if (url.pathname !== '/' || !contentType.includes('text/html')) {
    return response;
  }

  const postParam = url.searchParams.get('post');
  if (!postParam) {
    return response;
  }

  const posts = await readPublishedPosts(env);
  const post = posts.find((p) => String(p.id) === String(postParam));

  if (!post) {
    const headers = new Headers(response.headers);
    headers.set('X-Robots-Tag', 'noindex, follow');
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers
    });
  }

  const canonicalUrl = `${CANONICAL_ORIGIN}/?post=${encodeURIComponent(post.id)}`;
  const postTitle = String(post.title || post.titleEn || `Post #${post.id}`).trim();
  const fullTitle = `${postTitle} — HOUSIY`;
  const postDesc = truncate(
    post.content || post.contentEn || post.linkLabel || post.linkUrl || 'HOUSIY — Murtazoyev Alisher | Gallery, Journal & Archive.'
  );

  const noscriptHtml = `<noscript><article><h1>${escapeHtml(postTitle)}</h1><p>${escapeHtml(
    post.content || post.contentEn || ''
  )}</p></article></noscript>`;

  return new HTMLRewriter()
    .on('link[rel="canonical"]', {
      element(el) {
        el.setAttribute('href', canonicalUrl);
      }
    })
    .on('title', {
      element(el) {
        el.setInnerContent(fullTitle);
      }
    })
    .on('meta[name="description"]', {
      element(el) {
        el.setAttribute('content', postDesc);
      }
    })
    .on('meta[property="og:title"]', {
      element(el) {
        el.setAttribute('content', fullTitle);
      }
    })
    .on('meta[property="og:description"]', {
      element(el) {
        el.setAttribute('content', postDesc);
      }
    })
    .on('meta[property="og:url"]', {
      element(el) {
        el.setAttribute('content', canonicalUrl);
      }
    })
    .on('meta[name="twitter:title"]', {
      element(el) {
        el.setAttribute('content', fullTitle);
      }
    })
    .on('meta[name="twitter:description"]', {
      element(el) {
        el.setAttribute('content', postDesc);
      }
    })
    .on('body', {
      element(el) {
        el.prepend(noscriptHtml, { html: true });
      }
    })
    .transform(response);
}
