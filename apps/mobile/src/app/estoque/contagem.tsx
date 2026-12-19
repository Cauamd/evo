import { formatQuantity, quantityUnitError, stockCountDiffText, stockCountDiffs, unitAllowsFraction, type StockCountDiff } from '@evo/core';
import { useProducts, useStockCount } from '@evo/data';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { ScanBarcode } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';

import { PageLista } from '@/ui/casca/PageLista';
import { Page } from '@/ui/casca/Page';
import { Aviso, Botao, Busca, ErroTela, Linha, ListaSkeleton, Sheet, Texto, Vazio, colors, familia, avisar } from '@/ui/evo';

/** Contagem de inventário (nível Avançado): bipe o código de barras ou busque, digite o contado e aplique de uma vez. */
export default function Contagem() {
  const { data = [], isLoading, isError, refetch } = useProducts();
  const contar = useStockCount();
  const [permissao, pedirPermissao] = useCameraPermissions();
  const [lendo, setLendo] = useState(false);
  const [q, setQ] = useState('');
  const [contado, setContado] = useState<Record<string, string>>({});
  const [mensagem, setMensagem] = useState('');
  // Diferenças à espera da confirmação (ajuste de estoque não volta).
  const [confirmando, setConfirmando] = useState<StockCountDiff[] | null>(null);
  const itens = useMemo(() => data.filter((p) => p.active && p.trackStock), [data]);
  const lista = itens.filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()) || p.barcode === q.trim());

  const numero = (s: string | undefined) => (s && s.trim() !== '' ? Number(s.replace(',', '.')) : NaN);
  const preenchidos = itens.filter((p) => Number.isFinite(numero(contado[p.id])) && numero(contado[p.id]) >= 0);

  const abrirCamera = async () => {
    if (!permissao?.granted) {
      const r = await pedirPermissao();
      if (!r.granted) return avisar('Câmera bloqueada', { detalhe: 'Libere a câmera nas configurações do aparelho para ler códigos de barras.', tom: 'erro' });
    }
    setLendo(true);
  };

  const aoLer = (codigo: string) => {
    setLendo(false);
    const p = itens.find((x) => x.barcode === codigo);
    if (p) setQ(p.barcode ?? '');
    else avisar('Código não encontrado', { detalhe: `Nenhum produto com o código ${codigo}. Cadastre o código no produto.`, tom: 'erro' });
  };

  const revisar = () => {
    setMensagem('');
    const errado = preenchidos.find((p) => quantityUnitError(numero(contado[p.id]), p.unit));
    if (errado) return setMensagem(`${errado.name}: ${quantityUnitError(numero(contado[errado.id]), errado.unit)}`);
    const diferencas = stockCountDiffs(preenchidos, Object.fromEntries(preenchidos.map((p) => [p.id, numero(contado[p.id])])));
    if (!diferencas.length) {
      setContado({});
      return setMensagem('Tudo conferiu, nada a ajustar.');
    }
    setConfirmando(diferencas);
  };

  const aplicar = async () => {
    try {
      const r = await contar.mutateAsync(preenchidos.map((p) => ({ productId: p.id, counted: numero(contado[p.id]) })));
      setContado({});
      setConfirmando(null);
      setMensagem(r.length ? `${r.length} ${r.length === 1 ? 'item ajustado' : 'itens ajustados'}.` : 'Tudo conferiu, nada a ajustar.');
    } catch (e) {
      setConfirmando(null);
      setMensagem(e instanceof Error ? e.message : 'Não deu para aplicar a contagem agora.');
    }
  };

  if (lendo)
    return (
      <Page titulo="Ler código" voltar semIcones acoes={<Botao titulo="Fechar" variante="escuro" onPress={() => setLendo(false)} />}>
        <View style={{ height: 420, overflow: 'hidden', borderRadius: 20 }}>
          <CameraView style={{ flex: 1 }} barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'code128'] }} onBarcodeScanned={({ data: d }) => aoLer(d)} />
        </View>
      </Page>
    );

  return (
    <PageLista
      titulo="Contagem"
      voltar
      semIcones
      sticky={<Busca valor={q} onChange={setQ} dica="Buscar produto ou código" />}
      cabecalho={
        <>
          <Botao titulo="Ler código de barras" icone={ScanBarcode} variante="secundario" cheio onPress={() => void abrirCamera()} />
          {mensagem ? <Aviso tom={mensagem.includes('ajustad') || mensagem.includes('conferiu') ? 'sucesso' : 'erro'} texto={mensagem} /> : null}
        </>
      }
      data={lista}
      keyExtractor={(p) => p.id}
      espaco={8}
      vazio={isLoading ? <ListaSkeleton /> : isError ? <ErroTela texto="Não deu para carregar os produtos." onTentar={() => void refetch()} /> : <Vazio icone={ScanBarcode} titulo="Nada para contar" texto="Ative o controle de estoque nos produtos." />}
      renderItem={({ item: p }) => (
        <Linha
          titulo={p.name}
          detalhe={`No sistema: ${formatQuantity(p.stock, p.unit)}`}
          direita={
            <TextInput
              accessibilityLabel={`Contado: ${p.name}`}
              keyboardType={unitAllowsFraction(p.unit) ? 'decimal-pad' : 'number-pad'}
              placeholder="Contado"
              placeholderTextColor="rgba(74, 79, 125, 0.6)"
              value={contado[p.id] ?? ''}
              onChangeText={(v) => setContado((c) => ({ ...c, [p.id]: v }))}
              style={{ width: 96, height: 44, borderRadius: 16, borderWidth: 1, borderColor: colors.lineLightHover, paddingHorizontal: 12, fontSize: 16, fontFamily: familia(400, true), color: colors.ink, backgroundColor: '#fff' }}
            />
          }
        />
      )}
      rodape={
        <View className="pb-3">
          <Botao titulo={`Aplicar contagem (${preenchidos.length})`} cheio tamanho="lg" desabilitado={!preenchidos.length} onPress={revisar} />
          <Sheet
            aberta={!!confirmando}
            aoFechar={() => setConfirmando(null)}
            titulo="Confirmar contagem"
            descricao={
              confirmando
                ? `${confirmando.length === 1 ? '1 item muda' : `${confirmando.length} itens mudam`} de saldo. O ajuste fica no histórico e não pode ser desfeito, só corrigido com outro ajuste.`
                : undefined
            }>
            <View className="gap-3 pb-2">
              <ScrollView style={{ maxHeight: 280 }} contentContainerStyle={{ gap: 8 }}>
                {(confirmando ?? []).map((d) => (
                  <Texto key={d.productId} v="corpo" style={{ fontSize: 15 }}>
                    {stockCountDiffText(d)}
                  </Texto>
                ))}
              </ScrollView>
              <Botao titulo="Aplicar contagem" variante="perigo" cheio tamanho="lg" onPress={() => void aplicar()} carregando={contar.isPending} />
              <Botao titulo="Voltar" variante="fantasma" cheio onPress={() => setConfirmando(null)} />
            </View>
          </Sheet>
        </View>
      }
    />
  );
}
