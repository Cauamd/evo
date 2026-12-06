import {
  FileBarChart,
  FileSpreadsheet,
  KanbanSquare,
  LayoutDashboard,
  Package,
  Receipt,
  ShoppingBag,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { ModuleId } from "./types";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  module: ModuleId;
  tour?: string;
}

export const NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, module: "dashboard" },
  { href: "/funil", label: "Funil de clientes", icon: KanbanSquare, module: "funil", tour: "nav-funil" },
  { href: "/vendas", label: "Vendas", icon: ShoppingBag, module: "vendas", tour: "nav-vendas" },
  { href: "/relatorio-vendas", label: "Relatório de Vendas", icon: FileBarChart, module: "relatorio-vendas" },
  { href: "/clientes", label: "Clientes", icon: Users, module: "clientes" },
  { href: "/produtos", label: "Produtos", icon: Package, module: "produtos" },
  { href: "/fornecedores", label: "Fornecedores", icon: Truck, module: "fornecedores" },
  { href: "/compras", label: "Compras", icon: Receipt, module: "compras" },
  { href: "/relatorio-compras", label: "Relatório de Compras", icon: FileSpreadsheet, module: "relatorio-compras" },
];

export const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/funil": "Funil de clientes",
  "/vendas": "Vendas",
  "/relatorio-vendas": "Relatório de Vendas",
  "/clientes": "Clientes",
  "/produtos": "Produtos",
  "/fornecedores": "Fornecedores",
  "/compras": "Compras",
  "/relatorio-compras": "Relatório de Compras",
  "/planos": "Planos",
  "/configuracoes": "Configurações",
};

export const moduleForPath = (path: string) => NAV.find((n) => path === n.href || path.startsWith(n.href + "/"))?.module;
