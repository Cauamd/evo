import { EVO_CONTACT, EXPORT_KINDS, SEGMENTS, companyProfileSchema, evoWhatsAppLink, exportFileName, exportHeader, exportRows, formatDate, maskDocument, mascararTelefone, planDisplayName, subscriptionBanner, type CompanyProfileValues, type ExportKind } from '@evo/core';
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
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { AtSign, Building2, CirclePlay, Download, FileSpreadsheet, Gem, Info, Landmark, LifeBuoy, ListChecks, LogOut, MessageCircle, Palette, ShieldCheck, Sparkle, Tags, Trash2, Undo2, UserX, UsersRound } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Linking, View } from 'react-native';

import { compartilharCsv } from '@/lib/csv';
import { mudarGuia } from '@/lib/guia';
import { rota } from '@/lib/ir';
import { INSTAGRAM_EVO } from '@/lib/vitrine';
import { Page } from '@/ui/casca/Page';
import { Aviso, Botao, Campo, Chip, ErroTela, Selo, Sheet, Skeleton, Texto, TituloSecao, avisar } from '@/ui/evo';
import { FolhaCategorias } from '@/ui/perfil/Categorias';
import { GrupoAjustes, LinhaAjuste } from '@/ui/perfil/LinhaAjuste';
import { SecaoMeuPerfil } from '@/ui/perfil/MeuPerfil';
import { SecaoSeguranca } from '@/ui/perfil/Seguranca';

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

const abrirFora = (url: string) => void Linking.openURL(url).catch(() => avisar('Não deu para abrir', { tom: 'erro' }));

/** Configurações: dados da empresa, regras do funcionário, assinatura, seus dados e exclusão (LGPD). */
export default function Configuracoes() {
  const router = useRouter();
  const { active } = useCompany();
  const dono = active?.role === 'owner';
  const cobranca = useFeature('cobranca');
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

  const [categorias, setCategorias] = useState(false);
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
        </View>

        <GrupoAjustes titulo="Empresa">
          <LinhaAjuste
            icone={Building2}
            rotulo={p.name}
            dica={[p.document ? maskDocument(p.document) : '', p.phone ? mascararTelefone(p.phone) : '', p.email ?? ''].filter(Boolean).join(' · ') || (dono ? 'Complete CPF ou CNPJ, telefone e e-mail' : undefined)}
            {...(dono && escreve ? { onPress: () => setEditando(true) } : {})}
          />
          {dono ? <LinhaAjuste icone={Sparkle} rotulo="Perfil do negócio" dica="Tipo de trabalho, como vende e o que mais pesa" onPress={() => router.push(rota('/bem-vindo'))} /> : null}
          {dono ? <LinhaAjuste icone={Palette} rotulo="Perfil e marca" dica="Logo, cores e cantos" onPress={() => router.push(rota('/marca'))} /> : null}
          {dono ? <LinhaAjuste icone={UsersRound} rotulo="Usuários e convites" dica="Quem entra e o que cada pessoa pode fazer" onPress={() => router.push(rota('/equipe'))} /> : null}
        </GrupoAjustes>

        {dono ? (
        <GrupoAjustes titulo="Plano" acao={assinatura.data ? <Selo texto={planDisplayName(assinatura.data)} tom="neutro" /> : undefined}>
          <LinhaAjuste icone={Gem} rotulo="Ver planos" dica={banner?.title ?? (assinatura.data ? ESTADO[assinatura.data.state] : undefined)} onPress={() => router.push(rota('/planos'))} />
        </GrupoAjustes>
        ) : null}

        <SecaoSeguranca />

        {dono && has('stock') ? (
          <View>
            <TituloSecao>Venda sem estoque</TituloSecao>
            <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel="Venda sem estoque">
              <Chip rotulo="Avisar e deixar vender" ativo={p.settings.stockPolicy === 'warn'} onPress={() => void mudarRegra({ stockPolicy: 'warn' })} />
              <Chip rotulo="Bloquear a venda" ativo={p.settings.stockPolicy === 'block'} onPress={() => void mudarRegra({ stockPolicy: 'block' })} />
            </View>
          </View>
        ) : null}

        <GrupoAjustes titulo="Cadastros">
          {has('products') ? <LinhaAjuste icone={Tags} rotulo="Categorias de produto" onPress={() => setCategorias(true)} /> : null}
          {dono && cobranca ? <LinhaAjuste icone={Landmark} rotulo="Conta de cobrança" dica="Sua conta Asaas para Pix e boleto" onPress={() => router.push(rota('/cobrancas/conta'))} /> : null}
          {dono ? <LinhaAjuste icone={FileSpreadsheet} rotulo="Importar planilha" dica="Clientes, produtos e fornecedores" onPress={() => router.push(rota('/importar'))} /> : null}
        </GrupoAjustes>

        {dono ? (
          <GrupoAjustes titulo="App">
            <LinhaAjuste
              icone={CirclePlay}
              rotulo="Ver o tour de novo"
              onPress={() => {
                mudarGuia({ tourAberto: true });
                router.dismissTo(rota('/'));
              }}
            />
            <LinhaAjuste
              icone={ListChecks}
              rotulo="Mostrar primeiros passos"
              onPress={() => {
                mudarGuia({ passosEscondidos: false, passosRecolhidos: false });
                avisar('Primeiros passos de volta no Início');
              }}
            />
          </GrupoAjustes>
        ) : null}

        <GrupoAjustes titulo="Dados e privacidade">
          {dono ? <LinhaAjuste icone={ShieldCheck} rotulo="Backup e histórico" dica="Cópias diárias e desfazer alterações" onPress={() => router.push(rota('/historico'))} /> : null}
          {dono
            ? EXPORT_KINDS.filter((k) => (k.value === 'customers' ? has('customers') : k.value === 'products' ? has('products') : k.value === 'sales' ? has('sales') : has('purchases'))).map((k) => (
                <LinhaAjuste key={k.value} icone={Download} rotulo={`Baixar ${k.label.toLowerCase()}`} {...(baixando === k.value ? { dica: 'Preparando a planilha…' } : {})} desabilitado={baixando !== null} onPress={() => void baixar(k.value)} />
              ))
            : null}
          {dono && agendada ? <LinhaAjuste icone={Undo2} rotulo="Desfazer a exclusão da empresa" desabilitado={desfazerExclusao.isPending} onPress={() => void desfazerExclusao.mutateAsync().catch((e: Error) => setErro(e.message))} /> : null}
          {dono && !agendada ? <LinhaAjuste icone={Trash2} rotulo="Excluir esta empresa" dica="Agenda para daqui a 30 dias" perigo onPress={() => (setErro(null), setApagar('empresa'))} /> : null}
          <LinhaAjuste icone={UserX} rotulo="Excluir minha conta" perigo onPress={() => (setErro(null), setApagar('conta'))} />
        </GrupoAjustes>

        <GrupoAjustes titulo="Sobre">
          <LinhaAjuste icone={LifeBuoy} rotulo="Ajuda e suporte" onPress={() => router.push(rota('/suporte'))} />
          <LinhaAjuste icone={MessageCircle} rotulo="Falar com a Evo" dica={EVO_CONTACT.whatsappLabel} onPress={() => abrirFora(evoWhatsAppLink('Olá! Quero saber mais sobre a Evo.'))} />
          <LinhaAjuste icone={AtSign} rotulo="Instagram" dica={INSTAGRAM_EVO.rotulo} onPress={() => abrirFora(INSTAGRAM_EVO.url)} />
          <LinhaAjuste icone={Info} rotulo={`Evo app ${Constants.expoConfig?.version ?? ''}`.trim()} dica="Seus dados ficam guardados na nuvem, iguais no app e no computador" />
        </GrupoAjustes>

        <View className="mt-6">
          <Botao titulo="Sair da conta" variante="secundario" icone={LogOut} cheio onPress={() => void signOut()} />
        </View>
      </Page>

      <FolhaCategorias aberta={categorias} aoFechar={() => setCategorias(false)} />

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
