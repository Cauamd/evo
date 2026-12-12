import { isModuleKey, moduleInfo } from '@evo/core';
import { useModules } from '@evo/data';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LayoutGrid } from 'lucide-react-native';

import { Page } from '@/ui/casca/Page';
import { Botao, Skeleton, Vazio } from '@/ui/evo';

/** Módulo sem tela própria no app (ainda): avisa e leva ao início. */
export default function Modulo() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const router = useRouter();
  const { has, loading } = useModules();
  const info = key && isModuleKey(key) ? moduleInfo(key) : undefined;
  const ligado = !!info && has(info.key);

  return (
    <Page titulo={info?.label ?? 'Módulo'} voltar>
      {loading ? (
        <Skeleton className="h-32 rounded-card" />
      ) : (
        <Vazio
          icone={LayoutGrid}
          titulo={!info ? 'Módulo não encontrado' : ligado ? `${info.label}: em breve no app` : `${info.label} está desligado`}
          texto={ligado ? 'Este módulo está ligado para a sua empresa e já funciona no sistema web. A tela do app chega nas próximas etapas.' : 'Seus dados continuam salvos. Ao ligar o módulo, ele volta na hora.'}
          acao={<Botao titulo="Voltar ao início" variante="secundario" onPress={() => router.replace('/')} />}
        />
      )}
    </Page>
  );
}
