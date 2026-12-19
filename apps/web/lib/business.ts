import { vocabulary, vocabLabel, type Pain, type SalesChannel, type TeamSize, type Vocabulary } from "@evo/core";
import { planById, type PlanTier } from "./plans";

/** Regras puras do perfil do negócio usadas só na web: sugestão de plano, módulos em destaque e widgets. */
export interface BusinessAnswers {
  pains: readonly string[];
  salesChannels: readonly string[];
  teamSize: string | null | undefined;
}

const HEALTH = /(?<!\p{L})(cl[ií]nica|consult[oó]rio|odonto|dentista|fisio|psic[oó]|nutri|terap|sa[uú]de|m[eé]dic|pilates)/iu;
const SCHOOL = /(?<!\p{L})(aulas?|curso|escola|professora?|personal|ensino|idiomas?|refor[cç]o|m[uú]sica)(?!\p{L})/iu;

/** Sugere como chamar quem compra a partir do que a pessoa escreveu (só sugestão; quem manda é a escolha dela). */
export function guessCustomerTerm(text: string): "cliente" | "paciente" | "aluno" {
  if (SCHOOL.test(text)) return "aluno";
  if (HEALTH.test(text)) return "paciente";
  return "cliente";
}

/** Itens do menu por dor e por jeito de vender. */
const PAIN_HREFS: Record<Pain, string[]> = {
  stock: ["/estoque", "/produtos", "/compras"],
  profit: ["/caixa", "/relatorio-vendas", "/vendas"],
  collect: ["/vendas", "/clientes"],
  contacts: ["/clientes", "/funil"],
  team: ["/equipe"],
};
const CHANNEL_HREFS: Record<SalesChannel, string[]> = {
  counter: ["/vendas", "/caixa"],
  social: ["/funil", "/clientes"],
  online: ["/vendas", "/produtos"],
  order: ["/funil", "/vendas"],
};

/** Telas em ordem de importância para este negócio (resumo do perfil). */
export function recommendedScreens(p: BusinessAnswers, max = 6): string[] {
  const out = ["/dashboard"];
  for (const pain of p.pains) out.push(...(PAIN_HREFS[pain as Pain] ?? []));
  for (const ch of p.salesChannels) out.push(...(CHANNEL_HREFS[ch as SalesChannel] ?? []));
  if (p.teamSize && p.teamSize !== "solo") out.push("/equipe");
  out.push("/vendas", "/clientes", "/produtos");
  return [...new Set(out)].slice(0, max);
}

export interface PlanSuggestion {
  plan: PlanTier;
  reason: string;
}

export function recommendPlan(p: BusinessAnswers): PlanSuggestion {
  const grande = (p.teamSize as TeamSize | null) === "4-plus";
  if (grande && p.pains.includes("team")) {
    return { plan: "deluxe", reason: "Com 4 pessoas ou mais, pagar a equipe por Pix com aprovação e ter usuários ilimitados evita erro e economiza tempo." };
  }
  if (p.pains.includes("team") || grande || p.salesChannels.includes("online") || p.pains.length >= 3) {
    return { plan: "completo", reason: `Você tem gente ajudando ou vende em vários lugares: o Completo traz Equipe, ${planById("completo").limits.usuarios} usuários e desconto na landing page.` };
  }
  if (p.pains.some((x) => x === "stock" || x === "profit" || x === "collect") || (p.teamSize && p.teamSize !== "solo")) {
    return { plan: "pro", reason: "Sem limites, com Estoque e Caixa e todos os módulos no Básico." };
  }
  return { plan: "essencial", reason: "Para começar a organizar clientes e vendas, o Essencial é grátis e dá conta." };
}

export type WidgetId = "estoque" | "lucro" | "a-receber" | "funil" | "equipe" | "caixa";

/** Blocos "para o seu negócio" do Dashboard. */
export function dashboardWidgets(p: BusinessAnswers): WidgetId[] {
  const map: Record<Pain, WidgetId> = { stock: "estoque", profit: "lucro", collect: "a-receber", contacts: "funil", team: "equipe" };
  const out: WidgetId[] = p.pains.map((x) => map[x as Pain]).filter(Boolean);
  if (p.salesChannels.includes("counter")) out.push("caixa");
  if (p.teamSize && p.teamSize !== "solo") out.push("equipe");
  if (!out.length) out.push("lucro", "a-receber", "estoque");
  return [...new Set(out)].slice(0, 4);
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Vocabulário com as formas em maiúscula e o rótulo do menu (inclui "Funil de clientes"). */
export function webVocab(v: Vocabulary) {
  return {
    ...v,
    Customer: cap(v.customer),
    Customers: cap(v.customers),
    Product: cap(v.product),
    Products: cap(v.products),
    navLabel: (label: string) => vocabLabel(label, v).replace("Funil de clientes", `Funil de ${v.customers}`),
  };
}
export type WebVocab = ReturnType<typeof webVocab>;
export const buildVocab = (segment: string | null, term: "auto" | "cliente" | "paciente" | "aluno") => webVocab(vocabulary(segment, term));
