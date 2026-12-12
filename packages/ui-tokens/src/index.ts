import tokens from '../tokens.json';

/**
 * Tokens de design do Evo, extraídos de apps/web/app/globals.css (fonte da verdade do visual).
 * Web e app usam os mesmos valores. Fonte única: tokens.json (também lido pelo Tailwind do app).
 */
export const colors = tokens.colors;

/** Raios em px. */
export const radius = tokens.radius;

/** Alvo de toque mínimo no app, em px. */
export const minTouchTarget = tokens.minTouchTarget;

/**
 * Escala tipográfica (as classes .t-* do globals.css da web). `tracking` é em em; `mono` usa IBM Plex Mono.
 */
export const typeScale = tokens.type;

/** Sombras (cor, opacidade, desfoque e deslocamento vertical em px; `elevation` é o equivalente no Android). */
export const shadows = tokens.shadows;

export type ColorToken = keyof typeof colors;
export type TypeToken = keyof typeof typeScale;
export type ShadowToken = keyof typeof shadows;
