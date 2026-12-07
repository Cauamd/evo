import type { ModuleId, PlanId } from "./types";

export const EVO_CONTACT = {
  whatsapp: "5514991121573",
  whatsappLabel: "(14) 99112-1573",
  email: "evo.com.br@gmail.com",
  instagram: "@evo_sistemas",
  instagramUrl: "https://instagram.com/evo_sistemas",
};

export function evoWhatsApp(message: string) {
  return `https://wa.me/${EVO_CONTACT.whatsapp}?text=${encodeURIComponent(message)}`;
}

export interface Plan {
  id: Exclude<PlanId, "teste">;
  name: string;
  audience: string;
  /** Valor mensal em reais. null = "Valor sob consulta" (a Evo passa o valor no WhatsApp). */
  price: number | null;
  features: string[];
  modules: ModuleId[];
  highlight?: boolean;
}

const ESSENCIAL_MODULES: ModuleId[] = ["dashboard", "clientes", "produtos", "vendas"];
const PRO_MODULES: ModuleId[] = [
  ...ESSENCIAL_MODULES,
  "funil",
  "fornecedores",
  "compras",
  "relatorio-vendas",
  "relatorio-compras",
];

export const PLANS: Plan[] = [
  {
    id: "essencial",
    name: "Essencial",
    audience: "Para quem está começando a organizar as vendas.",
    price: null,
    modules: ESSENCIAL_MODULES,
    features: ["Dashboard do negócio", "Cadastro de clientes", "Produtos e estoque", "Registro de vendas"],
  },
  {
    id: "pro",
    name: "Pro",
    audience: "Para quem quer controlar vendas, compras e clientes num lugar só.",
    price: null,
    highlight: true,
    modules: PRO_MODULES,
    features: [
      "Tudo do Essencial",
      "Funil de clientes",
      "Fornecedores e onde compram",
      "Compras e contas a pagar",
      "Relatórios de vendas e compras",
    ],
  },
  {
    id: "completo",
    name: "Completo",
    audience: "Para quem quer a Evo do lado, do primeiro dia em diante.",
    price: null,
    modules: PRO_MODULES,
    features: [
      "Tudo do Pro",
      "Suporte prioritário no WhatsApp",
      "Acompanhamento na implantação",
      "Ajuda para importar seus dados",
    ],
  },
];

export const PLAN_LABEL: Record<PlanId, string> = {
  teste: "Teste grátis",
  essencial: "Essencial",
  pro: "Pro",
  completo: "Completo",
};

/** O teste grátis libera todos os módulos para o cliente conhecer o sistema. */
export function modulesForPlan(plan: PlanId): ModuleId[] {
  if (plan === "teste") return PRO_MODULES;
  return PLANS.find((p) => p.id === plan)?.modules ?? ESSENCIAL_MODULES;
}

export function planPriceLabel(price: number | null) {
  if (price === null) return "Valor sob consulta";
  return `R$ ${price.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/mês`;
}

/** Plano mínimo que libera um módulo (para o modal de módulo travado) */
export function minPlanFor(module: ModuleId): Plan {
  return PLANS.find((p) => p.modules.includes(module)) ?? PLANS[1];
}

export interface ModuleOffer {
  id: string;
  name: string;
  description: string;
  icon: string;
}

/** Aba "Só módulos" na página de planos */
export const MODULE_OFFERS: ModuleOffer[] = [
  { id: "dashboard", name: "Dashboard", description: "Seu caixa do mês e do ano num relance.", icon: "LayoutDashboard" },
  { id: "funil", name: "Funil de clientes", description: "Veja quem está conversando e quem já fechou.", icon: "KanbanSquare" },
  { id: "vendas", name: "Vendas", description: "Registre vendas e baixe o estoque sozinho.", icon: "ShoppingBag" },
  { id: "clientes", name: "Clientes", description: "Cada cliente com contato e histórico.", icon: "Users" },
  { id: "produtos", name: "Produtos", description: "Preços e estoque sempre em dia.", icon: "Package" },
  { id: "fornecedores", name: "Fornecedores", description: "Onde comprar cada item, com o link.", icon: "Truck" },
  { id: "compras", name: "Compras", description: "Contas a pagar e entrada no estoque.", icon: "Receipt" },
  { id: "relatorios", name: "Relatórios", description: "Vendas e compras por período, com CSV.", icon: "FileBarChart" },
];
