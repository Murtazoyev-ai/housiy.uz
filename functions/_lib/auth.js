const COOKIE_NAME = 'housiy_admin_token';
const rateBuckets = new Map();

function toHex(buf) {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex) {
  if (typeof hex !== 'string' || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) {
    return null;
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function timingSafeEqualBytes(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function sha256Bytes(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(text)));
  return new Uint8Array(buf);
}

async function getKey(secret) {
  if (!secret) return null;
  return crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

function parseCookies(cookieHeader) {
  const map = {};
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) map[k] = decodeURIComponent(v);
  }
  return map;
}

export async function signToken(env, ttlMs = 1000 * 60 * 60 * 24 * 7) {
  const key = await getKey(env.AUTH_SECRET);
  if (!key) throw new Error('AUTH_SECRET is not configured');
  const exp = Date.now() + ttlMs;
  const payload = `admin.${exp}`;
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return `${payload}.${toHex(sig)}`;
}

export async function verifyToken(request, env) {
  const key = await getKey(env.AUTH_SECRET);
  if (!key) return false;

  let token = '';
  const auth = request.headers.get('Authorization') || '';
  if (auth.startsWith('Bearer ')) {
    token = auth.slice(7).trim();
  } else {
    const cookies = parseCookies(request.headers.get('Cookie') || '');
    token = cookies[COOKIE_NAME] || '';
  }

  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;

  const [role, expStr, sigHex] = parts;
  if (role !== 'admin') return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;

  const sigBytes = fromHex(sigHex);
  if (!sigBytes) return false;

  const payload = `${role}.${expStr}`;
  const expectedSig = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload))
  );
  return timingSafeEqualBytes(expectedSig, sigBytes);
}

export function buildAuthCookie(token, maxAgeSec = 60 * 60 * 24 * 7) {
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${maxAgeSec}`;
}

export function buildClearAuthCookie() {
  return `${COOKIE_NAME}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`;
}

export function checkRateLimit(request, bucketPrefix, maxRequests, windowMs) {
  const ip = request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || 'unknown';
  const key = `${bucketPrefix}:${ip}`;
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) {
    return false;
  }
  entry.count += 1;
  return true;
}

export function sanitizeUrl(raw, { allowRelative = false, allowHash = false } = {}) {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (allowHash && val.startsWith('#')) return val.slice(0, 100);
  if (allowRelative && val.startsWith('/') && !val.startsWith('//')) return val.slice(0, 2048);
  try {
    const parsed = new URL(val);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href.slice(0, 2048);
    }
  } catch {
    return '';
  }
  return '';
}

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders
    }
  });
}
