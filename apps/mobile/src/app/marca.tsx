import { mascararTelefone } from '@evo/core';
import { useAuth, useCompany, useFeature, usePermissions } from '@evo/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { rota } from '@/lib/ir';
import { SemAcesso, TravaRecurso } from '@/ui/casca/Liberar';
import { Page } from '@/ui/casca/Page';
import { Avatar, Botao, Card, Chips, LinhaDado, Texto } from '@/ui/evo';
import { EditorMarca } from '@/ui/marca/EditorMarca';

const meta = (v: unknown) => (typeof v === 'string' ? v : '');

/** Perfil e marca: os seus dados e a personalização (marca própria, plano Deluxe). */
export default function PerfilEMarca() {
  const { aba: inicial } = useLocalSearchParams<{ aba?: string }>();
  const [aba, setAba] = useState<'perfil' | 'personalizacao'>(inicial === 'personalizacao' ? 'personalizacao' : 'perfil');
  const router = useRouter();
  const { user } = useAuth();
  const { active } = useCompany();
  const { isOwner } = usePermissions();
  const tem = useFeature('marca-propria');
  if (!isOwner) return <SemAcesso titulo="Perfil e marca" />;
  const nome = meta(user?.user_metadata?.name) || (user?.email ?? '').split('@')[0] || '';
  const fone = meta(user?.user_metadata?.phone);
  return (
    <Page
      titulo="Perfil e marca"
      voltar
      sticky={
        <Chips
          rotulo="Seções do perfil"
          valor={aba}
          onChange={setAba}
          opcoes={[
            { id: 'perfil', rotulo: 'Meu perfil' },
            { id: 'personalizacao', rotulo: tem ? 'Personalização' : 'Personalização · Deluxe' },
          ]}
        />
      }>
      {aba === 'perfil' ? (
        <Card>
          <View className="mb-3 flex-row items-center gap-3">
            <Avatar nome={nome} />
            <View className="min-w-0 flex-1">
              <Texto v="h4" numberOfLines={1}>
                {nome}
              </Texto>
              <Texto v="legenda" cor="inkSoft" numberOfLines={1}>
                {active?.name}
              </Texto>
            </View>
          </View>
          <LinhaDado rotulo="E-mail" valor={user?.email ?? '—'} />
          <LinhaDado rotulo="WhatsApp" valor={fone ? mascararTelefone(fone) : '—'} />
          <View className="mt-4 gap-2">
            <Botao titulo="Personalizar a marca" cheio onPress={() => setAba('personalizacao')} />
            <Botao titulo="Editar meus dados" variante="secundario" cheio onPress={() => router.push(rota('/configuracoes'))} />
          </View>
        </Card>
      ) : (
        <TravaRecurso recurso="marca-propria" titulo="Personalização da marca">
          <EditorMarca />
        </TravaRecurso>
      )}
    </Page>
  );
}
