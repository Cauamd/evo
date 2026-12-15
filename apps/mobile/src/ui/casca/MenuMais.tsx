import { FEATURES, PLAN_LABEL, ROUTE_ACCESS, activeModules, groupBySection, sectionOf, vocabLabel, type MenuSection } from '@evo/core';
import { useAuth, useModules, useCompany, usePermissions, useFeature, useVocab } from '@evo/data';
import { useRouter } from 'expo-router';
import {
  QrCode,
  ScanLine,
  LineChart,
  Bell,
  Boxes,
  CalendarClock,
  ChartColumn,
  FileSpreadsheet,
  FileText,
  Gem,
  History,
  Landmark,
  LayoutGrid,
  LogOut,
  Package,
  Settings,
  Receipt,
  Truck,
  UsersRound,
  Wallet,
  Workflow,
  type LucideIcon, Globe, FileClock, LifeBuoy, Rocket } from 'lucide-react-native';
import { View } from 'react-native';

import { rota } from '@/lib/ir';
import { Botao, Sheet, Texto } from '@/ui/evo';

import { Atalho } from './Atalho';

type Item = {
  chave: string;
  rotulo: string;
  icone: LucideIcon;
  rota: string;
  /** Plano mínimo, quando o plano atual não cobre. */
  plano?: string;
  /** Seção do menu quando a rota não diz (ex.: item travado que leva a /planos). */
  secao?: MenuSection;
};

/** Módulos que têm tela própria no app e a rota deles. Módulo sem tela (hoje, Equipe e folha) não aparece no Mais: funciona na web (F3). */
const TELAS: Record<string, Item> = {
  products: { chave: 'products', rotulo: 'Produtos', icone: Package, rota: '/produtos' },
  stock: { chave: 'stock', rotulo: 'Estoque', icone: Boxes, rota: '/estoque' },
  funnel: { chave: 'funnel', rotulo: 'Funil', icone: Workflow, rota: '/funil' },
  purchases: { chave: 'purchases', rotulo: 'Compras', icone: Receipt, rota: '/compras' },
  reports: { chave: 'reports', rotulo: 'Resumo', icone: ChartColumn, rota: '/resumo' },
  cash: { chave: 'cash', rotulo: 'Caixa', icone: Landmark, rota: '/caixa' },
  quotes: { chave: 'quotes', rotulo: 'Orçamentos', icone: FileText, rota: '/orcamentos' },
};
/** Vivem na barra de abas ou dentro de outra tela. */
const FORA_DO_MAIS = new Set(['sales', 'customers', 'customer_history', 'dashboard']);

/** Folha "Mais": os módulos ligados que não estão na barra, mais avisos e, para o dono, gestão. */
export function MenuMais({ aberta, aoFechar }: { aberta: boolean; aoFechar: () => void }) {
  const router = useRouter();
  const { signOut } = useAuth();
  const { active } = useCompany();
  const { modules } = useModules();
  const dono = active?.role === 'owner';
  const vocab = useVocab();
  const { can, canRoute, loading: carregandoAcesso } = usePermissions();
  const temPagar = useFeature('contas-pagar');
  const temDre = useFeature('dre-fluxo');
  const temConciliacao = useFeature('conciliacao');
  const temCobranca = useFeature('cobranca');
  const temSite = useFeature('landing-basica');
  const temHistorico = useFeature('backup-diario');
  const temImplantacao = useFeature('implantacao');
  const planoPagar = PLAN_LABEL[FEATURES.find((f) => f.id === 'contas-pagar')?.minPlan ?? 'completo'];

  const doModulo: Item[] = activeModules(modules)
    .filter((m) => !FORA_DO_MAIS.has(m.key))
    .flatMap((m) => {
      const tela = TELAS[m.key];
      return tela ? [tela] : [];
    });
  const todos: Item[] = [
    ...doModulo,
    ...(modules.includes('purchases') ? [{ chave: 'fornecedores', rotulo: 'Fornecedores', icone: Truck, rota: '/fornecedores' }] : []),
    ...(modules.includes('reports') && modules.includes('purchases') && can('see_costs') ? [{ chave: 'relatorio-compras', rotulo: 'Relatório de compras', icone: ChartColumn, rota: '/relatorio-compras' }] : []),
    ...(modules.includes('sales') ? [{ chave: 'receber', rotulo: 'A receber', icone: Wallet, rota: '/receber' }] : []),
    ...(modules.includes('sales') && temCobranca ? [{ chave: 'cobrancas', rotulo: 'Cobranças', icone: QrCode, rota: '/cobrancas' }] : []),
    ...(temSite ? [{ chave: 'site', rotulo: 'Meu site', icone: Globe, rota: '/site', secao: 'empresa' as const }] : []),
    { chave: 'avisos', rotulo: 'Avisos', icone: Bell, rota: '/avisos' },
    { chave: 'suporte', rotulo: 'Suporte', icone: LifeBuoy, rota: '/suporte' },
    { chave: 'configuracoes', rotulo: 'Configurações', icone: Settings, rota: '/configuracoes' },
    ...(dono
      ? [
          { chave: 'pagar', rotulo: 'Contas a pagar', icone: CalendarClock, rota: temPagar ? '/pagar' : '/planos', plano: temPagar ? undefined : planoPagar, secao: 'financeiro' as const },
          ...(temConciliacao ? [{ chave: 'conciliacao', rotulo: 'Conciliação', icone: ScanLine, rota: '/conciliacao', secao: 'financeiro' as const }] : []),
          { chave: 'financeiro', rotulo: 'DRE e fluxo de caixa', icone: LineChart, rota: temDre ? '/financeiro' : '/planos', plano: temDre ? undefined : PLAN_LABEL.deluxe, secao: 'financeiro' as const },
          { chave: 'equipe', rotulo: 'Usuários e convites', icone: UsersRound, rota: '/equipe' },
          ...(temImplantacao ? [{ chave: 'implantacao', rotulo: 'Implantação', icone: Rocket, rota: '/implantacao' }] : []),
          { chave: 'modulos', rotulo: 'Módulos', icone: LayoutGrid, rota: '/modulos' },
          ...(modules.includes('products') || modules.includes('customers') ? [{ chave: 'importar', rotulo: 'Importar planilha', icone: FileSpreadsheet, rota: '/importar' }] : []),
          { chave: 'auditoria', rotulo: 'Registro de alterações', icone: History, rota: '/auditoria' },
          ...(temHistorico ? [{ chave: 'historico', rotulo: 'Histórico de alterações', icone: FileClock, rota: '/historico' }] : []),
          { chave: 'planos', rotulo: 'Planos', icone: Gem, rota: '/planos' },
        ]
      : []),
  ];
  // Funcionário: só as telas que o perfil libera (ADR 0030); enquanto carrega, só o que não depende de perfil.
  const itens = todos.filter((i) => (carregandoAcesso ? !ROUTE_ACCESS[i.rota] : canRoute(i.rota)));

  return (
    <Sheet aberta={aberta} aoFechar={aoFechar} escura titulo="Mais" descricao="Todos os módulos do Evo">
      {/* Mesmas seções da barra lateral da web (MENU_SECTIONS em @evo/core). */}
      {groupBySection(itens, (i) => i.secao ?? sectionOf(i.rota)).map((g, gi) => (
        <View key={g.section} className={gi > 0 ? 'mt-4' : ''}>
          <Texto v="tag" cor="lavSuave" accessibilityRole="header" className="mb-2" style={{ textTransform: 'uppercase' }}>
            {g.label}
          </Texto>
          <View className="flex-row flex-wrap gap-2.5">
            {g.items.map((i) => (
              <View key={i.chave} style={{ width: '31.5%' }}>
                <Atalho
                  compacto
                  icone={i.icone}
                  rotulo={vocabLabel(i.rotulo, vocab)}
                  texto={i.plano ? `Plano ${i.plano}` : undefined}
                  onPress={() => {
                    aoFechar();
                    router.push(rota(i.rota));
                  }}
                />
              </View>
            ))}
          </View>
        </View>
      ))}
      <View className="mt-4">
        <Botao
          titulo="Sair da conta"
          variante="escuro"
          tamanho="lg"
          cheio
          icone={LogOut}
          onPress={() => {
            aoFechar();
            void signOut();
          }}
        />
      </View>
    </Sheet>
  );
}
