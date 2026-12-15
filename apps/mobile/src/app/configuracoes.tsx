import { EXPORT_KINDS, SEGMENTS, companyProfileSchema, exportFileName, exportHeader, exportRows, formatDate, maskDocument, mascararTelefone, planDisplayName, subscriptionBanner, type CompanyProfileValues, type ExportKind } from '@evo/core';
import {
  useAuth,
  useCancelCompanyDeletion,
  useCompany,
  useCompanyProfile,
  useDeleteMyAccount,
  useExportData,
  useFeature,
  useModules,
  useRequestCompanyDeletion,
  useSaveCompanyProfile,
  useSaveSettings,
  useSubscription,
  useWritable,
} from '@evo/data';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';

import { compartilharCsv } from '@/lib/csv';
import { rota } from '@/lib/ir';
import { Page } from '@/ui/casca/Page';
import { Aviso, Botao, Campo, Card, Chip, ErroTela, Sheet, Skeleton, Texto } from '@/ui/evo';
import { SecaoAtalhos, SecaoMeuPerfil } from '@/ui/perfil/MeuPerfil';

type TextoCampo = Exclude<keyof CompanyProfileValues, 'segment'>;
type Apagar = 'empresa' | 'conta' | null;

const ESTADO: Record<string, string> = {
  trial: 'Teste grátis',
  trial_expired: 'Teste vencido',
  active: 'Em dia',
  grace: 'Vencida, na tolerância',
  overdue: 'Em atraso',
  canceled: 'Cancelada',
};

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <View className="gap-2">
      <Texto v="tag" cor="inkSoft" accessibilityRole="header" style={{ textTransform: 'uppercase' }}>
        {titulo}
      </Texto>
      {children}
    </View>
  );
}

/** Configurações: dados da empresa, regras do funcionário, assinatura, seus dados e exclusão (LGPD). */
export default function Configuracoes() {
  const router = useRouter();
  const { active } = useCompany();
  const dono = active?.role === 'owner';
  const marcaPropria = useFeature('marca-propria');
  const { has } = useModules();
  const escreve = useWritable();
  const { signOut } = useAuth();
  const perfil = useCompanyProfile();
  const assinatura = useSubscription();
  const salvarRegras = useSaveSettings();
  const salvarEmpresa = useSaveCompanyProfile();
  const exportar = useExportData();
  const pedirExclusao = useRequestCompanyDeletion();
  const desfazerExclusao = useCancelCompanyDeletion();
  const apagarConta = useDeleteMyAccount();

  const [editando, setEditando] = useState(false);
  const [apagar, setApagar] = useState<Apagar>(null);
  const [frase, setFrase] = useState('');
  const [baixando, setBaixando] = useState<ExportKind | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const p = perfil.data;
  const agendada = p?.deletionScheduledFor ?? null;
  const exigida = apagar === 'conta' ? 'EXCLUIR MINHA CONTA' : 'EXCLUIR';
  const banner = assinatura.data ? subscriptionBanner(assinatura.data) : null;

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<CompanyProfileValues>({
    resolver: zodResolver(companyProfileSchema),
    values: p
      ? { name: p.name, document: maskDocument(p.document ?? ''), segment: (p.segment ?? '') as CompanyProfileValues['segment'], phone: mascararTelefone(p.phone ?? ''), email: p.email ?? '' }
      : { name: '', document: '', segment: '', phone: '', email: '' },
  });

  const campo = (name: TextoCampo, rotulo: string, extra: Partial<React.ComponentProps<typeof Campo>> = {}, mascara?: (t: string) => string) => (
    <Controller control={control} name={name} render={({ field }) => <Campo ref={field.ref} rotulo={rotulo} value={field.value} onChangeText={(t) => field.onChange(mascara ? mascara(t) : t)} erro={errors[name]?.message} {...extra} />} />
  );

  const guardarEmpresa = async (v: CompanyProfileValues) => {
    setErro(null);
    try {
      await salvarEmpresa.mutateAsync({ name: v.name, document: v.document, segment: v.segment || null, phone: v.phone, email: v.email });
      setEditando(false);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para salvar.');
    }
  };

  const mudarRegra = async (input: Parameters<typeof salvarRegras.mutateAsync>[0]) => {
    setErro(null);
    try {
      await salvarRegras.mutateAsync(input);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para salvar.');
    }
  };

  const baixar = async (o: ExportKind) => {
    setBaixando(o);
    setErro(null);
    try {
      const data = await exportar.mutateAsync(o);
      await compartilharCsv(exportFileName(o), [exportHeader(data), ...exportRows(data).map((l) => l.map(String))]);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para baixar agora.');
    } finally {
      setBaixando(null);
    }
  };

  const confirmarExclusao = async () => {
    setErro(null);
    try {
      if (apagar === 'empresa') {
        await pedirExclusao.mutateAsync(frase.trim());
        setApagar(null);
        setFrase('');
      } else if (apagar === 'conta') {
        await apagarConta.mutateAsync(frase.trim());
        void signOut();
      }
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para concluir agora.');
    }
  };

  // Erro (inclusive sessão recusada) não pode virar esqueleto para sempre.
  if (perfil.isError)
    return (
      <Page titulo="Configurações" voltar>
        <ErroTela texto="Não deu para carregar as configurações." onTentar={() => void perfil.refetch()} />
      </Page>
    );
  if (perfil.isLoading || !p)
    return (
      <Page titulo="Configurações" voltar>
        <Skeleton className="h-48 rounded-card" />
      </Page>
    );

  return (
    <>
      <Page titulo="Configurações" voltar>
        <View className="gap-6">
          {erro ? <Aviso tom="erro" texto={erro} /> : null}
          {agendada ? <Aviso tom="erro" texto={`Esta empresa será excluída em ${formatDate(agendada)}. Até lá os dados só podem ser lidos e baixados.`} /> : null}

          <SecaoMeuPerfil />

          <Secao titulo="Empresa">
            <Card className="gap-1">
              <Texto v="h4">{p.name}</Texto>
              {p.document ? <Texto v="legenda" cor="inkSoft">{maskDocument(p.document)}</Texto> : null}
              {p.phone ? <Texto v="legenda" cor="inkSoft">{mascararTelefone(p.phone)}</Texto> : null}
              {p.email ? <Texto v="legenda" cor="inkSoft">{p.email}</Texto> : null}
            </Card>
            {dono ? (
              <>
                <Botao titulo="Editar dados da empresa" variante="secundario" cheio desabilitado={!escreve} onPress={() => setEditando(true)} />
                <Botao titulo="Refazer o perfil do negócio" variante="fantasma" cheio onPress={() => router.push(rota('/bem-vindo'))} />
              </>
            ) : null}
          </Secao>

          {dono ? (
            <Secao titulo="Regras da empresa">
              {has('stock') ? (
                <View className="gap-2">
                  <Texto v="corpo" peso={500}>
                    Venda sem estoque
                  </Texto>
                  <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel="Venda sem estoque">
                    <Chip rotulo="Avisar e deixar vender" ativo={p.settings.stockPolicy === 'warn'} onPress={() => void mudarRegra({ stockPolicy: 'warn' })} />
                    <Chip rotulo="Bloquear a venda" ativo={p.settings.stockPolicy === 'block'} onPress={() => void mudarRegra({ stockPolicy: 'block' })} />
                  </View>
                </View>
              ) : null}
              <Texto v="corpo" peso={500}>
                O que o funcionário pode fazer
              </Texto>
              <Texto v="legenda" cor="inkSoft">
                Agora é por pessoa: em Usuários e convites, toque em Acesso e escolha o perfil (Gerente, Vendedor, Caixa, Estoquista) ou ajuste tela por tela.
              </Texto>
              <Botao titulo="Abrir Usuários e convites" variante="secundario" cheio onPress={() => router.push(rota('/equipe'))} />
            </Secao>
          ) : null}

          {dono && marcaPropria ? (
            <Secao titulo="Marca própria">
              <Texto v="legenda" cor="inkSoft">
                O app já usa o logo e a cor da sua empresa. Para mudar, use o computador.
              </Texto>
              <Botao titulo="Como mudar a marca" variante="fantasma" cheio onPress={() => router.push(rota('/marca'))} />
            </Secao>
          ) : null}

          <SecaoAtalhos dono={dono} />

          <Secao titulo="Assinatura">
            <Card className="gap-1">
              <Texto v="h4">{assinatura.data ? planDisplayName(assinatura.data) : 'Carregando…'}</Texto>
              {/* Uma linha só: o aviso ("Teste grátis: faltam 14 dias") já diz o estado; sem aviso, mostra o estado. */}
              {banner ? <Texto v="legenda" cor="inkSoft">{banner.title}</Texto> : assinatura.data ? <Texto v="legenda" cor="inkSoft">{ESTADO[assinatura.data.state] ?? ''}</Texto> : null}
            </Card>
            <Botao titulo="Ver planos" variante="secundario" cheio onPress={() => router.push(rota('/planos'))} />
          </Secao>

          <Secao titulo="Seus dados e privacidade">
            {dono ? (
              <>
                <Texto v="legenda" cor="inkSoft">
                  Baixe suas planilhas antes de excluir qualquer coisa. Cada botão abre o Compartilhar do aparelho.
                </Texto>
                {EXPORT_KINDS.filter((k) => (k.value === 'customers' ? has('customers') : k.value === 'products' ? has('products') : k.value === 'sales' ? has('sales') : has('purchases'))).map((k) => (
                  <Botao key={k.value} titulo={`Baixar ${k.label.toLowerCase()}`} variante="secundario" cheio carregando={baixando === k.value} onPress={() => void baixar(k.value)} />
                ))}
              </>
            ) : null}
            {dono && agendada ? (
              <Botao titulo="Desfazer a exclusão da empresa" cheio carregando={desfazerExclusao.isPending} onPress={() => void desfazerExclusao.mutateAsync().catch((e: Error) => setErro(e.message))} />
            ) : null}
            {dono && !agendada ? <Botao titulo="Excluir esta empresa" variante="perigo" cheio onPress={() => (setErro(null), setApagar('empresa'))} /> : null}
            <Botao titulo="Excluir minha conta" variante="fantasma" cheio onPress={() => (setErro(null), setApagar('conta'))} />
          </Secao>
        </View>
      </Page>

      <Sheet
        aberta={editando}
        aoFechar={() => setEditando(false)}
        titulo="Dados da empresa"
        cheia
        rodape={<Botao titulo="Salvar" cheio tamanho="lg" carregando={salvarEmpresa.isPending} onPress={handleSubmit(guardarEmpresa)} />}>
        <View className="gap-4">
          {erro ? <Aviso tom="erro" texto={erro} /> : null}
          {campo('name', 'Nome da empresa', { autoComplete: 'organization' })}
          {campo('document', 'CPF ou CNPJ (opcional)', { keyboardType: 'number-pad' }, maskDocument)}
          <View className="gap-2">
            <Texto v="corpo" peso={500} style={{ fontSize: 14, lineHeight: 20 }}>
              Tipo de negócio
            </Texto>
            <Controller
              control={control}
              name="segment"
              render={({ field }) => (
                <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
                  {SEGMENTS.map((s) => (
                    <Chip key={s.value} rotulo={s.label} ativo={field.value === s.value} onPress={() => field.onChange(field.value === s.value ? '' : s.value)} />
                  ))}
                </View>
              )}
            />
          </View>
          {campo('phone', 'Telefone ou WhatsApp (opcional)', { keyboardType: 'phone-pad', autoComplete: 'tel' }, mascararTelefone)}
          {campo('email', 'E-mail (opcional)', { keyboardType: 'email-address', autoCapitalize: 'none', autoComplete: 'email' })}
        </View>
      </Sheet>

      <Sheet
        aberta={apagar !== null}
        aoFechar={() => (setApagar(null), setFrase(''))}
        titulo={apagar === 'conta' ? 'Excluir minha conta' : 'Excluir esta empresa'}
        descricao={
          apagar === 'conta'
            ? 'Seu acesso é apagado agora e não dá para voltar. Se você é dono de uma empresa, peça a exclusão dela antes.'
            : 'A empresa fica 30 dias só para leitura e depois é apagada de vez, com clientes, produtos, vendas e estoque. Até o fim do prazo você pode desfazer.'
        }
        rodape={
          <Botao
            titulo={apagar === 'conta' ? 'Excluir minha conta' : 'Agendar exclusão'}
            variante="perigo"
            cheio
            tamanho="lg"
            desabilitado={frase.trim() !== exigida}
            carregando={pedirExclusao.isPending || apagarConta.isPending}
            onPress={() => void confirmarExclusao()}
          />
        }>
        <View className="gap-3">
          {erro ? <Aviso tom="erro" texto={erro} /> : null}
          <Campo rotulo={`Digite ${exigida} para confirmar`} value={frase} onChangeText={setFrase} autoCapitalize="characters" autoCorrect={false} />
        </View>
      </Sheet>
    </>
  );
}
