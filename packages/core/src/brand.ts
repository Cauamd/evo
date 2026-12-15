/**
 * Marca própria (F4 T9, plano Deluxe): cores com contraste AA garantido e as variáveis
 * que a web escreve no <html>. O coral do botão principal e o cubo do logo Evo são da
 * identidade Evo e nunca passam por aqui.
 */

export type BrandFont = 'evo' | 'serifa' | 'arredondada';
export type BrandCorners = 'arredondado' | 'reto';
export type BrandDensity = 'confortavel' | 'compacta';
export type BrandTheme = 'evo' | 'claro' | 'escuro';

export interface BrandBusiness {
  doc: string;
  address: string;
  phone: string;
  receiptFooter: string;
  thanks: string;
}

export interface Brand {
  businessName: string;
  primary: string;
  secondary: string;
  theme: BrandTheme;
  font: BrandFont;
  corners: BrandCorners;
  density: BrandDensity;
  business: BrandBusiness;
}

export const EVO_BRAND: Brand = {
  businessName: '',
  primary: '#5f63f2',
  secondary: '#ff8a4c',
  theme: 'evo',
  font: 'evo',
  corners: 'arredondado',
  density: 'confortavel',
  business: {
    doc: '',
    address: '',
    phone: '',
    receiptFooter: 'Obrigado pela preferência!',
    thanks: 'Foi um prazer te atender. Volte sempre!',
  },
};

export const BRAND_PALETTES: { name: string; primary: string; secondary: string }[] = [
  { name: 'Evo', primary: '#5f63f2', secondary: '#ff8a4c' },
  { name: 'Floresta', primary: '#1f7a4d', secondary: '#e0b341' },
  { name: 'Oceano', primary: '#0e6ba8', secondary: '#22c1c3' },
  { name: 'Terracota', primary: '#b4532a', secondary: '#f2c57c' },
  { name: 'Ameixa', primary: '#7a2e6b', secondary: '#f28fad' },
  { name: 'Grafite', primary: '#2d3748', secondary: '#f6ad55' },
];

export const BRAND_FONT: Record<BrandFont, { label: string; css: string }> = {
  evo: { label: 'Evo (moderna)', css: 'var(--font-evo), Inter, ui-sans-serif, system-ui, sans-serif' },
  serifa: { label: 'Clássica (serifada)', css: "Georgia, 'Times New Roman', ui-serif, serif" },
  arredondada: { label: 'Amigável (arredondada)', css: "'Trebuchet MS', 'Segoe UI', ui-rounded, system-ui, sans-serif" },
};

// ───────────── Cores ─────────────

export const isHex = (v: string) => /^#([0-9a-f]{6})$/i.test(v);

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

export function rgbToHex([r, g, b]: [number, number, number]) {
  return `#${[r, g, b].map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0')).join('')}`;
}

export function luminance(hex: string) {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string) {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const BRANCO = '#ffffff';
const QUASE_PRETO = '#0a0b1e';

/** Texto legível em cima da cor: branco ou quase preto, o que der mais contraste. */
export function contrastText(bg: string) {
  return contrast(bg, BRANCO) >= contrast(bg, QUASE_PRETO) ? BRANCO : QUASE_PRETO;
}

/** Mistura "a" sobre "b": t = 1 é só "a", t = 0 é só "b". */
export function mix(a: string, b: string, t: number) {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  return rgbToHex(x.map((c, i) => y[i]! + (c - y[i]!) * t) as [number, number, number]);
}

/** Mistura com preto (amount > 0) ou branco (amount < 0). */
export function shade(hex: string, amount: number) {
  const alvo = amount > 0 ? 0 : 255;
  const t = Math.abs(amount);
  return rgbToHex(hexToRgb(hex).map((c) => c + (alvo - c) * t) as [number, number, number]);
}

export interface BrandColors {
  /** Cor de botões e destaques, já ajustada para AA quando precisa. */
  brand: string;
  /** Texto em cima da cor da marca. */
  contrastText: string;
  ratio: number;
  /** A cor escolhida não passava em AA e foi escurecida ou clareada. */
  adjusted: boolean;
  illegible: boolean;
}

/** Garante contraste AA (4,5:1) entre a cor da marca e o texto em cima dela. */
export function accessibleBrand(hex: string): BrandColors {
  const base = isHex(hex) ? hex.toLowerCase() : EVO_BRAND.primary;
  let brand = base;
  let text = contrastText(brand);
  let ratio = contrast(brand, text);
  for (let step = 1; ratio < 4.5 && step <= 20; step++) {
    brand = shade(base, text === BRANCO ? step * 0.05 : -step * 0.05);
    text = contrastText(brand);
    ratio = contrast(brand, text);
  }
  return { brand, contrastText: text, ratio: Math.round(ratio * 100) / 100, adjusted: brand !== base, illegible: ratio < 4.5 };
}

// ───────────── Variáveis CSS (web) ─────────────

const SUPERFICIE_ESCURA = '#12143a';
const CANTOS_RETOS = { '--radius-ctl': '4px', '--radius-dd': '6px', '--radius-card': '6px', '--radius-panel': '10px' } as const;

/** Todas as variáveis que a marca pode escrever (as que não vierem são limpas). */
export const BRAND_VAR_KEYS = [
  '--brand',
  '--brand-contrast',
  '--brand-soft',
  '--brand-muted',
  '--brand-hover',
  '--brand-secondary',
  '--brand-solid',
  '--brand-solid-contrast',
  '--brand-nav',
  '--brand-on-dark',
  '--ring',
  '--brand-chart-dark',
  '--radius-ui',
  '--font-ui',
  '--font-sans',
  ...(Object.keys(CANTOS_RETOS) as (keyof typeof CANTOS_RETOS)[]),
] as const;

export type BrandVar = (typeof BRAND_VAR_KEYS)[number];

export interface BrandTokens {
  vars: Partial<Record<BrandVar, string>>;
  theme: BrandTheme;
  density: BrandDensity;
}

/** Clareia até ter 4,5:1 sobre a casca escura (ícone ativo da barra lateral). */
export function onDark(hex: string) {
  let c = hex;
  for (let i = 1; i <= 20 && contrast(c, SUPERFICIE_ESCURA) < 4.5; i++) c = shade(hex, -i * 0.05);
  return c;
}

export function brandTokens(brand: Brand): BrandTokens {
  const vars: BrandTokens['vars'] = {};
  if (brand.primary.toLowerCase() !== EVO_BRAND.primary) {
    const c = accessibleBrand(brand.primary);
    Object.assign(vars, {
      '--brand': c.brand,
      '--brand-contrast': c.contrastText,
      '--brand-soft': mix(c.brand, BRANCO, 0.14),
      '--brand-muted': mix(c.brand, BRANCO, 0.35),
      '--brand-hover': mix(c.brand, BRANCO, 0.6),
      '--brand-secondary': brand.secondary,
      '--brand-solid': c.brand,
      '--brand-solid-contrast': c.contrastText,
      '--brand-nav': mix(c.brand, SUPERFICIE_ESCURA, 0.35),
      '--brand-on-dark': onDark(c.brand),
      '--ring': c.brand,
      '--brand-chart-dark': onDark(c.brand),
    });
  }
  if (brand.font !== 'evo') {
    vars['--font-sans'] = BRAND_FONT[brand.font].css;
    vars['--font-ui'] = BRAND_FONT[brand.font].css;
  }
  if (brand.corners === 'reto') Object.assign(vars, CANTOS_RETOS, { '--radius-ui': CANTOS_RETOS['--radius-ctl'] });
  return { vars, theme: brand.theme, density: brand.density };
}

/** Chave do cache lido pelo script do <head> (aplica a marca antes da primeira pintura). */
export const BRAND_CACHE_KEY = 'evo-brand-vars';

/** Telas fora do sistema (entrada, páginas públicas e /admin): ficam sempre com o padrão Evo. */
export const BRAND_FREE_PATHS = /^\/(?:site\/[^/]+|admin|r|o|recibo|privacidade|termos|login|cadastro|empresa|nova-senha)(\/|$)/;

/** Script inline do <head>: sem cache, fica o padrão Evo do CSS. */
export const BRAND_BOOT_SCRIPT = `try{if(!${BRAND_FREE_PATHS.toString()}.test(location.pathname)){var t=JSON.parse(localStorage.getItem("${BRAND_CACHE_KEY}")||"null");if(t){var r=document.documentElement;for(var k in t.vars)r.style.setProperty(k,t.vars[k]);r.dataset.theme=t.theme;r.dataset.density=t.density}}}catch(e){}`;

// ───────────── Banco ⇄ tela ─────────────

const umDe = <T extends string>(v: unknown, opcoes: readonly T[], padrao: T): T =>
  typeof v === 'string' && (opcoes as readonly string[]).includes(v) ? (v as T) : padrao;
const texto = (v: unknown, padrao: string) => (typeof v === 'string' ? v : padrao);

/** Lê `companies.brand` (vazio = padrão Evo). */
export function parseBrand(raw: unknown): Brand {
  const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const biz = (b.business && typeof b.business === 'object' ? b.business : {}) as Record<string, unknown>;
  const d = EVO_BRAND;
  return {
    businessName: texto(b.business_name, d.businessName),
    primary: typeof b.primary === 'string' && isHex(b.primary) ? b.primary.toLowerCase() : d.primary,
    secondary: typeof b.secondary === 'string' && isHex(b.secondary) ? b.secondary.toLowerCase() : d.secondary,
    theme: umDe(b.theme, ['evo', 'claro', 'escuro'] as const, d.theme),
    font: umDe(b.font, ['evo', 'serifa', 'arredondada'] as const, d.font),
    corners: umDe(b.corners, ['arredondado', 'reto'] as const, d.corners),
    density: umDe(b.density, ['confortavel', 'compacta'] as const, d.density),
    business: {
      doc: texto(biz.doc, d.business.doc),
      address: texto(biz.address, d.business.address),
      phone: texto(biz.phone, d.business.phone),
      receiptFooter: texto(biz.receipt_footer, d.business.receiptFooter),
      thanks: texto(biz.thanks, d.business.thanks),
    },
  };
}

/** O que vai para `set_company_brand`. */
export function brandPayload(b: Brand) {
  return {
    primary: b.primary.toLowerCase(),
    secondary: b.secondary.toLowerCase(),
    theme: b.theme,
    font: b.font,
    corners: b.corners,
    density: b.density,
    business_name: b.businessName.trim(),
    business: {
      doc: b.business.doc.trim(),
      address: b.business.address.trim(),
      phone: b.business.phone.trim(),
      receipt_footer: b.business.receiptFooter.trim(),
      thanks: b.business.thanks.trim(),
    },
  };
}

/** Marca das páginas públicas (recibo e orçamento), como vem de `company_public_brand`. */
export interface PublicBrand {
  primary: string;
  secondary: string;
  font: BrandFont;
  corners: BrandCorners;
  businessName: string | null;
  doc: string | null;
  address: string | null;
  phone: string | null;
  receiptFooter: string | null;
  thanks: string | null;
}

export function parsePublicBrand(raw: unknown): PublicBrand | null {
  if (!raw || typeof raw !== 'object') return null;
  const b = raw as Record<string, unknown>;
  if (typeof b.primary !== 'string' || !isHex(b.primary)) return null;
  const opt = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null);
  return {
    primary: b.primary,
    secondary: typeof b.secondary === 'string' && isHex(b.secondary) ? b.secondary : EVO_BRAND.secondary,
    font: umDe(b.font, ['evo', 'serifa', 'arredondada'] as const, 'evo'),
    corners: umDe(b.corners, ['arredondado', 'reto'] as const, 'arredondado'),
    businessName: opt(b.business_name),
    doc: opt(b.doc),
    address: opt(b.address),
    phone: opt(b.phone),
    receiptFooter: opt(b.receipt_footer),
    thanks: opt(b.thanks),
  };
}

/** Iniciais do negócio para quando não há logo. */
export function brandInitials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || 'E'
  );
}
