import { IMPORT_COLUMNS, MAX_IMPORT_ROWS, importTemplate, planImport, plural, type CustomerImportRow, type ImportKind, type ImportPlan, type ProductImportRow } from '@evo/core';
import { useImportRows, useModules, usePermissions, useWritable, type ImportResult } from '@evo/data';
import { FileSpreadsheet } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { compartilharCsv } from '@/lib/csv';
import { escolherPlanilha } from '@/lib/planilha';
import { Page } from '@/ui/casca/Page';
import { Aviso, Botao, Card, Chip, Texto, Vazio } from '@/ui/evo';

type Plano = ImportPlan<ProductImportRow> | ImportPlan<CustomerImportRow>;

const NOMES: Record<ImportKind, string> = { products: 'produtos', customers: 'clientes' };
const UM: Record<ImportKind, string> = { products: 'produto', customers: 'cliente' };
const qtd = (n: number, k: ImportKind) => `${n} ${n === 1 ? UM[k] : NOMES[k]}`;

/** Importar planilha CSV de produtos ou clientes: escolher o arquivo, conferir as linhas e importar. */
export default function Importar() {
  const { has } = useModules();
  const { can } = usePermissions();
  const escreve = useWritable();
  const podeProdutos = has('products') && can('edit_products');
  const podeClientes = has('customers');
  const [kind, setKind] = useState<ImportKind>(podeProdutos ? 'products' : 'customers');
  const [arquivo, setArquivo] = useState<string | null>(null);
  const [plano, setPlano] = useState<Plano | null>(null);
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ImportResult | null>(null);
  const importar = useImportRows();

  if (!podeProdutos && !podeClientes)
    return (
      <Page titulo="Importar planilha" voltar>
        <Vazio icone={FileSpreadsheet} titulo="Importação indisponível" texto="Ligue Produtos ou Clientes, ou peça ao dono a permissão de cadastrar produtos." />
      </Page>
    );

  const trocar = (k: ImportKind) => {
    setKind(k);
    setPlano(null);
    setArquivo(null);
    setResultado(null);
    setErro(null);
  };

  const escolher = async () => {
    setErro(null);
    setResultado(null);
    setLendo(true);
    try {
      const lido = await escolherPlanilha();
      if (!lido) return;
      setArquivo(lido.nome);
      setPlano(kind === 'products' ? planImport('products', lido.matriz) : planImport('customers', lido.matriz));
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para ler o arquivo.');
    } finally {
      setLendo(false);
    }
  };

  const boas = plano?.rows.filter((r) => r.ok) ?? [];
  const ruins = plano?.rows.filter((r) => !r.ok) ?? [];

  const enviar = async () => {
    if (!plano || !boas.length) return;
    setErro(null);
    try {
      const linhas = boas.map((r) => r.row!);
      const r = kind === 'products' ? await importar.mutateAsync({ kind, rows: linhas as ProductImportRow[] }) : await importar.mutateAsync({ kind, rows: linhas as CustomerImportRow[] });
      setResultado(r);
      setPlano(null);
      setArquivo(null);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para importar agora.');
    }
  };

  return (
    <Page titulo="Importar planilha" voltar>
      <View className="gap-4">
        {!escreve ? <Aviso tom="aviso" texto="Seu teste ou assinatura venceu. Dá para olhar, mas não para importar." /> : null}
        {podeProdutos && podeClientes ? (
          <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup" accessibilityLabel="O que importar">
            <Chip rotulo="Produtos" ativo={kind === 'products'} onPress={() => trocar('products')} />
            <Chip rotulo="Clientes" ativo={kind === 'customers'} onPress={() => trocar('customers')} />
          </View>
        ) : null}

        <Card className="gap-3">
          <Texto v="corpo" peso={600}>
            1. Pegue o modelo
          </Texto>
          <Texto v="legenda" cor="inkSoft">
            A primeira linha tem os nomes das colunas, em qualquer ordem: {IMPORT_COLUMNS[kind].map((c) => c.label).join(', ')}. Até {MAX_IMPORT_ROWS} linhas por vez.
          </Texto>
          <Botao titulo="Baixar o modelo (CSV)" variante="secundario" cheio onPress={() => void compartilharCsv(`modelo-${NOMES[kind]}.csv`, importTemplate(kind))} />
        </Card>

        <Card className="gap-3">
          <Texto v="corpo" peso={600}>
            2. Escolha o arquivo
          </Texto>
          <Texto v="legenda" cor="inkSoft">
            Arquivo .csv (no Excel: Salvar como, CSV). Para .xlsx, use o Evo no navegador.
          </Texto>
          <Botao titulo={arquivo ? `Trocar arquivo (${arquivo})` : 'Escolher arquivo'} cheio carregando={lendo} desabilitado={!escreve} onPress={() => void escolher()} />
        </Card>

        {erro ? <Aviso tom="erro" texto={erro} /> : null}

        {plano && plano.missing.length > 0 ? <Aviso tom="erro" texto={`Faltam colunas obrigatórias: ${plano.missing.join(', ')}. Confira os nomes na primeira linha.`} /> : null}
        {plano && plano.tooMany ? <Aviso tom="erro" texto={`A planilha passa de ${MAX_IMPORT_ROWS} linhas. Divida em partes menores.`} /> : null}
        {plano && plano.ignored.length > 0 ? (
          <Texto v="legenda" cor="inkSoft">
            Colunas ignoradas: {plano.ignored.join(', ')}.
          </Texto>
        ) : null}

        {plano && plano.missing.length === 0 && !plano.tooMany ? (
          <Card className="gap-3">
            <Texto v="corpo" peso={600}>
              3. Confira e importe
            </Texto>
            <Texto v="legenda" cor="inkSoft">
              {plural(boas.length, 'pronta', 'prontas')} · {ruins.length} com problema
            </Texto>
            {ruins.slice(0, 8).map((r) => (
              <View key={r.line} className="gap-0.5">
                <Texto v="corpo" style={{ fontSize: 15 }} numberOfLines={1}>
                  Linha {r.line} · {r.preview}
                </Texto>
                <Texto v="legenda" cor="erroInk">
                  {r.errors.join(' ')}
                </Texto>
              </View>
            ))}
            {ruins.length > 8 ? (
              <Texto v="legenda" cor="inkSoft">
                e mais {ruins.length - 8} com problema.
              </Texto>
            ) : null}
            {ruins.length > 0 ? (
              <Texto v="legenda" cor="inkSoft">
                As linhas com problema ficam de fora. Corrija no arquivo e importe de novo.
              </Texto>
            ) : null}
            <Botao titulo={boas.length ? `Importar ${qtd(boas.length, kind)}` : 'Nada para importar'} cheio tamanho="lg" desabilitado={!boas.length} carregando={importar.isPending} onPress={() => void enviar()} />
          </Card>
        ) : null}

        {resultado ? (
          <Aviso
            tom="sucesso"
            texto={`${qtd(resultado.inserted, kind)} ${resultado.inserted === 1 ? 'importado' : 'importados'}.${resultado.skipped.length ? ` ${resultado.skipped.length} já existiam e ficaram de fora.` : ''}${resultado.errors.length ? ` ${resultado.errors.length} deram erro.` : ''}`}
          />
        ) : null}
      </View>
    </Page>
  );
}
