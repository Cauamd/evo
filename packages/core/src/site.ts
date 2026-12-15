/** Meu site (F4 T10): landing page do negócio. */

export type SiteModelId = 'aurora' | 'noturno' | 'feira' | 'salao' | 'oficina' | 'sabor';

/** Galeria de modelos (as cores de fundo e destaque de cada um). */
export const SITE_MODELS: { id: SiteModelId; name: string; vibe: string; colors: [string, string] }[] = [
  { id: 'aurora', name: 'Aurora', vibe: 'Claro e minimalista', colors: ['#eaedfe', '#5f63f2'] },
  { id: 'noturno', name: 'Noturno', vibe: 'Escuro e elegante', colors: ['#12143a', '#8fa8ff'] },
  { id: 'feira', name: 'Feira', vibe: 'Colorido, para comércio', colors: ['#ffe8c7', '#f28c38'] },
  { id: 'salao', name: 'Salão', vibe: 'Suave, para beleza', colors: ['#fbe4ec', '#c04a7a'] },
  { id: 'oficina', name: 'Oficina', vibe: 'Forte, para serviços técnicos', colors: ['#e6e9ef', '#2d3748'] },
  { id: 'sabor', name: 'Sabor', vibe: 'Quente, para alimentação', colors: ['#fff1e0', '#c2410c'] },
];

export const siteModel = (id: string) => SITE_MODELS.find((m) => m.id === id) ?? SITE_MODELS[0]!;

export interface SiteContent {
  name: string;
  slogan: string;
  about: string;
  /** Ids de produtos em destaque (até 8). */
  featured: string[];
  hours: string;
  address: string;
  /** Só números, com DDD. */
  whatsapp: string;
  /** Intermediária (Deluxe): */
  gallery: string[];
  showMap: boolean;
  contactForm: boolean;
  seo: { title: string; description: string };
}

export const EMPTY_SITE_CONTENT: SiteContent = {
  name: '',
  slogan: '',
  about: '',
  featured: [],
  hours: '',
  address: '',
  whatsapp: '',
  gallery: [],
  showMap: false,
  contactForm: true,
  seo: { title: '', description: '' },
};

export const SITE_LIMITS = { name: 60, slogan: 80, about: 400, hours: 120, address: 160, seoTitle: 60, seoDescription: 160, featured: 8, gallery: 12 } as const;

export const SITE_RESERVED = ['admin', 'api', 'app', 'evo', 'login', 'cadastro', 'site', 'sites', 'suporte', 'ajuda', 'planos', 'termos', 'privacidade', 'www', 'static', 'public', 'novo', 'editar'];

/** Nome do negócio → endereço do site ("Café do Porto" → "cafe-do-porto"). */
export function slugify(s: string): string {
  const v = s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  return v.length >= 3 ? v : 'meu-negocio';
}

/** Mesma regra do banco: 3 a 40 letras minúsculas, números ou hífen (sem hífen nas pontas nem duplo). */
export function slugProblem(slug: string): string | null {
  if (!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(slug) || slug.includes('--')) return 'Use de 3 a 40 letras sem acento, números ou hífens.';
  if (SITE_RESERVED.includes(slug)) return 'Esse endereço é reservado. Tente outro.';
  return null;
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/** Lê `sites.content` do banco. */
export function parseSiteContent(raw: unknown): SiteContent {
  const c = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const seo = (c.seo && typeof c.seo === 'object' ? c.seo : {}) as Record<string, unknown>;
  return {
    name: str(c.name),
    slogan: str(c.slogan),
    about: str(c.about),
    featured: strs(c.featured),
    hours: str(c.hours),
    address: str(c.address),
    whatsapp: str(c.whatsapp),
    gallery: strs(c.gallery),
    showMap: c.show_map === true,
    contactForm: c.contact_form === undefined ? EMPTY_SITE_CONTENT.contactForm : c.contact_form === true,
    seo: { title: str(seo.title), description: str(seo.description) },
  };
}

/** O que vai para `save_site`. */
export function siteContentPayload(c: SiteContent) {
  return {
    name: c.name.trim(),
    slogan: c.slogan.trim(),
    about: c.about.trim(),
    featured: c.featured.slice(0, SITE_LIMITS.featured),
    hours: c.hours.trim(),
    address: c.address.trim(),
    whatsapp: c.whatsapp.replace(/\D/g, ''),
    gallery: c.gallery.slice(0, SITE_LIMITS.gallery),
    show_map: c.showMap,
    contact_form: c.contactForm,
    seo: { title: c.seo.title.trim(), description: c.seo.description.trim() },
  };
}

/** Problemas de tamanho, antes de mandar ao banco. */
export function siteContentProblems(c: SiteContent): Partial<Record<'name' | 'slogan' | 'about' | 'hours' | 'address' | 'whatsapp' | 'seoTitle' | 'seoDescription', string>> {
  const e: ReturnType<typeof siteContentProblems> = {};
  const max = (k: keyof typeof e, v: string, n: number) => {
    if (v.trim().length > n) e[k] = `Até ${n} caracteres`;
  };
  max('name', c.name, SITE_LIMITS.name);
  max('slogan', c.slogan, SITE_LIMITS.slogan);
  max('about', c.about, SITE_LIMITS.about);
  max('hours', c.hours, SITE_LIMITS.hours);
  max('address', c.address, SITE_LIMITS.address);
  max('seoTitle', c.seo.title, SITE_LIMITS.seoTitle);
  max('seoDescription', c.seo.description, SITE_LIMITS.seoDescription);
  const d = c.whatsapp.replace(/\D/g, '');
  if (d && (d.length < 10 || d.length > 13)) e.whatsapp = 'WhatsApp com DDD';
  return e;
}

/** Endereço público do site (o domínio do app vem da tela). */
export const siteUrl = (origin: string, slug: string) => `${origin.replace(/\/$/, '')}/site/${slug}`;

/** Página pública, como vem de `public_site`. */
export interface PublicSite {
  slug: string;
  model: SiteModelId;
  company_name: string;
  company_logo_url: string | null;
  brand: unknown;
  content: unknown;
  products: { id: string; name: string; price_cents: number; photo_url: string | null }[];
}
