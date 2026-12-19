import { BRAND_FONT, BRAND_PALETTES, EVO_BRAND, accessibleBrand, contrast, cpfCnpjValido, isHex, maskDocument, mascararTelefone, type Brand, type BrandFont } from '@evo/core';
import { useCompanyBrand, useResetBrand, useSaveBrand, useUploadCompanyLogo } from '@evo/data';
import * as DocumentPicker from 'expo-document-picker';
import { Check, ImagePlus, RotateCcw, Trash2 } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { lerBytes } from '@/lib/arquivo';
import { textoErro } from '@/lib/erro';
import { Botao, BotaoIcone, Campo, Card, Chips, Confirmar, ErroTela, Icone, Nota, Skeleton, Texto, TituloSecao, avisar } from '@/ui/evo';

import { LogoMarca, PreviaMarca } from './PreviaMarca';

type Erros = Partial<Record<'primary' | 'secondary' | 'doc' | 'phone', string>>;
type LogoNovo = { uri: string; bytes: Uint8Array; tipo: 'image/jpeg' | 'image/png' | 'image/webp' } | null | undefined;

const digitos = (t: string) => t.replace(/\D/g, '');
const umaCasa = (n: number) => n.toFixed(1).replace('.', ',');
const LIMITE_LOGO = 2 * 1024 * 1024;

function validar(b: Brand): Erros {
  const e: Erros = {};
  if (!isHex(b.primary)) e.primary = 'Use o formato #RRGGBB.';
  if (!isHex(b.secondary)) e.secondary = 'Use o formato #RRGGBB.';
  const doc = digitos(b.business.doc);
  if (doc && !((doc.length === 11 || doc.length === 14) && cpfCnpjValido(doc))) e.doc = 'CPF ou CNPJ inválido.';
  if (b.business.phone && digitos(b.business.phone).length < 10) e.phone = 'Telefone com DDD.';
  return e;
}

/** Personalização da marca (Deluxe, F4 T9): logo, cores com contraste garantido, jeito do sistema e dados dos recibos. */
export function EditorMarca() {
  const salvo = useCompanyBrand();
  if (salvo.isLoading) return <Skeleton className="h-80 rounded-card" />;
  if (salvo.isError || !salvo.data) return <ErroTela texto="Não deu para carregar a marca." onTentar={() => void salvo.refetch()} />;
  return <Editor inicial={salvo.data.brand} logoSalvo={salvo.data.logoUrl} empresa={salvo.data.companyName} />;
}

function Editor({ inicial, logoSalvo, empresa }: { inicial: Brand; logoSalvo: string | null; empresa: string }) {
  const [b, setB] = useState(inicial);
  const [logo, setLogo] = useState<LogoNovo>(undefined);
  const [erros, setErros] = useState<Erros>({});
  const [voltarPadrao, setVoltarPadrao] = useState(false);
  const enviarLogo = useUploadCompanyLogo();
  const salvar = useSaveBrand();
  const padrao = useResetBrand();

  const logoUrl = logo === undefined ? logoSalvo : logo?.uri ?? null;
  const nome = b.businessName.trim() || empresa;
  const sujo = logo !== undefined || JSON.stringify(b) !== JSON.stringify(inicial);
  const cor = isHex(b.primary) ? b.primary : EVO_BRAND.primary;
  const c = accessibleBrand(cor);
  const set = <K extends keyof Brand>(k: K, v: Brand[K]) => setB((x) => ({ ...x, [k]: v }));
  const negocio = (k: keyof Brand['business'], v: string) => setB((x) => ({ ...x, business: { ...x.business, [k]: v } }));

  const escolherLogo = async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: ['image/png', 'image/jpeg', 'image/webp'], copyToCacheDirectory: true, multiple: false });
    const a = r.canceled ? undefined : r.assets[0];
    if (!a) return;
    const tipo = a.mimeType;
    try {
      const bytes = await lerBytes(a.uri);
      if ((tipo !== 'image/png' && tipo !== 'image/jpeg' && tipo !== 'image/webp') || bytes.byteLength > LIMITE_LOGO) return avisar('Use JPG, PNG ou WEBP de até 2 MB', { tom: 'erro' });
      setLogo({ uri: a.uri, bytes, tipo });
    } catch (e) {
      avisar('Não deu para abrir a imagem', { detalhe: textoErro(e), tom: 'erro' });
    }
  };

  const gravar = async () => {
    const e = validar(b);
    setErros(e);
    if (Object.keys(e).length) return avisar('Confira os campos marcados', { tom: 'erro' });
    try {
      const url = logo ? await enviarLogo.mutateAsync({ body: logo.bytes.slice().buffer, contentType: logo.tipo }) : logo;
      await salvar.mutateAsync({ brand: b, ...(url !== undefined ? { logoUrl: url } : {}) });
      setLogo(undefined);
      avisar('Marca salva', { detalhe: 'Sistema, recibos e orçamentos já estão com a sua cara.' });
    } catch (x) {
      avisar('Não deu para salvar a marca', { detalhe: textoErro(x), tom: 'erro' });
    }
  };

  return (
    <View>
      <TituloSecao>Prévia ao vivo</TituloSecao>
      <PreviaMarca marca={b} logoUrl={logoUrl} nome={nome} />

      <TituloSecao>Logo e nome</TituloSecao>
      <Card className="gap-4">
        <View className="flex-row items-center gap-3">
          <View className="h-16 w-16 items-center justify-center rounded-[16px] border border-line-light bg-white">
            <LogoMarca marca={b} logoUrl={logoUrl} nome={nome} tamanho={44} />
          </View>
          <View className="h-16 w-16 items-center justify-center rounded-[16px] bg-base">
            <LogoMarca marca={b} logoUrl={logoUrl} nome={nome} tamanho={44} />
          </View>
          {logoUrl ? (
            <View className="ml-auto">
              <BotaoIcone rotulo="Tirar logo" icone={Trash2} cor="erroInk" onPress={() => setLogo(logoSalvo ? null : undefined)} />
            </View>
          ) : null}
        </View>
        <Botao titulo={logoUrl ? 'Trocar logo' : 'Enviar logo'} icone={ImagePlus} variante="secundario" cheio onPress={() => void escolherLogo()} />
        <Campo rotulo="Nome do negócio" value={b.businessName} onChangeText={(t) => set('businessName', t)} maxLength={40} placeholder={empresa} dica={`Em branco, usa “${empresa}”`} />
      </Card>

      <TituloSecao>Cores</TituloSecao>
      <Card className="gap-4">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-4" contentContainerClassName="gap-2 px-4">
          {BRAND_PALETTES.map((p) => {
            const on = b.primary === p.primary && b.secondary === p.secondary;
            return (
              <Pressable
                key={p.name}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`Paleta ${p.name}`}
                onPress={() => setB((x) => ({ ...x, primary: p.primary, secondary: p.secondary }))}
                className={`h-11 flex-row items-center gap-2 rounded-full border bg-white pl-1.5 pr-3 ${on ? 'border-ink' : 'border-line-light'}`}>
                <View className="flex-row">
                  <View className="h-7 w-7 rounded-full" style={{ backgroundColor: p.primary }} />
                  <View className="-ml-2 h-7 w-7 rounded-full border-2 border-white" style={{ backgroundColor: p.secondary }} />
                </View>
                <Texto v="legenda" style={{ fontSize: 14 }}>
                  {p.name}
                </Texto>
                {on ? <Icone icone={Check} tamanho={16} cor="ink" /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
        <CampoCor rotulo="Cor principal" valor={b.primary} onChange={(v) => set('primary', v)} erro={erros.primary} />
        <CampoCor rotulo="Cor secundária" valor={b.secondary} onChange={(v) => set('secondary', v)} erro={erros.secondary} />
        <View className="items-start gap-2">
          <View className="rounded-[10px] px-3 py-2" style={{ backgroundColor: c.brand }}>
            <Texto v="legenda" peso={500} style={{ color: c.contrastText, fontSize: 14 }}>
              Texto no botão
            </Texto>
          </View>
          <Texto v="legenda" cor={c.adjusted ? 'avisoInk' : 'sucessoInk'} accessibilityLiveRegion="polite">
            {c.adjusted
              ? `Essa cor fica difícil de ler (contraste ${umaCasa(contrast(cor, c.contrastText))}:1). Ajustamos o tom para ${umaCasa(c.ratio)}:1, o mínimo para todo mundo ler bem.`
              : `Contraste ${umaCasa(c.ratio)}:1. Leitura confortável.`}
          </Texto>
        </View>
      </Card>

      <TituloSecao>Jeito do sistema</TituloSecao>
      <Card className="gap-4">
        <Opcao rotulo="Tema">
          <Chips rotulo="Tema" quebrar valor={b.theme} onChange={(v) => set('theme', v)} opcoes={[{ id: 'evo', rotulo: 'Evo' }, { id: 'claro', rotulo: 'Claro' }, { id: 'escuro', rotulo: 'Escuro' }]} />
        </Opcao>
        <Opcao rotulo="Fonte">
          <Chips rotulo="Fonte" quebrar valor={b.font} onChange={(v) => set('font', v)} opcoes={(Object.keys(BRAND_FONT) as BrandFont[]).map((f) => ({ id: f, rotulo: BRAND_FONT[f].label }))} />
        </Opcao>
        <Opcao rotulo="Cantos">
          <Chips rotulo="Cantos" quebrar valor={b.corners} onChange={(v) => set('corners', v)} opcoes={[{ id: 'arredondado', rotulo: 'Arredondados' }, { id: 'reto', rotulo: 'Retos' }]} />
        </Opcao>
        <Opcao rotulo="Densidade">
          <Chips rotulo="Densidade" quebrar valor={b.density} onChange={(v) => set('density', v)} opcoes={[{ id: 'confortavel', rotulo: 'Confortável' }, { id: 'compacta', rotulo: 'Compacta' }]} />
        </Opcao>
        <Nota texto="No app valem o logo e a cor principal. Tema, fonte, cantos e densidade aparecem no Evo pelo computador, nos recibos e nos orçamentos." />
      </Card>

      <TituloSecao>Dados do negócio</TituloSecao>
      <Card className="gap-4">
        <Campo rotulo="CPF ou CNPJ (opcional)" mono keyboardType="number-pad" value={b.business.doc} onChangeText={(t) => negocio('doc', maskDocument(t))} erro={erros.doc} />
        <Campo rotulo="Telefone (opcional)" mono keyboardType="phone-pad" value={b.business.phone} onChangeText={(t) => negocio('phone', mascararTelefone(t))} erro={erros.phone} />
        <Campo rotulo="Endereço (opcional)" value={b.business.address} maxLength={120} onChangeText={(t) => negocio('address', t)} />
        <Campo rotulo="Rodapé do recibo" value={b.business.receiptFooter} maxLength={120} onChangeText={(t) => negocio('receiptFooter', t)} />
        <Campo rotulo="Mensagem de agradecimento" value={b.business.thanks} maxLength={160} multiline onChangeText={(t) => negocio('thanks', t)} />
      </Card>

      <View className="mt-5 gap-2">
        <Botao titulo={sujo ? 'Salvar marca' : 'Tudo salvo'} tamanho="lg" cheio desabilitado={!sujo} carregando={salvar.isPending || enviarLogo.isPending} onPress={() => void gravar()} />
        <Botao titulo="Voltar ao padrão Evo" icone={RotateCcw} variante="fantasma" cheio onPress={() => setVoltarPadrao(true)} />
      </View>
      <Confirmar
        aberta={voltarPadrao}
        aoFechar={() => setVoltarPadrao(false)}
        titulo="Voltar para o padrão Evo?"
        texto="Cores, fonte e dados do recibo voltam para o padrão. O logo continua."
        rotuloConfirmar="Voltar ao padrão"
        perigo={false}
        carregando={padrao.isPending}
        onConfirmar={() =>
          padrao.mutate(undefined, {
            onSuccess: () => {
              setB(EVO_BRAND);
              setErros({});
              setVoltarPadrao(false);
              avisar('Voltou para o padrão Evo', { tom: 'info' });
            },
            onError: (e) => avisar('Não deu para voltar ao padrão', { detalhe: textoErro(e), tom: 'erro' }),
          })
        }
      />
    </View>
  );
}

function Opcao({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <View className="gap-1.5">
      <Texto v="corpo" peso={500} style={{ fontSize: 14, lineHeight: 20 }}>
        {rotulo}
      </Texto>
      {children}
    </View>
  );
}

/** Cor por código, com a amostra ao lado (o celular não tem seletor de cor próprio; as paletas prontas cobrem o resto). */
function CampoCor({ rotulo, valor, onChange, erro }: { rotulo: string; valor: string; onChange: (v: string) => void; erro?: string | undefined }) {
  return (
    <Campo
      rotulo={rotulo}
      mono
      autoCapitalize="none"
      autoCorrect={false}
      maxLength={7}
      value={valor}
      onChangeText={(t) => onChange(`#${t.replace(/[^0-9a-f]/gi, '').slice(0, 6).toLowerCase()}`)}
      erro={erro}
      esquerda={<View className="h-7 w-7 rounded-[8px] border border-line-light" style={{ backgroundColor: isHex(valor) ? valor : '#ffffff' }} />}
    />
  );
}
