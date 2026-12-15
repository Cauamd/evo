"use client";

import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Check, FileUp, Link2, Plus, Undo2 } from "lucide-react";
import {
  CANDIDATE_KIND_LABEL, EXPENSE_CATEGORIES, STATEMENT_STATUS_LABEL, confidenceLabel, formatDate, guessMapping, isoDay, mapCSV, monthBounds, parseCSV, parseOFX,
  statementKind, suggestFor, type CSVMapping, type CSVTable, type StatementLine, type StatementStatus,
} from "@evo/core";
import {
  useCreateEntryFromLine, useFeature, useImportStatement, useMatchLine, usePermissions, useReconcileCandidates, useSetLineStatus, useStatementLines,
  type BankLine,
} from "@evo/data";
import { brl, cn } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Field, Input, Select } from "@/components/ui/Field";
import { Badge, Callout, Card, CardHeader, EmptyState, PageHeader, PageSkeleton, SectionTag, Tabs } from "@/components/ui/primitives";
import { TableShell, Th, tdClass, trClass } from "@/components/ui/Table";
import { LoadError, errorText } from "@/components/ui/LoadError";

type Filtro = StatementStatus | "all";
const TOM: Record<StatementStatus, "neutral" | "sucesso" | "erro" | "info"> = { pending: "info", matched: "sucesso", divergent: "erro", ignored: "neutral" };

/** Lê o arquivo no navegador; só as linhas vão para o banco. */
function Importar() {
  const importar = useImportStatement();
  const input = useRef<HTMLInputElement>(null);
  const [arquivo, setArquivo] = useState<{ nome: string; fonte: "ofx" | "csv"; linhas?: StatementLine[]; tabela?: CSVTable } | null>(null);
  const [mapa, setMapa] = useState<Partial<CSVMapping>>({});
  const [err, setErr] = useState<string | null>(null);

  const ler = async (f: File) => {
    setErr(null);
    if (f.size > 5_000_000) return setErr("O arquivo passa de 5 MB. Exporte um período menor.");
    const texto = await f.text();
    try {
      if (statementKind(f.name, texto) === "ofx") {
        setArquivo({ nome: f.name, fonte: "ofx", linhas: parseOFX(texto) });
      } else {
        const tabela = parseCSV(texto);
        setMapa(guessMapping(tabela.header));
        setArquivo({ nome: f.name, fonte: "csv", tabela });
      }
    } catch (e) {
      setArquivo(null);
      setErr(e instanceof Error ? e.message : "Não deu para ler o arquivo.");
    }
  };

  let linhas: StatementLine[] = arquivo?.linhas ?? [];
  let erroMapa: string | null = null;
  if (arquivo?.tabela) {
    if (mapa.date === undefined || mapa.description === undefined || mapa.amount === undefined) erroMapa = "Escolha as três colunas.";
    else {
      try {
        linhas = mapCSV(arquivo.tabela, mapa as CSVMapping);
      } catch (e) {
        erroMapa = e instanceof Error ? e.message : "Confira as colunas.";
        linhas = [];
      }
    }
  }

  const enviar = async () => {
    if (!arquivo || !linhas.length) return;
    try {
      const r = await importar.mutateAsync({ fileName: arquivo.nome, source: arquivo.fonte, lines: linhas });
      toast.success(`${r.novas} ${r.novas === 1 ? "linha nova" : "linhas novas"}${r.repetidas ? ` · ${r.repetidas} já estavam aqui` : ""}`);
      setArquivo(null);
      if (input.current) input.current.value = "";
    } catch (e) {
      setErr(errorText(e));
    }
  };

  const colunas = arquivo?.tabela?.header ?? [];
  const sel = (k: keyof CSVMapping, rotulo: string) => (
    <Field label={rotulo} htmlFor={`cc-${k}`}>
      <Select id={`cc-${k}`} value={mapa[k] ?? ""} onChange={(e) => setMapa({ ...mapa, [k]: e.target.value === "" ? undefined : Number(e.target.value) })}>
        <option value="">Escolha a coluna</option>
        {colunas.map((c, i) => <option key={`${c}-${i}`} value={i}>{c || `Coluna ${i + 1}`}</option>)}
      </Select>
    </Field>
  );

  return (
    <Card className="p-5 sm:p-6">
      <CardHeader icon={<FileUp className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Importar extrato" subtitle="Baixe no app do banco o extrato em OFX (melhor) ou CSV. O arquivo é lido aqui no navegador." />
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <input ref={input} type="file" accept=".ofx,.csv,.txt" aria-label="Arquivo do extrato" className="text-[14px]" onChange={(e) => e.target.files?.[0] && void ler(e.target.files[0])} />
        <span className="t-caption text-ink-soft">
          Exemplos: <a className="underline" href="/exemplos/extrato.ofx" download>extrato.ofx</a> · <a className="underline" href="/exemplos/extrato.csv" download>extrato.csv</a>
        </span>
      </div>
      {arquivo?.tabela && (
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {sel("date", "Coluna da data")}
          {sel("description", "Coluna da descrição")}
          {sel("amount", "Coluna do valor")}
        </div>
      )}
      {arquivo && (
        <div className="mt-4 space-y-3">
          {erroMapa ? (
            <p role="alert" className="text-[14px] text-erro-ink">{erroMapa}</p>
          ) : (
            <>
              <p className="text-[14px] text-ink-soft">
                {linhas.length} {linhas.length === 1 ? "lançamento" : "lançamentos"} de {formatDate(linhas.reduce((a, l) => (l.date < a ? l.date : a), linhas[0]!.date))} a{" "}
                {formatDate(linhas.reduce((a, l) => (l.date > a ? l.date : a), linhas[0]!.date))}. Primeiros:
              </p>
              <ul className="space-y-1 text-[14px]">
                {linhas.slice(0, 3).map((l, i) => (
                  <li key={i} className="flex justify-between gap-3">
                    <span className="truncate">{formatDate(l.date)} · {l.description}</span>
                    <span className={cn("t-data", l.amountCents < 0 ? "text-erro-ink" : "text-sucesso-ink")}>{brl(l.amountCents)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="flex gap-2">
            <Button variant="primary" disabled={!linhas.length} loading={importar.isPending} onClick={() => void enviar()}>Importar</Button>
            <Button variant="secondary" onClick={() => { setArquivo(null); if (input.current) input.current.value = ""; }}>Cancelar</Button>
          </div>
        </div>
      )}
      {err && <p role="alert" className="mt-3 text-[14px] text-erro-ink">{err}</p>}
    </Card>
  );
}

function CriarLancamento({ linha, onClose }: { linha: BankLine; onClose: () => void }) {
  const criar = useCreateEntryFromLine();
  const saida = linha.amountCents < 0;
  const [cat, setCat] = useState<string>(saida ? "Outros" : "Receita avulsa");
  return (
    <Modal
      open
      onClose={onClose}
      title="Criar lançamento"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" loading={criar.isPending} onClick={() => criar.mutate({ lineId: linha.id, category: cat }, { onSuccess: () => { toast.success("Lançamento criado e conciliado"); onClose(); }, onError: (e) => toast.error(e.message) })}>
            Criar e conciliar
          </Button>
        </>
      }
    >
      <p className="text-[15px] text-ink">
        {formatDate(linha.date)} · {linha.description} · <b>{brl(linha.amountCents)}</b>
      </p>
      <p className="mt-2 text-[14px] text-ink-soft">
        {saida ? "Vira uma despesa avulsa já paga, que entra no DRE e no fluxo de caixa." : "Vira uma receita avulsa, que entra no fluxo de caixa."}
      </p>
      <div className="mt-4">
        {saida ? (
          <Field label="Categoria" htmlFor="cl-cat">
            <Select id="cl-cat" value={cat} onChange={(e) => setCat(e.target.value)}>
              {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </Field>
        ) : (
          <Field label="Descrição" htmlFor="cl-desc"><Input id="cl-desc" maxLength={120} value={cat} onChange={(e) => setCat(e.target.value)} /></Field>
        )}
      </div>
    </Modal>
  );
}

export default function ReconciliationPage() {
  const allowed = useFeature("conciliacao");
  const { isOwner } = usePermissions();
  const [mes, setMes] = useState(isoDay().slice(0, 7));
  const [filtro, setFiltro] = useState<Filtro>("pending");
  const [criando, setCriando] = useState<BankLine | null>(null);
  const { from, to } = monthBounds(mes);
  const liberado = isOwner && allowed;
  const linhas = useStatementLines(from, to, liberado);
  const candidatos = useReconcileCandidates(from, to, liberado);
  const conciliar = useMatchLine();
  const situacao = useSetLineStatus();

  const usados = useMemo(() => new Set((linhas.data ?? []).filter((l) => l.matchKind && l.matchId).map((l) => `${l.matchKind}:${l.matchId}`)), [linhas.data]);

  if (!isOwner) return <EmptyState title="Só o dono concilia o extrato" description="A conciliação mostra a conta bancária da empresa." />;
  if (!allowed)
    return (
      <div className="space-y-5">
        <PageHeader tag={<SectionTag>Financeiro</SectionTag>} first="Conciliação." second="Bata o extrato do banco com as vendas." />
        <Callout tone="info" title="Faz parte do plano Deluxe" action={<Button size="sm" variant="primary" href="/planos">Ver planos</Button>}>
          Importe o extrato em OFX ou CSV e o Evo sugere com o que cada lançamento bate.
        </Callout>
      </div>
    );
  if (linhas.isLoading) return <PageSkeleton />;
  if (linhas.isError) return <LoadError message={errorText(linhas.error)} onRetry={() => void linhas.refetch()} />;

  const todas = linhas.data ?? [];
  const contagem = (s: StatementStatus) => todas.filter((l) => l.status === s).length;
  const visiveis = filtro === "all" ? todas : todas.filter((l) => l.status === filtro);
  const cands = candidatos.data ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        tag={<SectionTag>Financeiro</SectionTag>}
        first="Conciliação."
        second="Bata o extrato do banco com as vendas."
        actions={<Input aria-label="Mês" type="month" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} className="w-auto" />}
      />
      <Importar />
      <Tabs
        id="conc-filtro"
        value={filtro}
        onChange={setFiltro}
        items={[
          { value: "pending", label: `Pendentes (${contagem("pending")})` },
          { value: "matched", label: `Conciliadas (${contagem("matched")})` },
          { value: "divergent", label: `Divergentes (${contagem("divergent")})` },
          { value: "ignored", label: `Ignoradas (${contagem("ignored")})` },
          { value: "all", label: "Todas" },
        ]}
      />
      {visiveis.length === 0 ? (
        <EmptyState title={todas.length ? "Nada nesta lista" : "Nenhum extrato neste mês"} description={todas.length ? "Troque o filtro acima." : "Importe o extrato do banco para começar."} />
      ) : (
        <Card className="overflow-hidden">
          <TableShell minWidth={860}>
            <thead><tr><Th className="pl-5">Dia</Th><Th>No extrato</Th><Th align="right">Valor</Th><Th>Com o quê</Th><Th className="pr-5">{""}</Th></tr></thead>
            <tbody>
              {visiveis.map((l) => {
                const sugestoes = l.status === "pending" ? suggestFor({ date: l.date, description: l.description, amountCents: l.amountCents }, cands, usados) : [];
                return (
                  <tr key={l.id} className={trClass}>
                    <td className={cn(tdClass, "pl-5 whitespace-nowrap")}>{formatDate(l.date)}</td>
                    <td className={tdClass}>
                      <span className="block text-ink">{l.description}</span>
                      <Badge tone={TOM[l.status]}>{STATEMENT_STATUS_LABEL[l.status]}</Badge>
                    </td>
                    <td className={cn(tdClass, "t-data text-right whitespace-nowrap", l.amountCents < 0 ? "text-erro-ink" : "text-sucesso-ink")}>{brl(l.amountCents)}</td>
                    <td className={tdClass}>
                      {l.status === "matched" ? (
                        <span className="text-[14px] text-ink">
                          {l.matchKind === "income" ? "Receita avulsa" : l.matchKind ? CANDIDATE_KIND_LABEL[l.matchKind] : ""}
                          {l.note ? <span className="t-caption block text-ink-soft">{l.note}</span> : null}
                        </span>
                      ) : sugestoes.length ? (
                        <div className="flex flex-col gap-1.5">
                          {sugestoes.map((s) => (
                            <Button
                              key={`${s.candidate.kind}:${s.candidate.id}`}
                              size="sm"
                              variant={s === sugestoes[0] ? "primary" : "secondary"}
                              icon={<Link2 className="h-4 w-4" strokeWidth={1.75} />}
                              loading={conciliar.isPending}
                              title={s.reasons.join(" · ")}
                              onClick={() => conciliar.mutate({ lineId: l.id, kind: s.candidate.kind, matchId: s.candidate.id }, { onSuccess: () => toast.success("Conciliado"), onError: (e) => toast.error(e.message) })}
                            >
                              {s.candidate.label} · {formatDate(s.candidate.date)} · {confidenceLabel(s.confidence)}
                            </Button>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[14px] text-ink-soft">{l.status === "pending" ? "Sem sugestão com o mesmo valor" : (l.note ?? "—")}</span>
                      )}
                    </td>
                    <td className={cn(tdClass, "pr-5")}>
                      <div className="flex flex-wrap justify-end gap-1">
                        {l.status === "pending" ? (
                          <>
                            <Button size="sm" variant="secondary" icon={<Plus className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setCriando(l)}>Criar lançamento</Button>
                            <Button size="sm" variant="ghost" onClick={() => situacao.mutate({ lineId: l.id, status: "divergent" }, { onError: (e) => toast.error(e.message) })}>Divergente</Button>
                            <Button size="sm" variant="ghost" onClick={() => situacao.mutate({ lineId: l.id, status: "ignored" }, { onError: (e) => toast.error(e.message) })}>Ignorar</Button>
                          </>
                        ) : (
                          <Button size="sm" variant="ghost" icon={l.status === "matched" ? <Undo2 className="h-4 w-4" strokeWidth={1.75} /> : <Check className="h-4 w-4" strokeWidth={1.75} />}
                            onClick={() => situacao.mutate({ lineId: l.id, status: "pending" }, { onError: (e) => toast.error(e.message) })}>
                            {l.status === "matched" ? "Desfazer" : "Voltar para pendente"}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableShell>
        </Card>
      )}
      {criando && <CriarLancamento linha={criando} onClose={() => setCriando(null)} />}
    </div>
  );
}
