import { saudacao } from '@evo/core';
import { useAuth, useCompany, useEmployees, usePermissions } from '@evo/data';
import { useRouter } from 'expo-router';
import { Plus, UsersRound } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { rota } from '@/lib/ir';
import { Page } from '@/ui/casca/Page';
import { Botao, ErroTela, Seletor, Skeleton, Vazio } from '@/ui/evo';
import { MeuPainel } from '@/ui/inicio/MeuPainel';

/** Painel do funcionário em tela própria. O dono escolhe de quem quer ver. */
export default function TelaMeuPainel() {
  const { active } = useCompany();
  return active?.role === 'owner' ? <PainelDaEquipe /> : <DoFuncionario />;
}

function NovaVenda() {
  const router = useRouter();
  return <Botao titulo="Nova venda" icone={Plus} tamanho="lg" cheio onPress={() => router.push(rota('/vendas/nova'))} />;
}

function DoFuncionario() {
  const { user } = useAuth();
  const { canScreen } = usePermissions();
  const nome = typeof user?.user_metadata?.name === 'string' ? user.user_metadata.name.split(' ')[0] : '';
  return (
    <Page titulo={nome ? `${saudacao()}, ${nome}` : 'Meu painel'} voltar rodapeFixo={canScreen('sales', 'create') ? <NovaVenda /> : undefined}>
      <MeuPainel />
    </Page>
  );
}

function PainelDaEquipe() {
  const router = useRouter();
  const equipe = useEmployees();
  const ativos = (equipe.data ?? []).filter((e) => e.active);
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const pessoa = escolhido ?? ativos[0]?.id ?? null;
  return (
    <Page titulo="Painel da equipe" voltar rodapeFixo={pessoa ? <NovaVenda /> : undefined}>
      {equipe.isLoading ? (
        <Skeleton className="h-[220px] rounded-card" />
      ) : equipe.isError ? (
        <ErroTela texto="Não deu para carregar a equipe." onTentar={() => void equipe.refetch()} />
      ) : !pessoa ? (
        <Vazio
          icone={UsersRound}
          titulo="Este painel é da equipe"
          texto="Cada funcionário vê aqui as vendas do dia, a meta, a comissão e os pagamentos. Cadastre alguém em Equipe para ver como fica."
          acao={<Botao titulo="Abrir Equipe" onPress={() => router.push(rota('/equipe'))} />}
        />
      ) : (
        <View className="gap-4">
          <Seletor rotulo="Ver como" valor={pessoa} opcoes={ativos.map((e) => ({ id: e.id, rotulo: e.name }))} onChange={setEscolhido} />
          <MeuPainel key={pessoa} pessoa={pessoa} />
        </View>
      )}
    </Page>
  );
}
