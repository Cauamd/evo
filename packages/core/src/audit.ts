/** Registro de auditoria e avisos: textos para as telas. */

import { formatQuantity } from './catalog';
import { moduleInfo } from './modules';

export interface AuditEntry {
  id: number;
  createdAt: string;
  userId: string | null;
  userName: string;
  action: string;
  detail: Record<string, unknown>;
}

export type NotificationKind = 'stock_low' | 'receivable_due' | 'subscription' | 'birthday' | 'customer_idle' | 'charge_paid' | 'reminder_due' | 'site_lead' | 'support_reply' | 'training';

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  refId: string | null;
  createdAt: string;
  read: boolean;
}

const cents = (v: unknown): string => {
  const n = Number(v);
  return Number.isFinite(n) ? (n / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '—';
};
const str = (v: unknown): string => (v == null || v === '' ? '' : String(v));

const REASONS: Record<string, string> = { loss: 'perda', breakage: 'quebra', count: 'contagem', other: 'outro motivo' };

/** Frase curta de uma alteração, ex.: "Cancelou a venda #12 (R$ 70,00): cliente desistiu". */
export function auditText(e: Pick<AuditEntry, 'action' | 'detail'>): string {
  const d = e.detail;
  switch (e.action) {
    case 'sale.cancel':
      return `Cancelou a venda #${str(d.number)} (${cents(d.total_cents)})${d.reason ? `: ${str(d.reason)}` : ''}`;
    case 'purchase.cancel':
      return `Cancelou a compra #${str(d.number)} (${cents(d.total_cents)})${d.reason ? `: ${str(d.reason)}` : ''}`;
    case 'stock.adjust': {
      const q = Number(d.quantity);
      const motivo = REASONS[str(d.reason)] ?? str(d.reason);
      // Registros novos trazem unidade e nome; os antigos mostram o número em pt-BR, sem unidade.
      const qtd = d.unit ? formatQuantity(Math.abs(q), str(d.unit)) : Math.abs(q).toLocaleString('pt-BR', { maximumFractionDigits: 3 });
      const item = d.name ? ` de ${str(d.name)}` : '';
      return `${q < 0 ? `Tirou ${qtd}${item} do` : `Colocou ${qtd}${item} no`} estoque${motivo ? ` (${motivo})` : ''}${d.note ? `: ${str(d.note)}` : ''}`;
    }
    case 'product.price': {
      const partes: string[] = [];
      if (d.price_before !== d.price_after) partes.push(`preço ${cents(d.price_before)} para ${cents(d.price_after)}`);
      if (d.cost_before !== d.cost_after) partes.push(`custo ${cents(d.cost_before)} para ${cents(d.cost_after)}`);
      return `Mudou ${str(d.name)}: ${partes.join(', ')}`;
    }
    case 'settings.permissions':
      return 'Mudou o que os funcionários podem fazer';
    case 'settings.stock_policy':
      return d.after === 'block' ? 'Mudou a regra de venda sem estoque: de avisar para bloquear a venda' : 'Mudou a regra de venda sem estoque: de bloquear para avisar e deixar vender';
    case 'module.toggle':
      return `${d.enabled ? 'Ligou' : 'Desligou'} o módulo ${moduleInfo(str(d.module))?.label ?? str(d.module)}`;
    case 'member.change':
      return d.active_before !== d.active_after ? (d.active_after ? 'Reativou um membro da equipe' : 'Desativou um membro da equipe') : 'Mudou o papel de um membro da equipe';
    case 'member.remove':
      return 'Tirou um membro da equipe';
    case 'quote_approved':
      return `O cliente aprovou o orçamento nº ${str(d.quote)}`;
    case 'quote_declined':
      return `O cliente recusou o orçamento nº ${str(d.quote)}`;
    case 'quote_canceled':
      return `Cancelou o orçamento nº ${str(d.quote)}`;
    case 'stock.transfer':
      return 'Transferiu estoque entre unidades';
    case 'statement.import':
      return `Importou o extrato ${typeof d.file === 'string' ? d.file : ''}`.trim();
    case 'gateway.connect':
      return 'Ligou a conta Asaas de cobrança';
    case 'gateway.disconnect':
      return 'Desligou a conta Asaas de cobrança';
    case 'charge.create':
      return `Gerou a cobrança nº ${String(d.number ?? '')}`;
    case 'charge.cancel':
      return `Cancelou a cobrança nº ${String(d.number ?? '')}`;
    case 'charge.paid':
      return `Cobrança nº ${String(d.number ?? '')} paga pelo Asaas`;
    case 'charge.refunded':
      return `Cobrança nº ${String(d.number ?? '')} estornada no Asaas`;
    case 'brand.update':
      return 'Mudou a marca própria (cores e dados do recibo)';
    case 'brand.reset':
      return 'Voltou a marca para o padrão Evo';
    case 'site.publish':
      return 'Publicou o site do negócio';
    case 'site.unpublish':
      return 'Tirou o site do ar';
    case 'history.revert':
      return `Voltou uma alteração de ${String(d.title ?? '')}`;
    case 'backup.download':
      return 'Baixou o backup da empresa';
    default:
      return e.action;
  }
}

/** Para onde o aviso leva. */
export function notificationHref(n: Pick<AppNotification, 'kind'>): '/receber' | '/estoque' | '/clientes' | '/cobrancas' | '/cobrancas?aba=lembretes' | '/site?aba=contatos' | '/suporte' | '/implantacao' | '/' {
  if (n.kind === 'receivable_due') return '/receber';
  if (n.kind === 'charge_paid') return '/cobrancas';
  if (n.kind === 'reminder_due') return '/cobrancas?aba=lembretes';
  if (n.kind === 'site_lead') return '/site?aba=contatos';
  if (n.kind === 'support_reply') return '/suporte';
  if (n.kind === 'training') return '/implantacao';
  if (n.kind === 'birthday' || n.kind === 'customer_idle') return '/clientes';
  if (n.kind === 'stock_low') return '/estoque';
  return '/';
}
