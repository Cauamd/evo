import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Botao } from './Botao';
import { Sheet } from './Sheet';

/**
 * Confirmação em folha para o que não volta (cancelar venda, ajustar estoque, excluir). Só pergunta nesses casos;
 * o resto do app age direto. O botão perigoso fica em cima, grande; "Voltar" embaixo.
 */
export function Confirmar({
  aberta,
  aoFechar,
  titulo,
  texto,
  rotuloConfirmar,
  onConfirmar,
  carregando,
  perigo = true,
  children,
}: {
  aberta: boolean;
  aoFechar: () => void;
  titulo: string;
  texto: string;
  rotuloConfirmar: string;
  onConfirmar: () => void;
  carregando?: boolean;
  perigo?: boolean;
  children?: ReactNode;
}) {
  return (
    <Sheet aberta={aberta} aoFechar={aoFechar} titulo={titulo} descricao={texto}>
      <View className="gap-3 pb-2">
        {children}
        <Botao titulo={rotuloConfirmar} variante={perigo ? 'perigo' : 'primario'} cheio tamanho="lg" carregando={carregando} onPress={onConfirmar} />
        <Botao titulo="Voltar" variante="fantasma" cheio onPress={aoFechar} />
      </View>
    </Sheet>
  );
}
