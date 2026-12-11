import { Redirect, useRouter } from 'expo-router';
import { Bell, Check, Home, Search, ShoppingBag, Users } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { rota } from '@/lib/ir';

import {
  Botao,
  Campo,
  CampoMoeda,
  Card,
  Chips,
  ErroTela,
  Icone,
  LinhaBotoes,
  ListaSkeleton,
  Skeleton,
  Stepper,
  Texto,
  Vazio,
  colors,
  sombra,
} from '@/ui/evo';

/** Galeria dos componentes do novo visual, só para ver tudo de uma vez no aparelho. Não existe em build de produção. */
export default function GaleriaKit() {
  if (!__DEV__) return <Redirect href="/" />;
  return <Galeria />;
}

const TIPOS = ['num', 'h1', 'h2', 'h3', 'h4', 'corpo', 'legenda', 'tag', 'dado'] as const;
const PALETA = ['base', 'surface1', 'surface2', 'indigo', 'lavClara', 'lavSuave', 'lavDeco', 'brand', 'coral', 'sucesso', 'aviso', 'erro', 'info'] as const;

function Bloco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <View className="mb-8 gap-3">
      <Texto v="h4">{titulo}</Texto>
      {children}
    </View>
  );
}

function Galeria() {
  const router = useRouter();
  const [periodo, setPeriodo] = useState<'hoje' | 'sete' | 'mes'>('hoje');
  const [qtd, setQtd] = useState(1);
  const [valor, setValor] = useState(0);
  const [carregando, setCarregando] = useState(false);

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-base">
      <View className="flex-row items-center justify-between px-4 py-3">
        <Texto v="h2" cor="lavClara">
          Galeria
        </Texto>
        <Botao titulo="Fechar" tamanho="md" variante="escuro" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </View>

      <ScrollView className="flex-1" contentContainerClassName="pb-24" keyboardShouldPersistTaps="handled">
        <View className="mb-6 gap-3 px-4">
          <Texto v="legenda" cor="lavSuave">
            Casca escura com a folha lavanda. Tudo abaixo é do novo visual (plano-app-visual.md, V1 e V2).
          </Texto>
          <Botao titulo="Testar a casca (Page)" variante="escuro" onPress={() => router.push(rota('/dev/pagina'))} />
          <View className="flex-row flex-wrap gap-2">
            {PALETA.map((c) => (
              <View key={c} className="items-center gap-1">
                <View style={{ backgroundColor: colors[c] }} className="h-9 w-9 rounded-ctl border border-line" />
                <Texto v="tag" cor="lavSuave" style={{ fontSize: 9, lineHeight: 12 }}>
                  {c}
                </Texto>
              </View>
            ))}
          </View>
        </View>

        <View className="rounded-t-panel bg-lav-clara px-4 pb-8 pt-6">
          <Bloco titulo="Tipografia">
            {TIPOS.map((t) => (
              <Texto key={t} v={t}>
                {t === 'num' || t === 'dado' ? 'R$ 12.345,67' : `${t} · Vender é registrar uma vez`}
              </Texto>
            ))}
          </Bloco>

          <Bloco titulo="Botões">
            <Botao titulo="Nova venda" tamanho="lg" cheio onPress={() => undefined} />
            <LinhaBotoes>
              <Botao titulo="Salvar" variante="secundario" onPress={() => undefined} />
              <Botao titulo="Cancelar" variante="fantasma" onPress={() => undefined} />
              <Botao titulo="Excluir" variante="perigo" onPress={() => undefined} />
            </LinhaBotoes>
            <LinhaBotoes>
              <Botao titulo="Com ícone" variante="secundario" icone={Check} onPress={() => undefined} />
              <Botao titulo="Buscar" tamanho="icone" variante="secundario" icone={Search} onPress={() => undefined} />
              <Botao titulo="Carregando" carregando={carregando} onPress={() => setCarregando(true)} />
            </LinhaBotoes>
            <Botao titulo="Desabilitado" desabilitado onPress={() => undefined} />
            <View className="items-start rounded-card bg-base p-3">
              <Botao titulo="Sobre a casca" variante="escuro" onPress={() => undefined} />
            </View>
          </Bloco>

          <Bloco titulo="Campos">
            <Campo rotulo="Nome do cliente" placeholder="Maria da Silva" />
            <Campo rotulo="Telefone" dica="Com DDD" keyboardType="phone-pad" placeholder="(11) 90000-0000" />
            <Campo rotulo="E-mail" erro="Digite um e-mail válido." defaultValue="maria@" />
            <CampoMoeda rotulo="Preço de venda" valor={valor} onChange={setValor} />
            <View className="rounded-card bg-base p-3">
              <Campo rotulo="Campo sobre a casca" tom="escuro" placeholder="Busque aqui" />
            </View>
            <View className="gap-1.5">
              <Texto v="corpo" peso={500} style={{ fontSize: 14, lineHeight: 20 }}>
                Quantidade
              </Texto>
              <Stepper rotulo="quantidade" valor={qtd} onChange={setQtd} min={1} max={50} />
            </View>
          </Bloco>

          <Bloco titulo="Chips">
            <Chips
              rotulo="Período"
              valor={periodo}
              onChange={setPeriodo}
              opcoes={[
                { id: 'hoje', rotulo: 'Hoje', contagem: 3 },
                { id: 'sete', rotulo: '7 dias', contagem: 18 },
                { id: 'mes', rotulo: 'Mês' },
              ]}
            />
          </Bloco>

          <Bloco titulo="Card, ícones e sombra do (+)">
            <Card className="flex-row items-center gap-4">
              {[Home, ShoppingBag, Users, Bell].map((I, i) => (
                <Icone key={i} icone={I} cor="indigo" />
              ))}
              <View style={sombra('fab')} className="ml-auto h-16 w-16 items-center justify-center rounded-fab bg-coral">
                <Icone icone={Check} tamanho={32} cor="ink" espessura={2} />
              </View>
            </Card>
          </Bloco>

          <Bloco titulo="Carregando, vazio e erro">
            <ListaSkeleton linhas={2} />
            <Skeleton className="h-8 w-40" />
            <Vazio icone={ShoppingBag} titulo="Nenhuma venda ainda" texto="Quando você vender, a venda aparece aqui e baixa o estoque." acao={<Botao titulo="Nova venda" onPress={() => undefined} />} />
            <ErroTela onTentar={() => undefined} />
          </Bloco>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
