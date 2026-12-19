/** Busca sem acento e sem diferença de maiúscula: "Joao" acha "João". Regra pura, usada na busca global (Ctrl K). */

export function normalizeSearch(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

/** Todas as palavras digitadas precisam aparecer em algum dos textos. Busca vazia acha tudo. */
export function matchesSearch(query: string, ...texts: (string | null | undefined)[]): boolean {
  const words = normalizeSearch(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const alvo = normalizeSearch(texts.filter(Boolean).join(' '));
  return words.every((w) => alvo.includes(w));
}
