import { PAYROLL_STATUS_LABEL, computePayroll, formatBRL, formatDate, isoDay, parseQuantity, payrollDueDate, periodLabel, periodOf, receiptPayrollUrl, type PayrollStatus } from '@evo/core';
import { useCancelPayroll, useCompany, useEmployees, useMarkPayrollPaid, usePayrollAdvances, usePayrollHistory, usePreparePayroll, useSellerSales, type Employee, type PayrollPayment } from '@evo/data';
import { CalendarClock, Share2 } from 'lucide-react-native';
import { useState } from 'react';
import { Share, View } from 'react-native';

import { textoErro } from '@/lib/erro';
import { concluido } from '@/lib/haptica';
import { webBase } from '@/lib/web-url';
import { avisar, Aviso, Botao, Campo, Card, Chips, Confirmar, ErroTela, LinhaDado, ListaSkeleton, MiniBotao, Nota, Seletor, SeletorMes, Selo, Sheet, Texto, Vazio, type TomSelo } from '@/ui/evo';

const TOM: Record<PayrollStatus, TomSelo> = { scheduled: 'aviso', paid: 'sucesso', canceled: 'neutro' };
const primeiro = (n: string) => n.trim().split(' ')[0] ?? n;

type Lembrete = { funcionario: Employee; quando: 'hoje' | 'amanhã'; periodo: string };

/** Quem recebe hoje ou amanhã e ainda não está na agenda. */
function lembretes(equipe: Employee[], pagamentos: PayrollPayment[]): Lembrete[] {
  return (['hoje', 'amanhã'] as const).flatMap((quando, n) => {
    const dia = isoDay(new Date(Date.now() + n * 86_400_000));
    const periodo = periodOf(dia);
    return equipe
      .filter((e) => e.active && payrollDueDate(periodo, e.payDay) === dia && !pagamentos.some((p) => p.employeeId === e.id && p.period === periodo && p.status !== 'canceled'))
      .map((funcionario) => ({ funcionario, quando, periodo }));
  });
}

/** Soma base, comissão, vales e descontos e coloca o pagamento na agenda. Remonte com `key` a cada abertura. */
function FolhaPreparar({ aberta, aoFechar, funcionarioId, periodo }: { aberta: boolean; aoFechar: () => void; funcionarioId?: string; periodo?: string }) {
  const hoje = isoDay();
  const { data: todos = [] } = useEmployees();
  const ativos = todos.filter((e) => e.active);
  const { data: vales = [] } = usePayrollAdvances();
  const preparar = usePreparePayroll();
  const [id, setId] = useState(funcionarioId ?? '');
  const [mes, setMes] = useState(periodo ?? periodOf(hoje));
  const [dias, setDias] = useState('22');
  const [erro, setErro] = useState('');
  const e = ativos.find((x) => x.id === id) ?? ativos[0];
  const vendido = useSellerSales(mes);
  const abertos = vales.filter((a) => a.employeeId === e?.id && !a.paymentId);
  const soma = (k: 'advance' | 'discount') => abertos.filter((a) => a.kind === k).reduce((s, a) => s + a.amountCents, 0);
  const nDias = parseQuantity(dias) ?? 0;
  const vendasCents = (e && vendido.data?.get(e.id)) ?? 0;
  const conta = e
    ? computePayroll({ payType: e.payType, amountCents: e.amountCents, commissionPct: e.commissionPct, days: nDias, salesCents: vendasCents, advancesCents: soma('advance'), discountsCents: soma('discount') })
    : null;
  const salvar = () => {
    if (!e || !conta) return;
    if (e.payType === 'daily' && (!Number.isInteger(nDias) || nDias < 1 || nDias > 31)) return setErro('Diga os dias trabalhados, de 1 a 31.');
    setErro('');
    preparar.mutate(
      { employeeId: e.id, period: mes, ...(e.payType === 'daily' ? { days: nDias } : {}) },
      {
        onSuccess: () => {
          concluido();
          avisar(`Pagamento de ${primeiro(e.name)} na agenda`, { detalhe: `${formatBRL(conta.totalCents)} para ${formatDate(payrollDueDate(mes, e.payDay))}` });
          aoFechar();
        },
        onError: (x) => setErro(textoErro(x)),
      },
    );
  };
  return (
    <Sheet
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Preparar pagamento"
      descricao="Somo salário ou diárias e a comissão do mês, e tiro vales e descontos em aberto."
      rodape={<Botao titulo="Colocar na agenda" tamanho="lg" cheio carregando={preparar.isPending} desabilitado={!e || vendido.isLoading} onPress={salvar} />}>
      <View className="gap-4">
        <Seletor rotulo="Funcionário" valor={e?.id ?? ''} onChange={setId} opcoes={ativos.map((x) => ({ id: x.id, rotulo: x.name, ...(x.role ? { detalhe: x.role } : {}) }))} />
        <SeletorMes rotulo="Mês" valor={mes} onChange={setMes} hoje={hoje} />
        {e?.payType === 'daily' ? <Campo rotulo="Dias trabalhados" mono keyboardType="number-pad" maxLength={2} selectTextOnFocus value={dias} onChangeText={setDias} /> : null}
        {conta ? (
          <Card>
            <LinhaDado rotulo="Base" valor={formatBRL(conta.baseCents)} />
            <LinhaDado rotulo={`Comissão (vendas ${formatBRL(vendasCents)})`} valor={formatBRL(conta.commissionCents)} />
            <LinhaDado rotulo="Vales" valor={formatBRL(conta.advancesCents ? -conta.advancesCents : 0)} />
            <LinhaDado rotulo="Descontos" valor={formatBRL(conta.discountsCents ? -conta.discountsCents : 0)} />
            <View className="mt-1 border-t border-line-light pt-1">
              <LinhaDado forte rotulo="Total" valor={formatBRL(conta.totalCents)} />
            </View>
          </Card>
        ) : null}
        {erro ? <Aviso tom="erro" texto={erro} /> : null}
      </View>
    </Sheet>
  );
}

/** Aba Agenda: lembretes, pagamentos preparados, baixa e recibo. */
export function Agenda({ equipe }: { equipe: Employee[] }) {
  const { active } = useCompany();
  const historico = usePayrollHistory();
  const pagar = useMarkPayrollPaid();
  const cancelar = useCancelPayroll();
  const [filtro, setFiltro] = useState<'todos' | PayrollStatus>('todos');
  const [preparo, setPreparo] = useState<{ chave: number; aberta: boolean; id?: string; periodo?: string }>({ chave: 0, aberta: false });
  const [cancelando, setCancelando] = useState<PayrollPayment | null>(null);
  const pagamentos = historico.data ?? [];
  const lista = pagamentos.filter((p) => filtro === 'todos' || p.status === filtro);
  const nome = (id: string) => equipe.find((e) => e.id === id)?.name ?? 'Funcionário';
  const ativos = equipe.some((e) => e.active);
  const abrir = (id?: string, periodo?: string) => setPreparo((p) => ({ chave: p.chave + 1, aberta: true, ...(id ? { id } : {}), ...(periodo ? { periodo } : {}) }));

  const recibo = (p: PayrollPayment) => {
    const base = webBase();
    if (!base) return avisar('Não deu para montar o link do recibo', { tom: 'erro', detalhe: 'Falta o endereço do sistema nas configurações do app.' });
    void Share.share({ message: `Recibo de pagamento de ${nome(p.employeeId)}, ${periodLabel(p.period)}, ${active?.name ?? ''}: ${receiptPayrollUrl(base, p.publicCode)}` }).catch(() => undefined);
  };

  return (
    <View className="gap-4">
      {lembretes(equipe, pagamentos).map((r) => (
        <Aviso key={`${r.funcionario.id}${r.quando}`} tom="aviso" texto={`Pagamento de ${primeiro(r.funcionario.name)} vence ${r.quando} (${periodLabel(r.periodo)}).`}>
          <View className="flex-row">
            <MiniBotao titulo="Preparar agora" onPress={() => abrir(r.funcionario.id, r.periodo)} />
          </View>
        </Aviso>
      ))}
      <Botao titulo="Preparar pagamento" variante="secundario" cheio icone={CalendarClock} desabilitado={!ativos} onPress={() => abrir()} />
      <Chips
        rotulo="Filtrar por situação"
        valor={filtro}
        onChange={setFiltro}
        opcoes={[
          { id: 'todos', rotulo: 'Todos', contagem: pagamentos.length },
          ...(['scheduled', 'paid', 'canceled'] as const).map((id) => ({ id, rotulo: PAYROLL_STATUS_LABEL[id], contagem: pagamentos.filter((p) => p.status === id).length })),
        ]}
      />
      {historico.isLoading ? (
        <ListaSkeleton />
      ) : historico.isError ? (
        <ErroTela texto="Não deu para carregar a agenda." onTentar={() => void historico.refetch()} />
      ) : lista.length === 0 ? (
        <Vazio icone={CalendarClock} titulo="Nada na agenda" texto={ativos ? 'Prepare o pagamento do mês e eu calculo comissão, vales e descontos.' : 'Cadastre quem trabalha com você em Pessoas para preparar o pagamento.'} />
      ) : (
        lista.map((p) => (
          <Card key={p.id}>
            <View className="flex-row items-start justify-between gap-3">
              <View className="min-w-0 flex-1">
                <Texto v="corpo" peso={500} numberOfLines={1}>
                  {nome(p.employeeId)}
                </Texto>
                <Texto v="legenda" cor="inkSoft">
                  {periodLabel(p.period)} · {p.status === 'paid' && p.paidAt ? `pago ${formatDate(p.paidAt)}` : `vence ${formatDate(p.dueDate)}`}
                </Texto>
              </View>
              <Selo texto={PAYROLL_STATUS_LABEL[p.status]} tom={TOM[p.status]} />
            </View>
            <Texto v="dado" className="mt-2" style={{ fontSize: 22, lineHeight: 30 }}>
              {formatBRL(p.totalCents)}
            </Texto>
            {p.status === 'scheduled' ? (
              <View className="mt-3 flex-row flex-wrap gap-2">
                <MiniBotao
                  titulo="Marcar pago"
                  tom="cheio"
                  carregando={pagar.isPending && pagar.variables === p.id}
                  onPress={() =>
                    pagar.mutate(p.id, {
                      onSuccess: () => {
                        concluido();
                        avisar('Marcado como pago', { detalhe: 'O recibo já está disponível.' });
                      },
                      onError: (e) => avisar('Não deu para marcar', { tom: 'erro', detalhe: textoErro(e) }),
                    })
                  }
                />
                <MiniBotao titulo="Cancelar" tom="perigo" onPress={() => setCancelando(p)} />
              </View>
            ) : p.status === 'paid' ? (
              <View className="mt-3 flex-row">
                <MiniBotao titulo="Enviar recibo" icone={Share2} onPress={() => recibo(p)} />
              </View>
            ) : null}
          </Card>
        ))
      )}
      <Nota texto="A agenda organiza quanto e quando pagar. Não substitui folha de pagamento, eSocial nem obrigações trabalhistas." />
      <FolhaPreparar
        key={preparo.chave}
        aberta={preparo.aberta}
        aoFechar={() => setPreparo((p) => ({ ...p, aberta: false }))}
        {...(preparo.id ? { funcionarioId: preparo.id } : {})}
        {...(preparo.periodo ? { periodo: preparo.periodo } : {})}
      />
      <Confirmar
        aberta={!!cancelando}
        aoFechar={() => setCancelando(null)}
        titulo="Cancelar este pagamento?"
        texto="Vales e descontos abatidos voltam a ficar em aberto."
        rotuloConfirmar="Cancelar pagamento"
        carregando={cancelar.isPending}
        onConfirmar={() => {
          if (!cancelando) return;
          cancelar.mutate(cancelando.id, {
            onSuccess: () => avisar('Pagamento cancelado', { detalhe: 'Vales e descontos voltaram a ficar em aberto.' }),
            onError: (e) => avisar('Não deu para cancelar', { tom: 'erro', detalhe: textoErro(e) }),
            onSettled: () => setCancelando(null),
          });
        }}
      />
    </View>
  );
}
