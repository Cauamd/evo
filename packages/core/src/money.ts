/** Valores em dinheiro são sempre centavos inteiros. */
export type Cents = number;

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** 12345 -> "R$ 123,45" */
export function formatBRL(cents: Cents): string {
  // Intl usa espaço não separável depois de "R$"; trocamos por espaço comum para textos e testes.
  return brl.format(cents / 100).replace(/ /g, ' ');
}

/** 1234567 -> "R$ 12 mil", usado em textos curtos como a projeção do limite do MEI. */
export function formatBRLCompacto(cents: Cents): string {
  const reais = cents / 100;
  if (Math.abs(reais) >= 1000) {
    const mil = Math.round(reais / 1000);
    return `R$ ${mil.toLocaleString('pt-BR')} mil`;
  }
  return formatBRL(cents);
}

/** Valor curto para eixo de gráfico: "R$ 850", "R$ 1,2 mil", "R$ 15 mil". */
export function formatEixo(cents: Cents): string {
  const reais = cents / 100;
  const sinal = reais < 0 ? '−' : '';
  const abs = Math.abs(reais);
  if (abs >= 1000) {
    const mil = abs / 1000;
    const texto =
      mil >= 10 ? String(Math.round(mil)) : mil.toFixed(1).replace('.', ',').replace(',0', '');
    return `${sinal}R$ ${texto} mil`;
  }
  return `${sinal}R$ ${Math.round(abs)}`;
}

/**
 * Teclado numérico de valor: cada dígito entra pela direita, como em maquininha.
 * "" -> 0, "5" -> 5 centavos, "1250" -> R$ 12,50.
 */
export function centsFromDigits(digits: string): Cents {
  const limpo = digits.replace(/\D/g, '').replace(/^0+/, '');
  if (!limpo) return 0;
  return Number.parseInt(limpo.slice(0, 11), 10);
}

/** Converte "12,50" ou "12.50" ou "12" para centavos. Retorna null se não for número. */
export function parseBRL(texto: string): Cents | null {
  const normalizado = texto
    .trim()
    .replace(/[R$\s]/g, '')
    .replace(/\./g, '')
    .replace(',', '.');
  if (!normalizado) return null;
  const valor = Number(normalizado);
  if (!Number.isFinite(valor)) return null;
  return Math.round(valor * 100);
}

/** valor × porcentagem, arredondado ao centavo. pct em pontos percentuais (3.5 = 3,5%). */
export function aplicarPct(cents: Cents, pct: number): Cents {
  return Math.round((cents * pct) / 100);
}

/** "3,5" ou "3.5%" -> 3.5. null se vazio, inválido ou fora de 0 a 99,99. */
export function lerPorcentagem(texto: string): number | null {
  const limpo = texto.replace(',', '.').replace('%', '').trim();
  if (!limpo) return null;
  const n = Number(limpo);
  if (!Number.isFinite(n) || n < 0 || n >= 100) return null;
  return n;
}
