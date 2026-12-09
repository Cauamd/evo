import { PAYABLE_STATUS_LABEL, formatBRL, formatDate, isoDay, payableDueText, payableStatus, payableTotals, type PayableStatus } from '@evo/core';
import { useAddPayable, useFeature, useMarkPayablePaid, usePayables, usePermissions } from '@evo/data';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Modal, ScrollView, Text, View } from 'react-native';

import { rota } from '@/lib/ir';
import { Botao, Aviso } from '@/ui/primitives';
import { BotaoIcone, CampoValor, Entrada, ErroCarregar, Item, Selo, Tela, Vazio } from '@/ui/kit';

const TOM: Record<PayableStatus, 'sucesso' | 'erro' | 'aviso' | 'neutro'> = { paid: 'sucesso', overdue: 'erro', due_soon: 'aviso', open: 'neutro' };

/** Contas a pagar: plano Completo, só o dono. */
export default function Pagar() {
  const router = useRouter();
  const permitido = useFeature('contas-pagar');
  const { isOwner } = usePermissions();
  const { data = [], isLoading, isError, refetch } = usePayables();
  const pagar = useMarkPayablePaid();
  const adicionar = useAddPayable();
  const [aberto, setAberto] = useState(false);
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState(0);
  const [vence, setVence] = useState(isoDay());
  const [erro, setErro] = useState('');
  const hoje = isoDay();

  if (!isOwner) return <Tela titulo="Contas a pagar"><Vazio titulo="Só o dono vê as contas" texto="Peça ao dono da empresa para lançar e acompanhar." /></Tela>;
  if (!permitido)
    return (
      <Tela titulo="Contas a pagar">
        <Vazio titulo="Faz parte do plano Completo" texto="Lance aluguel, fornecedores e boletos e veja o que vence primeiro." acao={<Botao titulo="Ver planos" onPress={() => router.push(rota('/planos'))} />} />
      </Tela>
    );

  const t = payableTotals(data, hoje);
  const ordem = [...data].sort((a, b) => Number(!!a.paidAt) - Number(!!b.paidAt) || a.dueOn.localeCompare(b.dueOn));

  const lancar = async () => {
    setErro('');
    if (descricao.trim().length < 2) return setErro('Digite o que é a conta.');
    if (valor <= 0) return setErro('Informe o valor.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(vence)) return setErro('Use o vencimento no formato AAAA-MM-DD.');
    try {
      await adicionar.mutateAsync({ description: descricao, supplier: '', amountCents: valor, dueOn: vence, note: '' });
      setAberto(false);
      setDescricao('');
      setValor(0);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para lançar agora.');
    }
  };

  return (
    <Tela titulo="Contas a pagar" acao={<BotaoIcone icone="add" rotulo="Nova conta" onPress={() => setAberto(true)} />}>
      <View className="flex-row gap-3 px-4 pb-3">
        <View className="flex-1 rounded-dd bg-surface-1 p-3">
          <Text className="text-[13px] text-lav-suave">A pagar</Text>
          <Text className="text-[22px] font-bold text-lav-clara">{formatBRL(t.openCents)}</Text>
        </View>
        <View className="flex-1 rounded-dd bg-surface-1 p-3">
          <Text className="text-[13px] text-lav-suave">Atrasadas</Text>
          <Text className={`text-[22px] font-bold ${t.overdueCents ? 'text-erro' : 'text-lav-clara'}`}>{formatBRL(t.overdueCents)}</Text>
        </View>
      </View>
      <FlatList
        data={ordem}
        keyExtractor={(p) => p.id}
        ListEmptyComponent={
          isLoading ? <Text className="py-10 text-center text-lav-suave">Carregando…</Text> : isError ? <ErroCarregar texto="Não deu para carregar as contas." onTentar={() => void refetch()} /> : <Vazio titulo="Nenhuma conta lançada" texto="Toque no + para lançar a primeira." />
        }
        renderItem={({ item: p }) => {
          const s = payableStatus(p, hoje);
          return (
            <Item
              titulo={p.description}
              detalhe={`${formatBRL(p.amountCents)} · ${p.paidAt ? `paga` : formatDate(p.dueOn)}${p.paidAt ? '' : ` (${payableDueText(p.dueOn, hoje)})`}`}
              direita={<Selo texto={PAYABLE_STATUS_LABEL[s]} tom={TOM[s]} />}
              apagado={!!p.paidAt}
              onPress={() =>
                Alert.alert(p.description, p.paidAt ? 'Desfazer o pagamento?' : 'Marcar como paga?', [
                  { text: 'Cancelar', style: 'cancel' },
                  { text: p.paidAt ? 'Desfazer' : 'Marcar paga', onPress: () => pagar.mutate({ id: p.id, paid: !p.paidAt }) },
                ])
              }
            />
          );
        }}
      />
      <Modal visible={aberto} animationType="slide" onRequestClose={() => setAberto(false)}>
        <Tela titulo="Nova conta" voltar={false} acao={<BotaoIcone icone="close" rotulo="Fechar" onPress={() => setAberto(false)} />}>
          <ScrollView contentContainerClassName="gap-4 px-4 py-4" keyboardShouldPersistTaps="handled">
            <Entrada accessibilityLabel="O que é" placeholder="O que é (ex.: Aluguel)" value={descricao} onChangeText={setDescricao} />
            <CampoValor rotulo="Valor" valor={valor} onChange={setValor} />
            <Entrada accessibilityLabel="Vencimento" placeholder="Vencimento AAAA-MM-DD" value={vence} onChangeText={setVence} />
            {erro ? <Aviso tom="erro" texto={erro} /> : null}
            <Botao titulo="Lançar" onPress={() => void lancar()} carregando={adicionar.isPending} />
          </ScrollView>
        </Tela>
      </Modal>
    </Tela>
  );
}
