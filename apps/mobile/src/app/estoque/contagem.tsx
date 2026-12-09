import { formatQuantity } from '@evo/core';
import { useProducts, useStockCount } from '@evo/data';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useMemo, useState } from 'react';
import { Alert, FlatList, Text, View } from 'react-native';

import { Aviso, Botao } from '@/ui/primitives';
import { Busca, Entrada, ErroCarregar, Item, Rodape, Tela, Vazio } from '@/ui/kit';

/** Contagem de inventário (nível Avançado): bipe o código de barras ou busque, digite o contado e aplique de uma vez. */
export default function Contagem() {
  const { data = [], isLoading, isError, refetch } = useProducts();
  const contar = useStockCount();
  const [permissao, pedirPermissao] = useCameraPermissions();
  const [lendo, setLendo] = useState(false);
  const [q, setQ] = useState('');
  const [contado, setContado] = useState<Record<string, string>>({});
  const [mensagem, setMensagem] = useState('');
  const itens = useMemo(() => data.filter((p) => p.active && p.trackStock), [data]);
  const lista = itens.filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()) || p.barcode === q.trim());

  const numero = (s: string | undefined) => (s && s.trim() !== '' ? Number(s.replace(',', '.')) : NaN);
  const preenchidos = itens.filter((p) => Number.isFinite(numero(contado[p.id])) && numero(contado[p.id]) >= 0);

  const abrirCamera = async () => {
    if (!permissao?.granted) {
      const r = await pedirPermissao();
      if (!r.granted) return Alert.alert('Câmera bloqueada', 'Libere a câmera nas configurações do aparelho para ler códigos de barras.');
    }
    setLendo(true);
  };

  const aoLer = (codigo: string) => {
    setLendo(false);
    const p = itens.find((x) => x.barcode === codigo);
    if (p) setQ(p.barcode ?? '');
    else Alert.alert('Código não encontrado', `Nenhum produto com o código ${codigo}. Cadastre o código no produto.`);
  };

  const aplicar = async () => {
    setMensagem('');
    try {
      const r = await contar.mutateAsync(preenchidos.map((p) => ({ productId: p.id, counted: numero(contado[p.id]) })));
      setContado({});
      setMensagem(r.length ? `${r.length} ${r.length === 1 ? 'item ajustado' : 'itens ajustados'}.` : 'Tudo conferiu, nada a ajustar.');
    } catch (e) {
      setMensagem(e instanceof Error ? e.message : 'Não deu para aplicar a contagem agora.');
    }
  };

  if (lendo)
    return (
      <Tela titulo="Ler código" voltar={false} acao={<Botao titulo="Fechar" variante="secundario" onPress={() => setLendo(false)} />}>
        <CameraView style={{ flex: 1 }} barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'code128'] }} onBarcodeScanned={({ data: d }) => aoLer(d)} />
      </Tela>
    );

  return (
    <Tela titulo="Contagem">
      <View className="gap-3 px-4 pb-2">
        <Busca valor={q} onChange={setQ} dica="Buscar produto ou código" />
        <Botao titulo="Ler código de barras" variante="secundario" onPress={() => void abrirCamera()} />
        {mensagem ? <Aviso tom={mensagem.includes('ajustad') || mensagem.includes('conferiu') ? 'sucesso' : 'erro'} texto={mensagem} /> : null}
      </View>
      <FlatList
        data={lista}
        keyExtractor={(p) => p.id}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={isLoading ? <Text className="py-10 text-center text-lav-suave">Carregando…</Text> : isError ? <ErroCarregar texto="Não deu para carregar os produtos." onTentar={() => void refetch()} /> : <Vazio titulo="Nada para contar" texto="Ative o controle de estoque nos produtos." />}
        renderItem={({ item: p }) => (
          <Item titulo={p.name} detalhe={`No sistema: ${formatQuantity(p.stock)}`}
            direita={<View className="w-24"><Entrada accessibilityLabel={`Contado: ${p.name}`} keyboardType="decimal-pad" value={contado[p.id] ?? ''} onChangeText={(v) => setContado((c) => ({ ...c, [p.id]: v }))} /></View>} />
        )}
      />
      <Rodape>
        <Botao titulo={`Aplicar contagem (${preenchidos.length})`} onPress={() => void aplicar()} carregando={contar.isPending} />
      </Rodape>
    </Tela>
  );
}
