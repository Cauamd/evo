import { periodLabel } from '@evo/core';
import type { ColorToken } from '@evo/ui-tokens';
import { Check, ChevronDown, type LucideIcon } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Busca } from './Busca';
import { Icone } from './Icone';
import { Sheet } from './Sheet';
import { colors, sombraSuave } from './tema';
import { Texto } from './Texto';

/** Botão de ação dentro do cartão (44 px). */
export function MiniBotao({ titulo, onPress, icone, tom = 'padrao', desabilitado, carregando, rotulo }: { titulo: string; onPress: () => void; icone?: LucideIcon; tom?: 'padrao' | 'perigo' | 'cheio'; desabilitado?: boolean; carregando?: boolean; rotulo?: string }) {
  const cor: ColorToken = tom === 'cheio' ? 'lavClara' : tom === 'perigo' ? 'erroInk' : 'indigo';
  const caixa = tom === 'cheio' ? 'bg-indigo active:bg-border-strong' : tom === 'perigo' ? 'border border-erro/40 active:bg-erro/10' : 'border border-line-light-hover bg-white active:bg-lav-clara';
  const parado = !!(desabilitado || carregando);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rotulo ?? titulo}
      accessibilityState={{ disabled: parado }}
      disabled={parado}
      onPress={onPress}
      className={`h-11 flex-row items-center justify-center gap-1.5 rounded-[12px] px-3.5 ${caixa} ${parado ? 'opacity-50' : ''}`}>
      {carregando ? <ActivityIndicator size="small" color={colors[cor]} /> : icone ? <Icone icone={icone} tamanho={16} cor={cor} /> : null}
      <Texto v="corpo" peso={500} cor={cor} style={{ fontSize: 14, lineHeight: 20 }}>
        {titulo}
      </Texto>
    </Pressable>
  );
}

/** Botão só com ícone (44 px), para editar e excluir nas listas. */
export function BotaoIcone({ rotulo, icone, onPress, cor = 'indigo', desabilitado }: { rotulo: string; icone: LucideIcon; onPress: () => void; cor?: ColorToken; desabilitado?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityState={{ disabled: !!desabilitado }}
      disabled={desabilitado}
      onPress={onPress}
      className={`h-11 w-11 items-center justify-center rounded-full active:bg-indigo/10 ${desabilitado ? 'opacity-40' : ''}`}>
      <Icone icone={icone} tamanho={20} cor={cor} />
    </Pressable>
  );
}

/** Rótulo à esquerda, valor à direita (tabelas do computador viram estas linhas). */
export function LinhaDado({ rotulo, valor, cor = 'ink', forte }: { rotulo: string; valor: ReactNode; cor?: ColorToken; forte?: boolean }) {
  return (
    <View className="min-h-8 flex-row items-center justify-between gap-3">
      <Texto v="legenda" cor={forte ? 'ink' : 'inkSoft'} peso={forte ? 500 : 400} style={{ fontSize: 14, lineHeight: 20, flexShrink: 1 }}>
        {rotulo}
      </Texto>
      {typeof valor === 'string' ? (
        <Texto v="dado" cor={cor} className="text-right" style={{ fontSize: 14, lineHeight: 20, flexShrink: 1 }}>
          {valor}
        </Texto>
      ) : (
        valor
      )}
    </View>
  );
}

/** Número com rótulo, em cartão. Duas ou três por linha dentro de `LinhaEstat`. */
export function Estat({ rotulo, valor, dica, tom }: { rotulo: string; valor: string; dica?: string; tom?: 'erro' | 'sucesso' }) {
  return (
    <View style={sombraSuave} className="flex-1 rounded-card border border-line-light bg-white p-4">
      <Texto v="legenda" cor="inkSoft">
        {rotulo}
      </Texto>
      <Texto v="dado" cor={tom === 'erro' ? 'erroInk' : tom === 'sucesso' ? 'sucessoInk' : 'ink'} numberOfLines={1} adjustsFontSizeToFit className="mt-1" style={{ fontSize: valor.length > 9 ? 16 : 20, lineHeight: 28 }}>
        {valor}
      </Texto>
      {dica ? (
        <Texto v="legenda" cor="inkSoft" className="mt-0.5">
          {dica}
        </Texto>
      ) : null}
    </View>
  );
}

/** Nota informativa (azul) ou de atenção (âmbar), sem borda. */
export function Nota({ texto, tom = 'info' }: { texto: string; tom?: 'info' | 'aviso' }) {
  return (
    <View className={`rounded-[14px] px-3.5 py-3 ${tom === 'info' ? 'bg-info/10' : 'bg-aviso/15'}`}>
      <Texto v="legenda" cor={tom === 'info' ? 'infoInk' : 'avisoInk'} style={{ fontSize: 13, lineHeight: 20 }}>
        {texto}
      </Texto>
    </View>
  );
}

/** Título de bloco dentro da folha. */
export function TituloSecao({ children, acao }: { children: ReactNode; acao?: ReactNode }) {
  return (
    <View className="mb-2.5 mt-5 min-h-8 flex-row items-center justify-between gap-3">
      <Texto v="h4" accessibilityRole="header" style={{ flexShrink: 1 }}>
        {children}
      </Texto>
      {acao}
    </View>
  );
}

export type OpcaoSeletor = { id: string; rotulo: string; detalhe?: string };

/** Campo que abre a lista de opções numa folha (o `select` do celular). Lista grande ganha busca. */
export function Seletor({ rotulo, valor, opcoes, onChange, dica, erro, vazio = 'Escolher' }: { rotulo: string; valor: string; opcoes: OpcaoSeletor[]; onChange: (id: string) => void; dica?: string; erro?: string | undefined; vazio?: string }) {
  const [aberto, setAberto] = useState(false);
  const [termo, setTermo] = useState('');
  const atual = opcoes.find((o) => o.id === valor);
  const t = termo.trim().toLowerCase();
  const lista = t ? opcoes.filter((o) => `${o.rotulo} ${o.detalhe ?? ''}`.toLowerCase().includes(t)) : opcoes;
  const fechar = () => {
    setAberto(false);
    setTermo('');
  };
  return (
    <View className="gap-1.5">
      <Texto v="corpo" peso={500} style={{ fontSize: 14, lineHeight: 20 }}>
        {rotulo}
      </Texto>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${rotulo}: ${atual?.rotulo ?? vazio}`}
        onPress={() => setAberto(true)}
        className={`min-h-12 flex-row items-center gap-2 rounded-dd border bg-white px-3.5 active:bg-lav-clara ${erro ? 'border-erro-ink' : 'border-line-light-hover'}`}>
        <Texto v="corpo" cor={atual ? 'ink' : 'inkSoft'} numberOfLines={1} style={{ flex: 1, fontSize: 16 }}>
          {atual?.rotulo ?? vazio}
        </Texto>
        <Icone icone={ChevronDown} tamanho={18} cor="inkSoft" />
      </Pressable>
      {erro ? (
        <Texto v="legenda" cor="erroInk" accessibilityRole="alert">
          {erro}
        </Texto>
      ) : dica ? (
        <Texto v="legenda" cor="inkSoft">
          {dica}
        </Texto>
      ) : null}
      <Sheet aberta={aberto} aoFechar={fechar} titulo={rotulo}>
        {opcoes.length > 8 ? (
          <View className="mb-3">
            <Busca valor={termo} onChange={setTermo} dica={`Buscar em ${rotulo.toLowerCase()}`} />
          </View>
        ) : null}
        <View accessibilityRole="radiogroup" className="gap-1">
          {lista.length === 0 ? (
            <Texto v="legenda" cor="inkSoft" className="py-4 text-center">
              Nada encontrado.
            </Texto>
          ) : null}
          {lista.slice(0, 80).map((o) => (
            <Pressable
              key={o.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: o.id === valor }}
              onPress={() => {
                onChange(o.id);
                fechar();
              }}
              className={`min-h-12 flex-row items-center gap-3 rounded-dd px-3.5 py-2 ${o.id === valor ? 'bg-indigo/10' : 'active:bg-indigo/5'}`}>
              <View className="min-w-0 flex-1">
                <Texto v="corpo" peso={o.id === valor ? 500 : 400}>
                  {o.rotulo}
                </Texto>
                {o.detalhe ? (
                  <Texto v="legenda" cor="inkSoft">
                    {o.detalhe}
                  </Texto>
                ) : null}
              </View>
              {o.id === valor ? <Icone icone={Check} tamanho={18} cor="indigo" /> : null}
            </Pressable>
          ))}
          {lista.length > 80 ? (
            <Texto v="legenda" cor="inkSoft" className="py-2 text-center">
              Digite na busca para ver os outros.
            </Texto>
          ) : null}
        </View>
      </Sheet>
    </View>
  );
}

/** Últimos `quantos` meses em aaaa-mm, do mais novo para o mais velho. */
export function ultimosMeses(hojeIso: string, quantos: number): string[] {
  const ano = Number(hojeIso.slice(0, 4));
  const mes = Number(hojeIso.slice(5, 7)) - 1;
  return Array.from({ length: quantos }, (_, i) => {
    const total = ano * 12 + mes - i;
    return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
  });
}

/** Escolha do mês (aaaa-mm). */
export function SeletorMes({ valor, onChange, hoje, quantos = 13, rotulo = 'Mês' }: { valor: string; onChange: (mes: string) => void; hoje: string; quantos?: number; rotulo?: string }) {
  return <Seletor rotulo={rotulo} valor={valor} onChange={onChange} opcoes={ultimosMeses(hoje, quantos).map((m) => ({ id: m, rotulo: periodLabel(m) }))} />;
}

