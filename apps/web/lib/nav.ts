import {
  CalendarClock,
  Boxes,
  FileBarChart,
  FilePlus2,
  FileSpreadsheet,
  HandCoins,
  KanbanSquare,
  LayoutDashboard,
  Package,
  Receipt,
  ShoppingBag,
  Truck,
  Users,
  UsersRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { ModuleKey } from "@evo/core";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  module: ModuleKey;
  tour?: string;
}

export const NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, module: "dashboard" },
  { href: "/funil", label: "Funil de clientes", icon: KanbanSquare, module: "funnel", tour: "nav-funil" },
  { href: "/vendas", label: "Vendas", icon: ShoppingBag, module: "sales", tour: "nav-vendas" },
  { href: "/orcamentos", label: "Orçamentos", icon: FilePlus2, module: "quotes" },
  { href: "/receber", label: "A receber", icon: HandCoins, module: "sales" },
  { href: "/relatorio-vendas", label: "Relatório de Vendas", icon: FileBarChart, module: "reports" },
  { href: "/pagar", label: "Contas a pagar", icon: CalendarClock, module: "purchases" },
  { href: "/equipe", label: "Equipe", icon: UsersRound, module: "payroll" },
  { href: "/clientes", label: "Clientes", icon: Users, module: "customers" },
  { href: "/produtos", label: "Produtos", icon: Package, module: "products" },
  { href: "/caixa", label: "Caixa", icon: Wallet, module: "cash" },
  { href: "/estoque", label: "Estoque", icon: Boxes, module: "stock" },
  { href: "/fornecedores", label: "Fornecedores", icon: Truck, module: "purchases" },
  { href: "/compras", label: "Compras", icon: Receipt, module: "purchases" },
  { href: "/relatorio-compras", label: "Relatório de Compras", icon: FileSpreadsheet, module: "reports" },
];

export const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/funil": "Funil de clientes",
  "/vendas": "Vendas",
  "/orcamentos": "Orçamentos",
  "/receber": "A receber",
  "/relatorio-vendas": "Relatório de Vendas",
  "/pagar": "Contas a pagar",
  "/equipe": "Equipe",
  "/clientes": "Clientes",
  "/produtos": "Produtos",
  "/caixa": "Caixa",
  "/estoque": "Estoque",
  "/fornecedores": "Fornecedores",
  "/compras": "Compras",
  "/relatorio-compras": "Relatório de Compras",
  "/planos": "Planos",
  "/configuracoes": "Configurações",
  "/auditoria": "Registro de alterações",
  "/assinatura": "Assinatura",
  "/importar": "Importar planilha",
  "/comecar": "Começar",
  "/bem-vindo": "Perfil do negócio",
};

/** Rotas que pertencem a um módulo, mas não são itens do menu. */
export const moduleForPath = (path: string) => NAV.find((n) => path === n.href || path.startsWith(n.href + "/"))?.module;

/** Primeira tela de quem entra: o primeiro item do menu entre os módulos ligados. */
export function homeHref(activeModules: readonly string[]): string {
  return NAV.find((n) => activeModules.includes(n.module))?.href ?? "/configuracoes";
}
