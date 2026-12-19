import {
  CalendarClock,
  Boxes,
  Building2,
  FileBarChart,
  FilePlus2,
  FileSpreadsheet,
  HandCoins,
  KanbanSquare,
  LayoutDashboard,
  LineChart,
  Package,
  QrCode,
  Receipt,
  ScanLine,
  ShoppingBag,
  Truck,
  Users,
  Smile,
  UsersRound,
  Wallet,
  type LucideIcon, Globe, LifeBuoy, Rocket } from "lucide-react";
import { groupBySection, sectionOf, type MenuSection, type ModuleKey } from "@evo/core";

/** Seções do menu: as mesmas do app (`MENU_SECTIONS` e `sectionOf` em @evo/core). */
export type NavSection = MenuSection;

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Módulo ligado em company_modules. Sem módulo: aparece para todos (respeitando ownerOnly/staffOnly). */
  module?: ModuleKey;
  /** Recurso com plano mínimo (plan_features): fora do plano, o item aparece com cadeado e abre a prévia bloqueada. */
  feature?: string;
  /** Só o dono vê. */
  ownerOnly?: boolean;
  /** Só funcionário vê. */
  staffOnly?: boolean;
  tour?: string;
}

export const NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, module: "dashboard" },
  { href: "/funil", label: "Funil de clientes", icon: KanbanSquare, module: "funnel", tour: "nav-funil" },
  { href: "/vendas", label: "Vendas", icon: ShoppingBag, module: "sales", tour: "nav-vendas" },
  { href: "/orcamentos", label: "Orçamentos", icon: FilePlus2, module: "quotes" },
  { href: "/caixa", label: "Caixa", icon: Wallet, module: "cash", tour: "nav-caixa" },
  { href: "/clientes", label: "Clientes", icon: Users, module: "customers", tour: "nav-clientes" },
  { href: "/produtos", label: "Produtos", icon: Package, module: "products", tour: "nav-produtos" },
  { href: "/estoque", label: "Estoque", icon: Boxes, module: "stock", tour: "nav-estoque" },
  { href: "/fornecedores", label: "Fornecedores", icon: Truck, module: "purchases" },
  { href: "/compras", label: "Compras", icon: Receipt, module: "purchases" },

  { href: "/receber", label: "A receber", icon: HandCoins, module: "sales" },
  { href: "/cobrancas", label: "Cobranças", icon: QrCode, module: "sales", feature: "cobranca", tour: "nav-cobrancas" },
  { href: "/pagar", label: "Contas a pagar", icon: CalendarClock, module: "purchases" },
  { href: "/conciliacao", label: "Conciliação", icon: ScanLine, feature: "conciliacao", ownerOnly: true },
  { href: "/financeiro", label: "DRE e fluxo de caixa", icon: LineChart, feature: "dre-fluxo", ownerOnly: true, tour: "nav-financeiro" },
  { href: "/relatorio-vendas", label: "Relatório de Vendas", icon: FileBarChart, module: "reports" },
  { href: "/relatorio-compras", label: "Relatório de Compras", icon: FileSpreadsheet, module: "reports" },

  { href: "/meu-painel", label: "Meu painel", icon: Smile, staffOnly: true },
  { href: "/equipe", label: "Equipe", icon: UsersRound, module: "payroll", tour: "nav-equipe" },
  { href: "/unidades", label: "Unidades", icon: Building2, feature: "filiais", ownerOnly: true, tour: "nav-unidades" },
  { href: "/site", label: "Meu site", icon: Globe, feature: "landing-basica", tour: "nav-site" },
  { href: "/implantacao", label: "Implantação", icon: Rocket, feature: "implantacao", ownerOnly: true },
  { href: "/suporte", label: "Suporte", icon: LifeBuoy },
];

/** Agrupa os itens visíveis nas seções, na ordem de MENU_SECTIONS, sem seção vazia. */
export function groupNav<T extends Pick<NavItem, "href">>(items: T[]): { section: NavSection; label: string; items: T[] }[] {
  return groupBySection(items, (i) => sectionOf(i.href));
}

/**
 * Itens que esta pessoa vê: módulo ligado, dono/funcionário e, para o funcionário, as telas que o perfil libera (ADR 0030).
 * O plano não esconde: só põe cadeado.
 */
export function visibleNav(opts: { modules: readonly string[]; owner: boolean; canRoute?: (href: string) => boolean }): NavItem[] {
  return NAV.filter((n) => {
    if (n.ownerOnly && !opts.owner) return false;
    if (n.staffOnly && opts.owner) return false;
    if (opts.canRoute && !opts.canRoute(n.href)) return false;
    return !n.module || opts.modules.includes(n.module);
  });
}

export const PAGE_TITLES: Record<string, string> = {
  ...Object.fromEntries(NAV.map((n) => [n.href, n.label])),
  "/planos": "Planos",
  "/configuracoes": "Configurações",
  "/perfil": "Perfil e marca",
  "/auditoria": "Registro de alterações",
  "/assinatura": "Assinatura",
  "/importar": "Importar planilha",
  "/comecar": "Começar",
  "/bem-vindo": "Perfil do negócio",
};

/** Rotas que pertencem a um módulo, mas não são itens do menu. */
export const moduleForPath = (path: string) => NAV.find((n) => path === n.href || path.startsWith(n.href + "/"))?.module;

/** Primeira tela de quem entra: o primeiro item do menu entre os módulos ligados. */
export function homeHref(activeModules: readonly string[], canRoute: (href: string) => boolean = () => true): string {
  return NAV.find((n) => !!n.module && activeModules.includes(n.module) && canRoute(n.href))?.href ?? "/configuracoes";
}
