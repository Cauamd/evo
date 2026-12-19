"use client";

import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Check, Download, FileUp, Plus, Undo2, X } from "lucide-react";
import {
  CANDIDATE_KIND_LABEL, EXPENSE_CATEGORIES, confidenceLabel, formatDate, guessMapping, isoDay, mapCSV, monthBounds, parseCSV, parseOFX, statementKind, suggestFor,
  type CSVMapping, type CSVTable, type Candidate, type StatementLine, type StatementStatus,
} from "@evo/core";
import {
  useCreateEntryFromLine, useFeature, useImportStatement, useMatchLine, usePermissions, useReconcileCandidates, useSetLineStatus, useStatementImports, useStatementLines, type BankLine,
} from "@evo/data";
import { brl, cn, dateTimeBR, downloadCSV } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Field, Input, Select } from "@/components/ui/Field";
import { Badge, Callout, Card, CardHeader, EmptyState, PageHeader, PageSkeleton, SectionTag } from "@/components/ui/primitives";
import { FilterChips } from "@/components/ui/Table";
import { LoadError, errorText } from "@/components/ui/LoadError";
import { FeaturePreview } from "@/components/layout/LockedModuleModal";

const STATUS: Record<StatementStatus, { label: string; tone: "aviso" | "sucesso" | "erro" | "neutral" }> = {
  pending: { label: "Pendente", tone: "aviso" },
  matched: { label: "Conciliado", tone: "sucesso" },
  divergent: { label: "Divergente", tone: "erro" },
  ignored: { label: "Ignorado", tone: "neutral" },
};
const keyOf = (c: Pick<Candidate, "kind" | "id">) => `${c.kind}:${c.id}`;
const matchLabel = (l: BankLine) => (l.matchKind === "income" ? "Receita avulsa" : l.matchKind ? CANDIDATE_KIND_LABEL[l.matchKind] : "");

/** Depois de importar, a tela pula para o mês do lançamento mais novo do arquivo. */
type Import = (fileName: string, source: "ofx" | "csv", lines: StatementLine[]) => Promise<void>;

function MappingModal({ table, fileName, onImport, onClose }: { table: CSVTable; fileName: string; onImport: Import; onClose: () => void }) {
  const [m, setM] = useState<Partial<CSVMapping>>(() => guessMapping(table.header));
  const [busy, setBusy] = useState(false);
  const ready = m.date !== undefined && m.description !== undefined && m.amount !== undefined;
  const cols: [keyof CSVMapping, string][] = [
    ["date", "Data"],
    ["description", "Descrição"],
    ["amount", "Valor"],
  ];
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Quais colunas são o quê?"
      description={`${fileName} · ${table.rows.length} linhas. Já tentei adivinhar; confira.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            disabled={!ready}
            loading={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onImport(fileName, "csv", mapCSV(table, m as CSVMapping));
                onClose();
              } catch (e) {
                toast.error(errorText(e));
                setBusy(false);
              }
            }}
          >
            Importar
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-3">
        {cols.map(([k, label]) => (
          <Field key={k} label={label} htmlFor={`map-${k}`}>
            <Select id={`map-${k}`} value={m[k] ?? ""} onChange={(e) => setM({ ...m, [k]: e.target.value === "" ? undefined : Number(e.target.value) })}>
              <option value="">Escolha a coluna…</option>
              {table.header.map((h, i) => (
                <option key={i} value={i}>
                  {h || `Coluna ${i + 1}`}
                </option>
              ))}
            </Select>
          </Field>
        ))}
      </div>
      <div className="mt-4 overflow-x-auto rounded-ctl border border-[var(--line-light)]">
        <table className="w-full text-[13px]">
          <caption className="sr-only">Primeiras linhas do arquivo</caption>
          <thead className="bg-lav-clara">
            <tr>
              {table.header.map((h, i) => (
                <th key={i} scope="col" className="px-3 py-2 text-left font-medium text-ink">
                  {h}
                  {cols.filter(([k]) => m[k] === i).map(([, l]) => (
                    <Badge key={l} tone="indigo" className="ml-1">
                      {l}
                    </Badge>
                  ))}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.slice(0, 5).map((r, i) => (
              <tr key={i} className="border-t border-[var(--line-light)]">
                {r.map((c, j) => (
                  <td key={j} className="t-data px-3 py-1.5 text-ink-soft">
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Modal>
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

function MatchPanel({ entry, candidates, used, rejected, onReject, onCreate }: { entry: BankLine; candidates: Candidate[]; used: Set<string>; rejected: Set<string>; onReject: (key: string) => void; onCreate: () => void }) {
  const match = useMatchLine();
  const setStatus = useSetLineStatus();
  const change = (status: "pending" | "divergent" | "ignored", note?: string) => setStatus.mutate({ lineId: entry.id, status, note }, { onError: (e) => toast.error(errorText(e)) });
  const sugg = suggestFor(entry, candidates.filter((c) => !rejected.has(keyOf(c))), used);
  return (
    <Card className="p-5">
      <p className="t-caption text-ink-soft">{formatDate(entry.date)}</p>
      <p className="text-[15px] font-medium text-ink">{entry.description}</p>
      <p className={cn("t-kpi mt-1", entry.amountCents < 0 ? "text-erro-ink" : "text-sucesso-ink")}>{brl(entry.amountCents)}</p>
      <Badge tone={STATUS[entry.status].tone} className="mt-2">
        {STATUS[entry.status].label}
      </Badge>

      {entry.status === "matched" ? (
        <div className="mt-4 rounded-ctl bg-lav-clara p-3 text-[14px]">
          <p className="text-ink">
            Ligado a <strong>{candidates.find((c) => c.kind === entry.matchKind && c.id === entry.matchId)?.label ?? matchLabel(entry)}</strong> ({matchLabel(entry)})
          </p>
          {entry.note && <p className="mt-1 text-ink-soft">{entry.note}</p>}
          <Button size="sm" variant="ghost" className="mt-2" loading={setStatus.isPending} icon={<Undo2 className="h-4 w-4" strokeWidth={1.75} />} onClick={() => change("pending")}>
            Desfazer
          </Button>
        </div>
      ) : entry.status === "ignored" ? (
        <Button size="sm" variant="ghost" className="mt-4" icon={<Undo2 className="h-4 w-4" strokeWidth={1.75} />} onClick={() => change("pending")}>
          Voltar para pendente
        </Button>
      ) : (
        <>
          <p className="mt-5 text-[14px] font-medium text-ink">{sugg.length ? "Sugestões" : "Nenhum par encontrado"}</p>
          {sugg.length === 0 && <p className="text-[14px] text-ink-soft">Nada no sistema com esse valor. Se for um gasto que não estava cadastrado, crie o lançamento.</p>}
          <ul className="mt-2 space-y-2">
            {sugg.map((s) => (
              <li key={keyOf(s.candidate)} className="rounded-ctl border border-[var(--line-light)] bg-white p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="lavanda">{CANDIDATE_KIND_LABEL[s.candidate.kind]}</Badge>
                  <span className="min-w-0 flex-1 truncate text-[14px] text-ink">{s.candidate.label}</span>
                  <Badge tone={s.confidence >= 0.85 ? "sucesso" : s.confidence >= 0.7 ? "info" : "aviso"}>
                    {confidenceLabel(s.confidence)} · {Math.round(s.confidence * 100)}%
                  </Badge>
                </div>
                <p className="t-caption mt-1 text-ink-soft">
                  {formatDate(s.candidate.date)} · {s.reasons.join(" · ")}
                </p>
                <div className="mt-2 flex gap-2">
                  <Button size="sm" variant="primary" icon={<Check className="h-4 w-4" strokeWidth={2} />} loading={match.isPending && match.variables?.matchId === s.candidate.id} onClick={() => match.mutate({ lineId: entry.id, kind: s.candidate.kind, matchId: s.candidate.id }, { onSuccess: () => toast.success("Conciliado"), onError: (e) => toast.error(errorText(e)) })}>
                    Aceitar
                  </Button>
                  <Button size="sm" variant="ghost" icon={<X className="h-4 w-4" strokeWidth={1.75} />} onClick={() => onReject(keyOf(s.candidate))}>
                    Não é este
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--line-light)] pt-4">
            <Button size="sm" variant="secondary" icon={<Plus className="h-4 w-4" strokeWidth={1.75} />} onClick={onCreate}>
              Criar lançamento
            </Button>
            {entry.status === "divergent" ? (
              <Button size="sm" variant="ghost" onClick={() => change("pending")}>
                Voltar para pendente
              </Button>
            ) : (
              <Button size="sm" variant="ghost" onClick={() => change("divergent", "Marcado pela pessoa")}>
                Marcar divergente
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => change("ignored")}>
              Ignorar
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}

function ReconcileInner() {
  const [month, setMonth] = useState(isoDay().slice(0, 7));
  const { from, to } = monthBounds(month);
  const lines = useStatementLines(from, to);
  const { data: candidates = [] } = useReconcileCandidates(from, to);
  const { data: imports = [] } = useStatementImports();
  const send = useImportStatement();
  const [f, setF] = useState<StatementStatus | "todos">("pending");
  const [sel, setSel] = useState<string | null>(null);
  const [csv, setCsv] = useState<{ table: CSVTable; name: string } | null>(null);
  const [creating, setCreating] = useState<BankLine | null>(null);
  // "Não é este" vale só enquanto a tela está aberta
  const [rejected, setRejected] = useState<Record<string, string[]>>({});
  const input = useRef<HTMLInputElement>(null);
  const entries = useMemo(() => lines.data ?? [], [lines.data]);
  const used = useMemo(() => new Set(entries.filter((e) => e.matchKind && e.matchId).map((e) => `${e.matchKind}:${e.matchId}`)), [entries]);
  const count = (s: StatementStatus) => entries.filter((e) => e.status === s).length;
  const sum = (s: StatementStatus) => entries.filter((e) => e.status === s).reduce((a, e) => a + e.amountCents, 0);
  const shown = entries.filter((e) => f === "todos" || e.status === f);
  const selected = shown.find((e) => e.id === sel) ?? shown[0];
  const rejectedOf = (id: string) => new Set(rejected[id] ?? []);

  const importLines: Import = async (fileName, source, rows) => {
    if (!rows.length) throw new Error("Não achei lançamentos nesse arquivo.");
    const r = await send.mutateAsync({ fileName, source, lines: rows });
    toast.success(`${r.novas} ${r.novas === 1 ? "lançamento importado" : "lançamentos importados"}`, { description: r.repetidas ? `${r.repetidas} já estavam aqui e foram ignorados.` : undefined });
    setMonth(rows.reduce((a, l) => (l.date > a ? l.date : a), rows[0].date).slice(0, 7));
    setF("pending");
  };
  const readFile = async (file: File) => {
    if (file.size > 5_000_000) return void toast.error("O arquivo passa de 5 MB. Exporte um período menor.");
    try {
      const text = await file.text();
      if (statementKind(file.name, text) === "ofx") return await importLines(file.name, "ofx", parseOFX(text));
      const table = parseCSV(text);
      if (!table.rows.length) throw new Error("O CSV está vazio.");
      setCsv({ table, name: file.name });
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  const exportPending = () => {
    const rows = entries.filter((e) => e.status === "pending" || e.status === "divergent");
    downloadCSV("pendencias-conciliacao.csv", ["Data", "Descrição", "Valor", "Situação", "Observação"], rows.map((e) => [formatDate(e.date), e.description, (e.amountCents / 100).toFixed(2).replace(".", ","), STATUS[e.status].label, e.note ?? ""]));
    toast.success("Relatório de pendências exportado");
  };

  if (lines.isLoading) return <PageSkeleton />;
  if (lines.isError) return <LoadError message={errorText(lines.error)} onRetry={() => void lines.refetch()} />;

  return (
    <div className="space-y-5">
      <PageHeader
        tag={<SectionTag>Financeiro</SectionTag>}
        first="Conciliação de extrato."
        second="O que caiu no banco bate com o sistema?"
        actions={
          <div className="flex flex-wrap gap-2">
            <Input aria-label="Mês do extrato" type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="w-auto" />
            <Button variant="secondary" icon={<Download className="h-4 w-4" strokeWidth={1.75} />} onClick={exportPending} disabled={!entries.length}>
              Exportar pendências
            </Button>
            <Button variant="primary" loading={send.isPending} icon={<FileUp className="h-4 w-4" strokeWidth={1.75} />} onClick={() => input.current?.click()}>
              Importar OFX ou CSV
            </Button>
          </div>
        }
      />
      <input
        ref={input}
        type="file"
        accept=".ofx,.csv,.txt,text/csv"
        className="sr-only"
        aria-label="Arquivo do extrato"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) await readFile(file);
        }}
      />

      {entries.length === 0 ? (
        <Card>
          <EmptyState
            illustration="receipt"
            title={imports.length ? "Nenhum lançamento neste mês" : "Nenhum extrato importado"}
            description="Baixe o extrato no app do banco (OFX é o melhor; CSV também serve) e importe aqui. A Evo procura o par de cada lançamento."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="primary" onClick={() => input.current?.click()}>
                  Importar OFX ou CSV
                </Button>
                <Button variant="secondary" href="/exemplos/extrato.ofx" external>
                  Baixar OFX de exemplo
                </Button>
                <Button variant="secondary" href="/exemplos/extrato.csv" external>
                  Baixar CSV de exemplo
                </Button>
              </div>
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {(["matched", "pending", "divergent"] as const).map((s) => (
              <Card key={s} className="p-5">
                <p className="text-[14px] text-ink-soft">{STATUS[s].label}</p>
                <p className="t-kpi mt-1">{count(s)}</p>
                <p className="t-data text-[13px] text-ink-soft">{brl(sum(s))}</p>
              </Card>
            ))}
          </div>
          {count("pending") === 0 && count("divergent") === 0 && <Callout tone="sucesso" title="Tudo conciliado.">O extrato bate com o sistema. Bom trabalho!</Callout>}
          <FilterChips
            label="Filtrar lançamentos"
            value={f}
            onChange={setF}
            items={[
              { value: "pending" as const, label: "Pendentes", count: count("pending") },
              { value: "divergent" as const, label: "Divergentes", count: count("divergent") },
              { value: "matched" as const, label: "Conciliados", count: count("matched") },
              { value: "ignored" as const, label: "Ignorados", count: count("ignored") },
              { value: "todos" as const, label: "Todos", count: entries.length },
            ]}
          />
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <Card className="overflow-hidden">
              <CardHeader title="Extrato do banco" className="p-5 pb-2" />
              {shown.length === 0 ? (
                <p className="px-5 pb-5 text-[14px] text-ink-soft">Nada neste filtro.</p>
              ) : (
                <ul className="max-h-[560px] divide-y divide-[var(--line-light)] overflow-y-auto" role="listbox" aria-label="Lançamentos do extrato">
                  {shown.map((e) => {
                    const top = e.status === "pending" ? suggestFor(e, candidates.filter((c) => !rejectedOf(e.id).has(keyOf(c))), used, 1)[0] : undefined;
                    return (
                      <li key={e.id}>
                        <button role="option" aria-selected={selected?.id === e.id} onClick={() => setSel(e.id)} className={cn("flex w-full items-center gap-3 px-5 py-3 text-left transition-colors", selected?.id === e.id ? "bg-lav-clara" : "hover:bg-lav-clara/50")}>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[14px] text-ink">{e.description}</span>
                            <span className="t-caption text-ink-soft">
                              {formatDate(e.date)}
                              {top && ` · sugestão ${confidenceLabel(top.confidence).toLowerCase()}`}
                            </span>
                          </span>
                          <span className={cn("t-data text-[14px]", e.amountCents < 0 ? "text-erro-ink" : "text-sucesso-ink")}>{brl(e.amountCents)}</span>
                          <Badge tone={STATUS[e.status].tone}>{STATUS[e.status].label}</Badge>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
            <div aria-live="polite">{selected ? <MatchPanel key={selected.id} entry={selected} candidates={candidates} used={used} rejected={rejectedOf(selected.id)} onReject={(k) => setRejected((all) => ({ ...all, [selected.id]: [...(all[selected.id] ?? []), k] }))} onCreate={() => setCreating(selected)} /> : <Card className="p-5 text-[14px] text-ink-soft">Escolha um lançamento.</Card>}</div>
          </div>
          <Card className="p-5">
            <CardHeader title="Arquivos importados" subtitle="Importou o mesmo arquivo de novo? As linhas repetidas são reconhecidas e ignoradas." />
            <ul className="mt-3 divide-y divide-[var(--line-light)] text-[14px]">
              {imports.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center gap-2 py-2">
                  <Badge tone="neutral">{i.source.toUpperCase()}</Badge>
                  <span className="text-ink">{i.fileName}</span>
                  <span className="text-ink-soft">
                    {i.added} novos{i.total > i.added ? ` · ${i.total - i.added} repetidos` : ""}
                  </span>
                  <span className="t-caption ml-auto text-ink-soft">{dateTimeBR(i.createdAt)}</span>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}
      {csv && <MappingModal table={csv.table} fileName={csv.name} onImport={importLines} onClose={() => setCsv(null)} />}
      {creating && <CriarLancamento linha={creating} onClose={() => setCreating(null)} />}
    </div>
  );
}

export default function ReconcilePage() {
  const allowed = useFeature("conciliacao");
  const { isOwner } = usePermissions();
  if (!isOwner) return <EmptyState title="Só o dono concilia o extrato" description="A conciliação mostra a conta bancária da empresa." />;
  if (!allowed) return <FeaturePreview feature="conciliacao" />;
  return <ReconcileInner />;
}
