import { json, sanitizeUrl, verifyToken } from '../_lib/auth.js';

const KV_KEY = 'gallery_links_v1';

const SEED_LINKS = [
  {
    id: 'link-rapoo',
    titleUz: 'Rapoo.uz',
    titleEn: 'Rapoo.uz',
    subtitleUz: 'Rapoo brendi aksessuarlari, sichqoncha va klaviaturalar rasmiy do‘koni',
    subtitleEn: 'Official Rapoo peripherals, mice & keyboards store in Uzbekistan',
    mediumUz: 'Mening Saytim · E-Commerce',
    mediumEn: 'My Website · E-Commerce',
    url: 'https://rapoo.uz',
    actionType: 'external',
    accent: 'emerald',
    imageUrl: ''
  },
  {
    id: 'link-ankicard',
    titleUz: 'Ankicard.uz',
    titleEn: 'Ankicard.uz',
    subtitleUz: 'Interaktiv kartochkalar va tezkor eslab qolish (spaced repetition) platformasi',
    subtitleEn: 'Interactive flashcards & spaced repetition learning platform',
    mediumUz: 'Mening Saytim · EdTech',
    mediumEn: 'My Website · EdTech',
    url: 'https://ankicard.uz',
    actionType: 'external',
    accent: 'rose',
    imageUrl: ''
  },
  {
    id: 'link-blog',
    titleUz: 'Blogim & Postlar',
    titleEn: 'My Blog & Posts',
    subtitleUz: 'Fikrlar, Video va Rasmlar',
    subtitleEn: 'Thoughts, Videos & Visuals',
    mediumUz: 'Kuratorlik Jurnali · Jonli',
    mediumEn: 'Curated Journal · Live',
    url: '#posts',
    actionType: 'tab-posts',
    accent: 'amber',
    imageUrl: ''
  },
  {
    id: 'link-contact',
    titleUz: "Bog'lanish",
    titleEn: 'Contact',
    subtitleUz: 'Telegram · Instagram · YouTube · Gmail',
    subtitleEn: 'Telegram · Instagram · YouTube · Gmail',
    mediumUz: 'Aloqa Zali · Ochiq',
    mediumEn: 'Contact Hall · Open',
    url: '#contact',
    actionType: 'tab-contact',
    accent: 'indigo',
    imageUrl: ''
  }
];

async function readLinks(env) {
  if (!env.HOUSIY_KV) return SEED_LINKS;
  const raw = await env.HOUSIY_KV.get(KV_KEY);
  if (!raw) return SEED_LINKS;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length ? parsed : SEED_LINKS;
  } catch {
    return SEED_LINKS;
  }
}

export async function onRequestGet({ env }) {
  const items = await readLinks(env);
  return json({ items });
}

export async function onRequestPut({ request, env }) {
  if (!(await verifyToken(request, env))) {
    return json({ error: 'Unauthorized' }, 401);
  }
  if (!env.HOUSIY_KV) return json({ error: 'KV storage not bound' }, 500);

  try {
    const body = await request.json();
    if (!Array.isArray(body.items)) {
      return json({ error: 'items array required' }, 400);
    }
    const clean = body.items.slice(0, 12).map((item, i) => ({
      id: String(item.id || `link-${Date.now()}-${i}`),
      titleUz: String(item.titleUz || '').slice(0, 100),
      titleEn: String(item.titleEn || item.titleUz || '').slice(0, 100),
      subtitleUz: String(item.subtitleUz || '').slice(0, 140),
      subtitleEn: String(item.subtitleEn || item.subtitleUz || '').slice(0, 140),
      mediumUz: String(item.mediumUz || 'Interaktiv Asar').slice(0, 100),
      mediumEn: String(item.mediumEn || 'Interactive Piece').slice(0, 100),
      url: sanitizeUrl(item.url, { allowRelative: true, allowHash: true }) || '#posts',
      actionType: ['external', 'tab-posts', 'tab-contact'].includes(item.actionType)
        ? item.actionType
        : 'external',
      accent: String(item.accent || 'zinc').slice(0, 20),
      imageUrl: sanitizeUrl(item.imageUrl, { allowRelative: true })
    }));

    await env.HOUSIY_KV.put(KV_KEY, JSON.stringify(clean));
    return json({ ok: true, items: clean });
  } catch {
    return json({ error: 'Invalid payload' }, 400);
  }
}
