import { FEATURES, PLAN_LABEL, hasFeature, hasModuleLevel, minPlanForModule, sectionOf, type LeveledModule, type MenuSection, type PlanId } from '@evo/core';
import {
  Bell,
  Boxes,
  Building2,
  CalendarClock,
  ChartColumn,
  FileClock,
  FileSpreadsheet,
  FileText,
  Gem,
  Globe,
  HandCoins,
  History,
  LayoutGrid,
  LifeBuoy,
  LineChart,
  Package,
  Palette,
  QrCode,
  Receipt,
  Rocket,
  ScanLine,
  Settings,
  Smile,
  Truck,
  UsersRound,
  Wallet,
  Workflow,
  type LucideIcon,
} from 'lucide-react-native';

import type { AlvoLiberar } from '@/ui/casca/Liberar';

export interface ItemMenu {
  rota: string;
  rotulo: string;
  icone: LucideIcon;
  /** Módulo de `company_modules` que a tela usa. */
  modulo?: LeveledModule | 'quotes';
  /** Recurso com plano mínimo. Fora do plano, o item aparece com cadeado. */
  recurso?: string;
  soDono?: boolean;
  soFuncionario?: boolean;
  /** Pede ver custo (relatório de compras). */
  veCusto?: boolean;
  secao?: MenuSection;
}

/** Telas da folha "Mais" (as da barra de abas ficam de fora). A ordem é a do menu da web. */
export const MENU: readonly ItemMenu[] = [
  { rota: '/funil', rotulo: 'Funil de clientes', icone: Workflow, modulo: 'funnel' },
  { rota: '/orcamentos', rotulo: 'Orçamentos', icone: FileText, modulo: 'quotes' },
  { rota: '/caixa', rotulo: 'Caixa', icone: Wallet, modulo: 'cash' },
  { rota: '/produtos', rotulo: 'Produtos', icone: Package, modulo: 'products' },
  { rota: '/estoque', rotulo: 'Estoque', icone: Boxes, modulo: 'stock' },
  { rota: '/fornecedores', rotulo: 'Fornecedores', icone: Truck, modulo: 'purchases' },
  { rota: '/compras', rotulo: 'Compras', icone: Receipt, modulo: 'purchases' },

  { rota: '/receber', rotulo: 'A receber', icone: HandCoins, modulo: 'sales' },
  { rota: '/cobrancas', rotulo: 'Cobranças', icone: QrCode, modulo: 'sales', recurso: 'cobranca' },
  { rota: '/pagar', rotulo: 'Contas a pagar', icone: CalendarClock, recurso: 'contas-pagar', soDono: true, secao: 'financeiro' },
  { rota: '/conciliacao', rotulo: 'Conciliação', icone: ScanLine, recurso: 'conciliacao', soDono: true },
  { rota: '/financeiro', rotulo: 'DRE e fluxo de caixa', icone: LineChart, recurso: 'dre-fluxo', soDono: true },
  { rota: '/relatorio-vendas', rotulo: 'Relatório de vendas', icone: ChartColumn, modulo: 'reports' },
  { rota: '/relatorio-compras', rotulo: 'Relatório de compras', icone: FileSpreadsheet, modulo: 'reports', veCusto: true },

  { rota: '/meu-painel', rotulo: 'Meu painel', icone: Smile, soFuncionario: true },
  { rota: '/equipe', rotulo: 'Equipe', icone: UsersRound, soDono: true },

  { rota: '/unidades', rotulo: 'Unidades', icone: Building2, recurso: 'filiais', soDono: true },
  { rota: '/site', rotulo: 'Meu site', icone: Globe, soDono: true },
  { rota: '/marca', rotulo: 'Perfil e marca', icone: Palette, soDono: true },
  { rota: '/implantacao', rotulo: 'Implantação', icone: Rocket, recurso: 'implantacao', soDono: true },
  { rota: '/suporte', rotulo: 'Suporte', icone: LifeBuoy },
  { rota: '/avisos', rotulo: 'Avisos', icone: Bell },
  { rota: '/modulos', rotulo: 'Módulos', icone: LayoutGrid, soDono: true },
  { rota: '/importar', rotulo: 'Importar planilha', icone: FileSpreadsheet, soDono: true },
  { rota: '/auditoria', rotulo: 'Registro de alterações', icone: History, soDono: true },
  { rota: '/historico', rotulo: 'Backup e histórico', icone: FileClock, recurso: 'backup-nuvem', soDono: true },
  { rota: '/planos', rotulo: 'Planos', icone: Gem, soDono: true },
  { rota: '/configuracoes', rotulo: 'Configurações', icone: Settings },
];

export interface ItemVisivel extends ItemMenu {
  /** Plano mínimo e o alvo da folha "Liberar", quando o plano atual não cobre. */
  trava?: { plano: string; alvo: AlvoLiberar };
}

/**
 * O que a pessoa vê no "Mais". Plano não esconde: põe cadeado. Módulo desligado (dentro do plano) some.
 * Funcionário só vê o que o perfil libera (ADR 0030).
 */
export function menuVisivel(o: { modulos: readonly string[]; plano: PlanId; dono: boolean; veCusto: boolean; podeRota: (r: string) => boolean }): ItemVisivel[] {
  return MENU.flatMap((i): ItemVisivel[] => {
    if (i.soDono && !o.dono) return [];
    if (i.soFuncionario && o.dono) return [];
    if (i.veCusto && !o.veCusto) return [];
    if (!o.podeRota(i.rota)) return [];
    if (i.recurso && !hasFeature(o.plano, i.recurso)) {
      const minimo = FEATURES.find((f) => f.id === i.recurso)?.minPlan ?? 'deluxe';
      return [{ ...i, trava: { plano: PLAN_LABEL[minimo], alvo: { tipo: 'recurso', recurso: i.recurso } } }];
    }
    if (i.modulo && i.modulo !== 'quotes' && !hasModuleLevel(o.plano, i.modulo)) {
      return [{ ...i, trava: { plano: PLAN_LABEL[minPlanForModule(i.modulo)], alvo: { tipo: 'modulo', modulo: i.modulo } } }];
    }
    return !i.modulo || o.modulos.includes(i.modulo) ? [i] : [];
  });
}

export const secaoDo = (i: ItemMenu): MenuSection => i.secao ?? sectionOf(i.rota);
