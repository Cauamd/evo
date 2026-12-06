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

export type ColorToken = keyof typeof colors;
