/** Meu painel do funcionário (F4 T3): progresso da meta e a frase do dia. */

/** Percentual da meta (inteiro, sem teto). Sem meta = null. */
export function goalPercent(monthCents: number, goalCents: number): number | null {
  if (!goalCents || goalCents <= 0) return null;
  return Math.max(0, Math.round((monthCents / goalCents) * 100));
}

/** Frase do topo do painel conforme o andamento da meta. */
export function panelLine(pct: number | null, name: string): string {
  const p = pct ?? 0;
  if (p >= 100) return `${name}, meta batida! Daqui pra frente é bônus.`;
  if (p >= 70) return `Falta pouco para a meta, ${name}. Bora fechar o mês bonito.`;
  if (p > 0) return `Bom ritmo, ${name}. Cada venda conta.`;
  return `Dia novo, ${name}. Que tal começar pela primeira venda?`;
}
