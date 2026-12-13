"use client";

import { Suspense, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Download, FileSpreadsheet, Upload, XCircle } from "lucide-react";
import { toast } from "sonner";
import { IMPORT_COLUMNS, MAX_IMPORT_ROWS, importTemplate, planImport, plural, toCsv, type CustomerImportRow, type ImportKind, type ImportPlan, type ProductImportRow } from "@evo/core";
import { useImportRows, useModules, usePermissions, type ImportResult } from "@evo/data";
import { useQueryParam } from "@/lib/useQuery";
import { baixarCsv, lerPlanilha } from "@/lib/planilha";
import { cn } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Badge, Callout, Card, CardHeader, EmptyState, PageHeader, PageSkeleton, SectionTag, Tabs } from "@/components/ui/primitives";
import { TableShell, Th, tdClass, trClass } from "@/components/ui/Table";
import { errorText } from "@/components/ui/LoadError";

type Plano = ImportPlan<ProductImportRow> | ImportPlan<CustomerImportRow>;

const NOMES: Record<ImportKind, string> = { products: "produtos", customers: "clientes" };
const UM: Record<ImportKind, string> = { products: "produto", customers: "cliente" };
const qtd = (n: number, k: ImportKind) => `${n} ${n === 1 ? UM[k] : NOMES[k]}`;

function ImportInner() {
  const router = useRouter();
  const { has } = useModules();
  const { can } = usePermissions();
  const [volta] = useQueryParam("volta");
  const [tipoParam] = useQueryParam("tipo");
  const podeProdutos = has("products") && can("edit_products");
  const podeClientes = has("customers");
  const [kind, setKind] = useState<ImportKind>(tipoParam === "clientes" || !podeProdutos ? "customers" : "products");
  const [arquivo, setArquivo] = useState<string | null>(null);
  const [plano, setPlano] = useState<Plano | null>(null);
  const [lendo, setLendo] = useState(false);
  const [resultado, setResultado] = useState<{ r: ImportResult; enviadas: number[] } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const importar = useImportRows();

  if (!podeProdutos && !podeClientes)
    return <EmptyState illustration="box" title="Importação indisponível" description="Ligue Produtos ou Clientes, ou peça ao dono a permissão de cadastrar produtos." />;

  const trocar = (k: ImportKind) => {
    setKind(k);
    setPlano(null);
    setArquivo(null);
    setResultado(null);
  };

  const escolher = async (file: File | undefined) => {
    if (!file) return;
    setLendo(true);
    setResultado(null);
    try {
      const matriz = await lerPlanilha(file);
      setArquivo(file.name);
      setPlano(kind === "products" ? planImport("products", matriz) : planImport("customers", matriz));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não deu para ler o arquivo.");
    } finally {
      setLendo(false);
      if (input.current) input.current.value = "";
    }
  };

  const boas = plano?.rows.filter((r) => r.ok) ?? [];
  const ruins = plano?.rows.filter((r) => !r.ok) ?? [];

  const enviar = async () => {
    if (!plano || !boas.length) return;
    try {
      const linhas = boas.map((r) => r.row!);
      const r = kind === "products" ? await importar.mutateAsync({ kind, rows: linhas as ProductImportRow[] }) : await importar.mutateAsync({ kind, rows: linhas as CustomerImportRow[] });
      setResultado({ r, enviadas: boas.map((b) => b.line) });
      toast.success(`${qtd(r.inserted, kind)} ${r.inserted === 1 ? "importado" : "importados"}`);
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  const linhaDe = (i: number) => resultado?.enviadas[i] ?? i + 2;

  return (
    <div className="space-y-5">
      <PageHeader tag={<SectionTag>Importar</SectionTag>} first="Importar planilha." second="Traga seus produtos e clientes de uma vez." />

      {podeProdutos && podeClientes && (
        <Tabs
          id="importar-tipo"
          value={kind}
          onChange={trocar}
          items={[
            { value: "products", label: "Produtos" },
            { value: "customers", label: "Clientes" },
          ]}
        />
      )}

      <Card className="p-5 sm:p-6">
        <CardHeader
          icon={<FileSpreadsheet className="h-[18px] w-[18px]" strokeWidth={1.75} />}
          title={`1. Prepare a planilha de ${NOMES[kind]}`}
          subtitle="CSV ou Excel (.xlsx). A primeira linha tem os nomes das colunas; a ordem não importa."
        />
        <div className="mt-4 flex flex-wrap gap-2">
          {IMPORT_COLUMNS[kind].map((c) => (
            <Badge key={c.key} tone={c.required ? "indigo" : "neutral"}>
              {c.label}
              {c.required ? " *" : ""}
            </Badge>
          ))}
        </div>
        <p className="t-caption mt-3 text-ink-soft">
          {kind === "products"
            ? "Tipo: produto, insumo ou serviço (vazio = produto). Preço e custo em reais (59,90). Estoque é o saldo de hoje. Nome repetido é pulado."
            : "Só o nome é obrigatório. Telefone com DDD. Aniversário em dia/mês/ano. Cliente com telefone ou CPF/CNPJ já cadastrado é pulado."}
        </p>
        <Button variant="secondary" className="mt-4" icon={<Download className="h-4 w-4" strokeWidth={1.75} />} onClick={() => baixarCsv(`modelo-${NOMES[kind]}.csv`, toCsv(importTemplate(kind)))}>
          Baixar modelo
        </Button>
      </Card>

      <Card className="p-5 sm:p-6">
        <CardHeader icon={<Upload className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="2. Escolha o arquivo" subtitle={arquivo ? `Arquivo: ${arquivo}` : `Até ${MAX_IMPORT_ROWS.toLocaleString("pt-BR")} linhas por vez.`} />
        <input ref={input} type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" id="arquivo-planilha" onChange={(e) => void escolher(e.target.files?.[0])} />
        <Button variant="primary" className="mt-4" loading={lendo} icon={<Upload className="h-4 w-4" strokeWidth={1.75} />} onClick={() => input.current?.click()}>
          {arquivo ? "Escolher outro arquivo" : "Escolher arquivo"}
        </Button>
      </Card>

      {plano && (
        <Card className="overflow-hidden">
          <div className="p-5 sm:p-6">
            <CardHeader title="3. Confira e importe" subtitle={plano.missing.length ? undefined : `${plural(boas.length, "pronta", "prontas")} · ${ruins.length} com problema`} />
            {plano.missing.length > 0 ? (
              <Callout tone="erro" className="mt-4">
                Falta a coluna {plano.missing.join(", ")}. Use o modelo ou renomeie a coluna no seu arquivo.
              </Callout>
            ) : plano.tooMany ? (
              <Callout tone="erro" className="mt-4">
                São {plano.rows.length} linhas. Divida em arquivos de até {MAX_IMPORT_ROWS.toLocaleString("pt-BR")}.
              </Callout>
            ) : (
              <>
                {plano.ignored.length > 0 && <p className="t-caption mt-3 text-ink-soft">Colunas ignoradas: {plano.ignored.join(", ")}.</p>}
                {resultado ? (
                  <div className="mt-4 space-y-2">
                    <Callout tone="sucesso">
                      {qtd(resultado.r.inserted, kind)} {resultado.r.inserted === 1 ? "importado" : "importados"}.
                      {resultado.r.skipped.length ? ` ${resultado.r.skipped.length} já existiam e foram pulados.` : ""}
                      {resultado.r.errors.length ? ` ${resultado.r.errors.length} não entraram.` : ""}
                    </Callout>
                    {[...resultado.r.skipped.map((s) => ({ row: s.row, msg: s.reason })), ...resultado.r.errors.map((e) => ({ row: e.row, msg: e.message }))].map((x) => (
                      <p key={`${x.row}-${x.msg}`} className="t-caption text-ink-soft">
                        Linha {linhaDe(x.row)}: {x.msg}
                      </p>
                    ))}
                    <div className="flex flex-wrap gap-2 pt-2">
                      <Button variant="primary" onClick={() => router.push(volta === "comecar" ? "/comecar?passo=3" : kind === "products" ? "/produtos" : "/clientes")}>
                        {volta === "comecar" ? "Voltar ao início guiado" : `Ver ${NOMES[kind]}`}
                      </Button>
                      <Button variant="secondary" onClick={() => (setPlano(null), setArquivo(null), setResultado(null))}>
                        Importar outro arquivo
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <Button variant="primary" loading={importar.isPending} disabled={!boas.length} onClick={() => void enviar()}>
                      Importar {qtd(boas.length, kind)}
                    </Button>
                    {ruins.length > 0 && <span className="t-caption text-ink-soft">As linhas com problema ficam de fora. Corrija no arquivo e importe de novo.</span>}
                  </div>
                )}
              </>
            )}
          </div>
          {!plano.missing.length && plano.rows.length > 0 && (
            <TableShell minWidth={560}>
              <thead>
                <tr>
                  <Th className="pl-5">Linha</Th>
                  <Th>{kind === "products" ? "Produto" : "Cliente"}</Th>
                  <Th className="pr-5">Situação</Th>
                </tr>
              </thead>
              <tbody>
                {[...ruins, ...boas].slice(0, 300).map((r) => (
                  <tr key={r.line} className={trClass}>
                    <td className={cn(tdClass, "t-data pl-5 text-[13px] text-ink-soft")}>{r.line}</td>
                    <td className={cn(tdClass, "text-ink")}>{r.preview}</td>
                    <td className={cn(tdClass, "pr-5")}>
                      {r.ok ? (
                        <span className="inline-flex items-center gap-1.5 text-[13px] text-sucesso-ink">
                          <CheckCircle2 className="h-4 w-4" aria-hidden /> Pronta
                        </span>
                      ) : (
                        <span className="inline-flex items-start gap-1.5 text-[13px] text-erro-ink">
                          <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {r.errors.join(" · ")}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
          )}
        </Card>
      )}
    </div>
  );
}

export default function ImportPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ImportInner />
    </Suspense>
  );
}
