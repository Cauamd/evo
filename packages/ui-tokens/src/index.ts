/**
 * Tokens de design do Evo, extraídos de apps/web/app/globals.css (fonte da verdade do visual).
 * Web e app usam os mesmos valores; se mudar aqui, mude lá (e vice-versa).
 */
export const colors = {
  base: '#0a0b1e',
  surface1: '#12143a',
  surface2: '#1b1e4a',
  borderStrong: '#2b3062',
  indigo: '#363b6c',
  lavClara: '#eaedfe',
  lavSuave: '#c6c9e7',
  lavDeco: '#a8a3e3',
  brand: '#5f63f2',
  coral: '#ff8a4c',
  coralHover: '#ff9d68',
  coralPress: '#e8733a',
  sucesso: '#5fd3a0',
  sucessoInk: '#1f9d6b',
  aviso: '#f5c451',
  avisoInk: '#8a6100',
  erro: '#ff6b7a',
  erroInk: '#d93a4c',
  info: '#8fa8ff',
  infoInk: '#3d55c4',
  ink: '#0a0b1e',
  inkSoft: '#4a4f7d',
} as const;

/** Raios em px. */
export const radius = { tag: 6, ctl: 10, dd: 14, card: 20, panel: 28 } as const;

/** Alvo de toque mínimo no app, em px. */
export const minTouchTarget = 44;

export type ColorToken = keyof typeof colors;
