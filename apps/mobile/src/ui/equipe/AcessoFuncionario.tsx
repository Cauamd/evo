import {
  ACCESS_PROFILES,
  ACCESS_SCREENS,
  ACTION_LABEL,
  PROFILE_HINT,
  PROFILE_LABEL,
  SCREEN_ACTIONS,
  SCREEN_LABEL,
  SPECIAL_LABEL,
  SPECIAL_PERMS,
  presetFor,
  profileOf,
  toggleAction,
  type AccessProfile,
  type MemberPermissions,
} from '@evo/core';
import { DataError, useFeature, useSetMemberAccess, type TeamMember } from '@evo/data';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { rota } from '@/lib/ir';
import { Aviso, Botao, Chip, Interruptor, Sheet, Texto } from '@/ui/evo';

/** Uma tela com as 4 ações (Ver, Criar, Editar, Excluir) em caixinhas de 44 px. */
function LinhaTela({ perms, tela, onChange }: { perms: MemberPermissions; tela: (typeof ACCESS_SCREENS)[number]; onChange: (p: MemberPermissions) => void }) {
  return (
    <View className="gap-2 border-b border-line-light py-3">
      <Texto v="corpo" peso={500}>
        {SCREEN_LABEL[tela]}
      </Texto>
      <View className="flex-row flex-wrap gap-2">
        {SCREEN_ACTIONS.map((a) => {
          const ativo = perms.screens[tela]?.includes(a) ?? false;
          return (
            <Pressable
              key={a}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: ativo }}
              accessibilityLabel={`${ACTION_LABEL[a]} em ${SCREEN_LABEL[tela]}`}
              onPress={() => onChange(toggleAction(perms, tela, a, !ativo))}
              className={`min-h-11 justify-center rounded-full border px-4 ${ativo ? 'border-indigo bg-indigo' : 'border-line-light-hover bg-white'}`}>
              <Texto v="corpo" peso={500} cor={ativo ? 'lavClara' : 'indigo'} style={{ fontSize: 14 }}>
                {ACTION_LABEL[a]}
              </Texto>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Folha de acesso de um funcionário (ADR 0030): perfil pronto, permissões especiais e ajuste tela por tela. */
export function AcessoFuncionario({ companyId, membro, aoFechar }: { companyId: string; membro: TeamMember | null; aoFechar: () => void }) {
  const router = useRouter();
  const liberado = useFeature('perfis-acesso');
  const salvar = useSetMemberAccess(companyId);
  const [perfil, setPerfil] = useState<AccessProfile>('seller');
  const [perms, setPerms] = useState<MemberPermissions>(presetFor('seller'));
  const [detalhe, setDetalhe] = useState(false);
  const [erro, setErro] = useState('');

  // Abriu para outra pessoa: recomeça do acesso dela (ajuste de estado no render, sem efeito).
  const [base, setBase] = useState<TeamMember | null>(null);
  if (membro && membro !== base) {
    setBase(membro);
    setPerfil(membro.profile);
    setPerms(membro.permissions);
    setDetalhe(membro.profile === 'custom');
    setErro('');
  }

  const nome = membro ? membro.name || membro.email : '';
  const mudar = (p: MemberPermissions) => {
    setPerms(p);
    setPerfil(profileOf(p));
  };

  const guardar = async () => {
    if (!membro) return;
    setErro('');
    try {
      await salvar.mutateAsync({ userId: membro.userId, profile: perfil, permissions: perms });
      aoFechar();
    } catch (e) {
      setErro(e instanceof DataError ? e.message : 'Não deu para salvar agora. Tente de novo em instantes.');
    }
  };

  return (
    <Sheet
      aberta={!!membro}
      aoFechar={aoFechar}
      titulo={`Acesso de ${nome}`}
      descricao="O perfil preenche as permissões. Mexeu em alguma? Vira Personalizado."
      cheia
      rodape={liberado ? <Botao titulo="Salvar acesso" cheio tamanho="lg" carregando={salvar.isPending} onPress={() => void guardar()} /> : undefined}>
      {!liberado ? (
        <View className="gap-3">
          <Aviso tom="info" texto="Perfis de acesso fazem parte do plano Completo. No seu plano, todo funcionário entra como Vendedor: vende, cadastra clientes e consulta produtos e estoque." />
          <Botao
            titulo="Ver planos"
            variante="secundario"
            cheio
            onPress={() => {
              aoFechar();
              router.push(rota('/planos'));
            }}
          />
        </View>
      ) : (
        <View className="gap-5">
          {erro ? <Aviso tom="erro" texto={erro} /> : null}
          <View className="gap-2">
            <Texto v="corpo" peso={500}>
              Perfil de acesso
            </Texto>
            <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
              {ACCESS_PROFILES.map((p) => (
                <Chip
                  key={p}
                  rotulo={PROFILE_LABEL[p]}
                  ativo={perfil === p}
                  onPress={() => {
                    setPerfil(p);
                    if (p === 'custom') setDetalhe(true);
                    else setPerms(presetFor(p));
                  }}
                />
              ))}
            </View>
            <Texto v="legenda" cor="inkSoft">
              {PROFILE_HINT[perfil]}
            </Texto>
          </View>

          <View className="gap-1">
            <Texto v="corpo" peso={500}>
              Permissões especiais
            </Texto>
            {SPECIAL_PERMS.map((p) => (
              <Interruptor key={p} rotulo={SPECIAL_LABEL[p].label} dica={SPECIAL_LABEL[p].hint} valor={perms.special[p]} onChange={(v) => mudar({ screens: perms.screens, special: { ...perms.special, [p]: v } })} />
            ))}
          </View>

          {detalhe ? (
            <View>
              <Texto v="corpo" peso={500}>
                Tela por tela
              </Texto>
              {ACCESS_SCREENS.map((t) => (
                <LinhaTela key={t} perms={perms} tela={t} onChange={mudar} />
              ))}
            </View>
          ) : (
            <Botao titulo="Ajustar tela por tela" variante="secundario" cheio onPress={() => setDetalhe(true)} />
          )}
          <Texto v="legenda" cor="inkSoft">
            Equipe e folha, planos e configurações da empresa ficam só com você.
          </Texto>
        </View>
      )}
    </Sheet>
  );
}
