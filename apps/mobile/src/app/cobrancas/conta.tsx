import { CHARGE_METHODS, CHARGE_METHOD_LABEL, formatDateTime, looksLikeAsaasKey, type ChargeMethod } from '@evo/core';
import { useConnectGateway, useDisconnectGateway, useFeature, useGatewayAccount, usePermissions, useSetGatewayFees } from '@evo/data';
import { PlugZap, Unplug } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { textoErro } from '@/lib/erro';
import { SemAcesso, TelaBloqueada } from '@/ui/casca/Liberar';
import { Page } from '@/ui/casca/Page';
import { Botao, Campo, Card, Chips, Confirmar, ErroTela, LinhaDado, Nota, Selo, Skeleton, TituloSecao, avisar } from '@/ui/evo';

/** Conta Asaas do próprio negócio (ADR 0027). A chave vai direto para o servidor; aqui só aparecem os 4 últimos caracteres. */
export default function ContaAsaas() {
  const permitido = useFeature('cobranca');
  const { isOwner } = usePermissions();
  const conta = useGatewayAccount();
  if (!permitido) return <TelaBloqueada titulo="Conta Asaas" recurso="cobranca" />;
  if (!isOwner) return <SemAcesso titulo="Conta Asaas" />;
  return (
    <Page titulo="Conta Asaas" voltar semIcones>
      <Nota texto="O dinheiro vai direto para a sua conta Asaas. O Evo não recebe nem repassa valores: só cria as cobranças e dá baixa quando o cliente paga." />
      <View className="mt-4">
        {conta.isLoading ? <Skeleton className="h-40 rounded-card" /> : conta.isError ? <ErroTela texto="Não deu para carregar a conta." onTentar={() => void conta.refetch()} /> : conta.data ? <Ligada key={conta.data.connectedAt} /> : <Ligar />}
      </View>
    </Page>
  );
}

function Ligar() {
  const conectar = useConnectGateway();
  const [chave, setChave] = useState('');
  const [ambiente, setAmbiente] = useState<'sandbox' | 'production'>('production');
  const [erro, setErro] = useState<string | undefined>();
  const enviar = () => {
    if (!looksLikeAsaasKey(chave)) return setErro('Confira a chave: ela é longa e não tem espaços.');
    conectar.mutate(
      { apiKey: chave, environment: ambiente },
      { onSuccess: () => (setChave(''), avisar('Conta Asaas ligada', { detalhe: 'Já dá para gerar cobranças.' })), onError: (e) => setErro(textoErro(e)) },
    );
  };
  return (
    <Card className="gap-4">
      <Chips
        rotulo="Ambiente"
        valor={ambiente}
        onChange={setAmbiente}
        opcoes={[
          { id: 'production', rotulo: 'Produção' },
          { id: 'sandbox', rotulo: 'Teste' },
        ]}
      />
      <Campo
        rotulo="Chave da API da sua conta Asaas"
        value={chave}
        onChangeText={(t) => (setChave(t), setErro(undefined))}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        mono
        placeholder="$aact_…"
        erro={erro}
        dica="No Asaas: Integrações, Chaves de API. Fica guardada no servidor; aqui mostramos só o final."
      />
      <Botao titulo="Conectar" icone={PlugZap} tamanho="lg" cheio desabilitado={!chave.trim()} carregando={conectar.isPending} onPress={enviar} />
    </Card>
  );
}

function Ligada() {
  const { data: g } = useGatewayAccount();
  const desligar = useDisconnectGateway();
  const salvar = useSetGatewayFees();
  const [taxas, setTaxas] = useState<Record<ChargeMethod, string>>(() => ({ pix: texto(g?.fees.pix), boleto: texto(g?.fees.boleto), card: texto(g?.fees.card) }));
  const [confirmar, setConfirmar] = useState(false);
  const [erro, setErro] = useState<string | undefined>();
  if (!g) return null;
  const guardar = () => {
    const n = { pix: numero(taxas.pix), boleto: numero(taxas.boleto), card: numero(taxas.card) };
    if (Object.values(n).some((v) => !(v >= 0 && v <= 20))) return setErro('Use taxas de 0 a 20%.');
    setErro(undefined);
    salvar.mutate(n, { onSuccess: () => avisar('Taxas salvas'), onError: (e) => setErro(textoErro(e)) });
  };
  return (
    <>
      <Card className="gap-1">
        <View className="mb-1 flex-row">
          <Selo texto={g.environment === 'production' ? 'Conectado' : 'Conectado (teste)'} tom="sucesso" />
        </View>
        <LinhaDado rotulo="Chave" valor={`•••• ${g.keyHint}`} />
        <LinhaDado rotulo="Ligada em" valor={formatDateTime(g.connectedAt)} />
        <View className="mt-3">
          <Botao titulo="Desligar" variante="secundario" icone={Unplug} cheio onPress={() => setConfirmar(true)} />
        </View>
      </Card>
      <TituloSecao>Taxas do seu contrato (%)</TituloSecao>
      <Card className="gap-4">
        <View className="flex-row gap-2">
          {CHARGE_METHODS.map((m) => (
            <View key={m} className="flex-1">
              <Campo rotulo={CHARGE_METHOD_LABEL[m]} mono keyboardType="decimal-pad" maxLength={5} value={taxas[m]} onChangeText={(t) => setTaxas({ ...taxas, [m]: t.replace(/[^\d,.]/g, '') })} />
            </View>
          ))}
        </View>
        <Nota texto="Você informa; o Evo só usa para mostrar quanto cai líquido." />
        {erro ? <Nota tom="aviso" texto={erro} /> : null}
        <Botao titulo="Salvar taxas" variante="secundario" cheio carregando={salvar.isPending} onPress={guardar} />
      </Card>
      <Confirmar
        aberta={confirmar}
        aoFechar={() => setConfirmar(false)}
        titulo="Desligar a conta Asaas?"
        texto="As cobranças em aberto continuam no Asaas, mas o Evo para de dar baixa sozinho. Dá para ligar de novo depois."
        rotuloConfirmar="Desligar"
        carregando={desligar.isPending}
        onConfirmar={() => desligar.mutate(undefined, { onSuccess: () => avisar('Conta Asaas desligada', { tom: 'info' }), onError: (e) => avisar('Não deu para desligar', { detalhe: textoErro(e), tom: 'erro' }) })}
      />
    </>
  );
}

const texto = (n: number | undefined) => String(n ?? 0).replace('.', ',');
const numero = (t: string) => Number(t.replace(',', '.') || 0);
