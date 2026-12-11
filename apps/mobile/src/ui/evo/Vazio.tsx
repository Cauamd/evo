import type { LucideIcon } from 'lucide-react-native';
import { CircleAlert } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Botao } from './Botao';
import { Card } from './Card';
import { Icone } from './Icone';
import { Texto } from './Texto';

function Selo({ icone, cor }: { icone: LucideIcon; cor: 'indigo' | 'erroInk' }) {
  return (
    <View className="mb-4 h-14 w-14 items-center justify-center rounded-tile bg-lav-clara">
      <Icone icone={icone} tamanho={24} cor={cor} />
    </View>
  );
}

/** Estado vazio com utilidade: diz o que falta e, quando dá, oferece o próximo passo. */
export function Vazio({ icone, titulo, texto, acao }: { icone: LucideIcon; titulo: string; texto: string; acao?: ReactNode }) {
  return (
    <Card className="items-center px-6 py-10">
      <Selo icone={icone} cor="indigo" />
      <Texto v="h4" className="text-center">
        {titulo}
      </Texto>
      <Texto v="legenda" cor="inkSoft" className="mt-1.5 text-center">
        {texto}
      </Texto>
      {acao ? <View className="mt-5 self-stretch items-center">{acao}</View> : null}
    </Card>
  );
}

/** Erro de carregamento em português, com "Tentar de novo". */
export function ErroTela({ texto = 'Não deu para carregar agora. Confira a internet e tente de novo.', onTentar }: { texto?: string; onTentar: () => void }) {
  return (
    <Card accessibilityRole="alert" className="items-center px-6 py-10">
      <Selo icone={CircleAlert} cor="erroInk" />
      <Texto v="h4" className="text-center">
        Algo deu errado
      </Texto>
      <Texto v="legenda" cor="inkSoft" className="mt-1.5 text-center">
        {texto}
      </Texto>
      <View className="mt-5">
        <Botao titulo="Tentar de novo" variante="secundario" onPress={onTentar} />
      </View>
    </Card>
  );
}
