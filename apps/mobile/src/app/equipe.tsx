import { useEmployees, useModuleLevel, useModules, usePermissions, type Employee } from '@evo/data';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { SemAcesso, TravaNivel } from '@/ui/casca/Liberar';
import { Page } from '@/ui/casca/Page';
import { Acessos } from '@/ui/equipe/Acessos';
import { Agenda } from '@/ui/equipe/Agenda';
import { FichaFuncionario } from '@/ui/equipe/FichaFuncionario';
import { AuditoriaEquipe, Pessoas, Vales } from '@/ui/equipe/PessoasEVales';
import { Chips, ErroTela, ListaSkeleton } from '@/ui/evo';

type Aba = 'agenda' | 'pessoas' | 'vales' | 'acessos' | 'auditoria';
const DA_FOLHA: { id: Aba; rotulo: string }[] = [
  { id: 'agenda', rotulo: 'Agenda' },
  { id: 'pessoas', rotulo: 'Pessoas' },
  { id: 'vales', rotulo: 'Vales' },
];

/** Equipe: pagamentos, fichas, vales, acessos e o que cada um alterou. Só o dono. */
export default function Equipe() {
  const { aba: inicial, novo } = useLocalSearchParams<{ aba?: string; novo?: string }>();
  const { isOwner } = usePermissions();
  const { has, loading } = useModules();
  // O módulo pode continuar ligado depois que a empresa cai de plano: vale o nível do plano também.
  const planoTemFolha = useModuleLevel('payroll', 'basico');
  const comFolha = has('payroll') && planoTemFolha;
  const equipe = useEmployees();
  const [aba, setAba] = useState<Aba>(inicial === 'acessos' ? 'acessos' : novo ? 'pessoas' : 'agenda');
  const [ficha, setFicha] = useState<{ chave: number; aberta: boolean; funcionario: Employee | null }>({ chave: 0, aberta: !!novo, funcionario: null });
  if (!isOwner) return <SemAcesso titulo="Equipe" />;

  // Sem o módulo da equipe (plano ou módulo desligado), ficam os acessos e a auditoria.
  const abas: { id: Aba; rotulo: string }[] = [...(comFolha ? DA_FOLHA : []), { id: 'acessos', rotulo: 'Acessos' }, { id: 'auditoria', rotulo: 'Auditoria' }];
  const atual = abas.some((a) => a.id === aba) ? aba : 'acessos';
  const daFolha = DA_FOLHA.some((a) => a.id === atual);
  const lista = equipe.data ?? [];

  return (
    <Page titulo="Equipe" voltar sticky={<Chips rotulo="Seções da equipe" valor={atual} onChange={setAba} opcoes={abas} />}>
      {loading || (daFolha && equipe.isLoading) ? (
        <ListaSkeleton />
      ) : daFolha && equipe.isError ? (
        <ErroTela texto="Não deu para carregar a equipe." onTentar={() => void equipe.refetch()} />
      ) : (
        <View className="gap-4">
          {!comFolha && atual === 'acessos' ? <TravaNivel modulo="payroll" nivel="basico" titulo="Equipe: agenda, recibo e comissão" /> : null}
          {atual === 'agenda' ? <Agenda equipe={lista} /> : null}
          {atual === 'pessoas' ? <Pessoas equipe={lista} aoEditar={(funcionario) => setFicha((f) => ({ chave: f.chave + 1, aberta: true, funcionario }))} /> : null}
          {atual === 'vales' ? <Vales equipe={lista} /> : null}
          {atual === 'acessos' ? <Acessos /> : null}
          {atual === 'auditoria' ? <AuditoriaEquipe /> : null}
        </View>
      )}
      <FichaFuncionario key={ficha.chave} aberta={ficha.aberta} funcionario={ficha.funcionario} aoFechar={() => setFicha((f) => ({ ...f, aberta: false }))} />
    </Page>
  );
}
