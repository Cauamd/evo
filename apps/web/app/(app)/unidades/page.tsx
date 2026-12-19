"use client";

import { FeaturePreview } from "@/components/layout/LockedModuleModal";
import { useMemo, useState } from "react";
import { ArrowLeftRight, Building2, Crown, Pencil, Plus, Trophy } from "lucide-react";
import { toast } from "sonner";
import { checkLimit, formatQuantity, isoDay, periodLabel, quantityUnitError } from "@evo/core";
import {
  useFeature, usePermissions, usePlan, useProducts, useSaveUnit, useTransferStock, useUnitStock, useUnits, useUnitsDetail, useUnitsOverview, useUnitTransfers, useCompany, useTeam,
  type CompanyUnit, type Product,
} from "@evo/data";
import { brl, cn, dateTimeBR, int } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Field, Input, Select } from "@/components/ui/Field";
import { Badge, Card, CardHeader, EmptyState, PageHeader, PageSkeleton, SectionTag, Stagger, StaggerItem } from "@/components/ui/primitives";
import { SearchInput, TableShell, Th, matches, tdClass, trClass } from "@/components/ui/Table";
import { LoadError, errorText } from "@/components/ui/LoadError";

function UnitForm({ unit, onClose }: { unit: CompanyUnit | null; onClose: () => void }) {
  const save = useSaveUnit();
  const [v, setV] = useState({ name: unit?.name ?? "", address: unit?.address ?? "", managerName: unit?.managerName ?? "" });
  const [err, setErr] = useState<string | null>(null);
  const gravar = async () => {
    if (v.name.trim().length < 2) return setErr("Dê um nome para a unidade.");
    try {
      await save.mutateAsync({ id: unit?.id, values: v });
      toast.success(unit ? "Unidade salva" : "Unidade criada");
      onClose();
    } catch (e) {
      setErr(errorText(e));
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={unit ? "Editar unidade" : "Nova unidade"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" loading={save.isPending} onClick={() => void gravar()}>Salvar</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Nome" htmlFor="un-nome"><Input id="un-nome" maxLength={60} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} placeholder="Ex.: Loja do Centro" /></Field>
        <Field label="Endereço" htmlFor="un-end" optional><Input id="un-end" maxLength={200} value={v.address} onChange={(e) => setV({ ...v, address: e.target.value })} /></Field>
        <Field label="Responsável" htmlFor="un-resp" optional><Input id="un-resp" maxLength={80} value={v.managerName} onChange={(e) => setV({ ...v, managerName: e.target.value })} /></Field>
      </div>
      {err && <p role="alert" className="mt-3 text-[14px] text-erro-ink">{err}</p>}
    </Modal>
  );
}

function TransferModal({ productId, products, units, onClose }: { productId: string; products: Product[]; units: CompanyUnit[]; onClose: () => void }) {
  const transferir = useTransferStock();
  const [pid, setPid] = useState(productId);
  const product = products.find((p) => p.id === pid) ?? products[0]!;
  const saldo = useUnitStock(product.id);
  const [de, setDe] = useState(units[0]?.id ?? "");
  const [para, setPara] = useState(units[1]?.id ?? "");
  const [qtd, setQtd] = useState("1");
  const [nota, setNota] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const saldoEm = (unidade: string) => formatQuantity(saldo.data?.find((s) => s.unitId === unidade)?.quantity ?? 0, product.unit);
  const enviar = async () => {
    const n = Number(qtd.replace(",", "."));
    if (!(n > 0)) return setErr("Informe uma quantidade maior que zero.");
    const unidadeErro = quantityUnitError(n, product.unit);
    if (unidadeErro) return setErr(unidadeErro);
    if (de === para) return setErr("Escolha unidades diferentes.");
    try {
      await transferir.mutateAsync({ productId: product.id, fromUnit: de, toUnit: para, quantity: n, note: nota });
      toast.success(`${formatQuantity(n, product.unit)} transferidas`, { description: product.name });
      onClose();
    } catch (e) {
      setErr(errorText(e));
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title="Transferir estoque"
      description="Leva mercadoria de uma unidade para a outra. Fica registrado no histórico."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" loading={transferir.isPending} onClick={() => void enviar()}>Transferir</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Produto" htmlFor="tr-p" className="sm:col-span-2">
          <Select id="tr-p" value={product.id} onChange={(e) => setPid(e.target.value)}>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
        </Field>
        <Field label="Sai de" htmlFor="tr-de" hint={`Tem ${saldoEm(de)}`}>
          <Select id="tr-de" value={de} onChange={(e) => setDe(e.target.value)}>{units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select>
        </Field>
        <Field label="Vai para" htmlFor="tr-para" hint={`Tem ${saldoEm(para)}`}>
          <Select id="tr-para" value={para} onChange={(e) => setPara(e.target.value)}>{units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select>
        </Field>
        <Field label="Quantidade" htmlFor="tr-qtd"><Input id="tr-qtd" inputMode="decimal" value={qtd} onChange={(e) => setQtd(e.target.value)} /></Field>
        <Field label="Observação" htmlFor="tr-nota" optional><Input id="tr-nota" maxLength={200} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ex.: reposição da vitrine" /></Field>
      </div>
      {err && <p role="alert" className="mt-3 text-[14px] text-erro-ink">{err}</p>}
    </Modal>
  );
}

function Consolidated() {
  const [mes, setMes] = useState(isoDay().slice(0, 7));
  const visao = useUnitsOverview(mes);
  const detalhe = useUnitsDetail(mes);
  const rows = [...(visao.data ?? [])].sort((a, b) => b.totalCents - a.totalCents);
  const total = rows.reduce((a, r) => a + r.totalCents, 0);
  const lucro = rows.some((r) => r.profitCents !== null) ? rows.reduce((a, r) => a + (r.profitCents ?? 0), 0) : null;
  const max = Math.max(1, ...rows.map((r) => r.totalCents));
  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <CardHeader
          icon={<Trophy className="h-[18px] w-[18px]" strokeWidth={1.75} />}
          title={`Visão consolidada · ${periodLabel(mes)}`}
          subtitle={`Somando as unidades: ${brl(total)}${lucro !== null ? ` · lucro bruto ${brl(lucro)}` : ""}`}
        />
        <Input aria-label="Mês" type="month" value={mes} onChange={(e) => e.target.value && setMes(e.target.value)} className="w-auto" />
      </div>
      {visao.isLoading ? (
        <div className="mt-5 h-32 animate-pulse rounded-[16px] bg-indigo/5" />
      ) : visao.isError ? (
        <LoadError message={errorText(visao.error)} onRetry={() => void visao.refetch()} />
      ) : total === 0 ? (
        <EmptyState illustration="chart" title="Nenhuma venda neste mês" description="Quando as unidades venderem, o comparativo aparece aqui." className="py-8" />
      ) : (
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {rows.map((r, i) => {
            const d = detalhe.data?.get(r.unitId);
            return (
            <div key={r.unitId} className="rounded-[16px] border border-[var(--line-light)] bg-white p-4">
              <div className="flex items-center gap-2">
                {i === 0 && <Crown className="h-4 w-4 text-aviso-ink" strokeWidth={1.75} aria-label="Primeira no ranking" />}
                <p className="t-h6 text-ink">{i + 1}º · {r.name}</p>
                {r.openCash && <Badge tone="sucesso">Caixa aberto</Badge>}
              </div>
              <p className="t-kpi mt-2 text-ink">{brl(r.totalCents)}</p>
              <div className="mt-2 h-2 rounded-full bg-indigo/10" aria-hidden>
                <div className="h-2 rounded-full bg-brand transition-[width] duration-500" style={{ width: `${(r.totalCents / max) * 100}%` }} />
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
                <div><dt className="text-ink-soft">Vendas</dt><dd className="t-data text-ink">{int(r.salesCount)}</dd></div>
                <div><dt className="text-ink-soft">Ticket médio</dt><dd className="t-data text-ink">{brl(r.salesCount ? Math.round(r.totalCents / r.salesCount) : 0)}</dd></div>
                {r.profitCents !== null && (
                  <div><dt className="text-ink-soft">Lucro bruto</dt><dd className={cn("t-data", r.profitCents >= 0 ? "text-sucesso-ink" : "text-erro-ink")}>{brl(r.profitCents)}</dd></div>
                )}
                <div><dt className="text-ink-soft">Recebido hoje</dt><dd className="t-data text-ink">{d ? brl(d.receivedTodayCents) : "…"}</dd></div>
                {d && d.staffCount !== null && <div><dt className="text-ink-soft">Equipe ativa</dt><dd className="t-data text-ink">{d.staffCount}</dd></div>}
              </dl>
              {d && d.topItems.length > 0 && <p className="t-caption mt-3 text-ink-soft">Mais vendidos: {d.topItems.join(", ")}</p>}
            </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

function Transfers({ units, products }: { units: CompanyUnit[]; products: Product[] }) {
  const { active } = useCompany();
  const equipe = useTeam(active?.id ?? null);
  const lista = useUnitTransfers();
  const unidade = (id: string | null) => units.find((u) => u.id === id)?.name ?? "?";
  const quem = (id: string | null) => equipe.data?.members.find((m) => m.userId === id)?.name;
  return (
    <Card className="p-5 sm:p-6">
      <CardHeader icon={<ArrowLeftRight className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Histórico de transferências" />
      {lista.isLoading ? (
        <div className="mt-4 h-16 animate-pulse rounded-[14px] bg-indigo/5" />
      ) : lista.isError ? (
        <LoadError message={errorText(lista.error)} onRetry={() => void lista.refetch()} />
      ) : !lista.data?.length ? (
        <p className="mt-4 text-[14px] text-ink-soft">Nenhuma transferência ainda. Quando uma loja precisar de mercadoria da outra, é por aqui.</p>
      ) : (
        <ul className="mt-3 divide-y divide-[var(--line-light)]">
          {lista.data.map((t) => {
            const p = products.find((x) => x.id === t.productId);
            return (
              <li key={t.id} className="flex flex-wrap items-center gap-2 py-2.5 text-[14px]">
                <Badge tone="lavanda">{formatQuantity(t.quantity, p?.unit)}</Badge>
                <span className="text-ink">{p?.name ?? "Item fora da lista"}</span>
                <span className="text-ink-soft">{unidade(t.fromUnit)} → {unidade(t.toUnit)}</span>
                <span className="t-caption ml-auto text-ink-soft">{[quem(t.createdBy), dateTimeBR(t.createdAt), t.note].filter(Boolean).join(" · ")}</span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

export default function UnitsPage() {
  const allowed = useFeature("filiais");
  const plan = usePlan();
  const { isOwner } = usePermissions();
  const unidades = useUnits();
  const produtos = useProducts();
  const saldo = useUnitStock();
  const [form, setForm] = useState<{ unit: CompanyUnit | null } | null>(null);
  const [transfer, setTransfer] = useState<Product | null>(null);
  const [limitOpen, setLimitOpen] = useState(false);
  const [q, setQ] = useState("");
  const salvar = useSaveUnit();

  const ativas = (unidades.data ?? []).filter((u) => u.active);
  const porUnidade = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of saldo.data ?? []) m.set(`${s.productId}:${s.unitId}`, s.quantity);
    return m;
  }, [saldo.data]);
  const transferiveis = (produtos.data ?? []).filter((p) => p.active && p.kind === "product" && p.trackStock);
  const comEstoque = transferiveis.filter((p) => matches(q, p.name, p.categoryName));

  if (!isOwner) return <EmptyState title="Só o dono cuida das unidades" description="Peça ao dono da empresa para cadastrar e acompanhar as unidades." />;
  if (!allowed)
    return (
      <div className="space-y-5">
        <PageHeader tag={<SectionTag>Minha empresa</SectionTag>} first="Unidades." second="Duas lojas, um painel só." />
        <FeaturePreview feature="filiais" />
      </div>
    );
  if (unidades.isLoading) return <PageSkeleton />;
  if (unidades.isError) return <LoadError message={errorText(unidades.error)} onRetry={() => void unidades.refetch()} />;

  const limite = checkLimit(plan, "units", ativas.length);

  return (
    <Stagger className="space-y-5">
      <StaggerItem>
        <PageHeader
          tag={<SectionTag>Minha empresa</SectionTag>}
          first="Unidades."
          second="Duas lojas, um painel só."
          actions={
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                icon={<ArrowLeftRight className="h-4 w-4" strokeWidth={1.75} />}
                disabled={ativas.length < 2 || transferiveis.length === 0}
                onClick={() => setTransfer(comEstoque[0] ?? transferiveis[0] ?? null)}
              >
                Transferir estoque
              </Button>
              <Button
                variant="primary"
                icon={<Plus className="h-4 w-4" strokeWidth={2} />}
                onClick={() => (limite.ok ? setForm({ unit: null }) : setLimitOpen(true))}
              >
                Nova unidade
              </Button>
            </div>
          }
        />
      </StaggerItem>

      <StaggerItem className="grid gap-4 md:grid-cols-2">
        {(unidades.data ?? []).map((u) => (
          <Card key={u.id} className={cn("flex items-start gap-3 p-5", !u.active && "opacity-60")}>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-ctl bg-lav-clara text-indigo">
              <Building2 className="h-5 w-5" strokeWidth={1.75} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="t-h6 flex flex-wrap items-center gap-2 text-ink">
                {u.name}
                {u.isMain && <Badge tone="info">Principal</Badge>}
                {!u.active && <Badge tone="neutral">Desligada</Badge>}
              </p>
              {u.address && <p className="text-[14px] text-ink-soft">{u.address}</p>}
              {u.managerName && <p className="t-caption text-ink-soft">Responsável: {u.managerName}</p>}
            </div>
            <div className="flex gap-1">
              <Button size="sm" variant="ghost" aria-label={`Editar ${u.name}`} onClick={() => setForm({ unit: u })} icon={<Pencil className="h-4 w-4" strokeWidth={1.75} />} />
              {!u.isMain && (
                <Button
                  size="sm"
                  variant="secondary"
                  loading={salvar.isPending}
                  onClick={() =>
                    salvar.mutate(
                      { id: u.id, values: { name: u.name, address: u.address ?? "", managerName: u.managerName ?? "", active: !u.active } },
                      { onError: (e) => toast.error(e.message) },
                    )
                  }
                >
                  {u.active ? "Desligar" : "Religar"}
                </Button>
              )}
            </div>
          </Card>
        ))}
      </StaggerItem>

      <StaggerItem>
        <Consolidated />
      </StaggerItem>

      <StaggerItem>
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 p-5">
            <CardHeader title="Estoque por unidade" subtitle="O total é o mesmo do Estoque, dividido entre as lojas." />
            <SearchInput value={q} onChange={setQ} placeholder="Buscar produto" id="un-busca" className="w-full sm:w-64" />
          </div>
          {produtos.isLoading || saldo.isLoading ? (
            <div className="h-24 animate-pulse bg-indigo/5" />
          ) : comEstoque.length === 0 ? (
            <EmptyState illustration="box" title="Nenhum produto com estoque" className="py-8" />
          ) : (
            <div className="max-h-[420px] overflow-y-auto">
              <TableShell minWidth={560}>
                <thead className="sticky top-0 z-10 bg-white">
                  <tr>
                    <Th className="pl-5">Produto</Th>
                    {ativas.map((u) => <Th key={u.id} align="right">{u.name}</Th>)}
                    <Th align="right">Total</Th>
                    <Th className="pr-5"><span className="sr-only">Ações</span></Th>
                  </tr>
                </thead>
                <tbody>
                  {comEstoque.map((p) => (
                    <tr key={p.id} className={trClass}>
                      <td className={cn(tdClass, "pl-5 text-ink")}>{p.name}</td>
                      {ativas.map((u) => {
                        const n = porUnidade.get(`${p.id}:${u.id}`) ?? 0;
                        return <td key={u.id} className={cn(tdClass, "t-data text-right", n <= 0 && "text-erro-ink")}>{formatQuantity(n, p.unit)}</td>;
                      })}
                      <td className={cn(tdClass, "t-data text-right font-medium")}>{formatQuantity(ativas.reduce((a, u) => a + (porUnidade.get(`${p.id}:${u.id}`) ?? 0), 0), p.unit)}</td>
                      <td className={cn(tdClass, "pr-5 text-right")}>
                        <Button size="sm" variant="ghost" disabled={ativas.length < 2} onClick={() => setTransfer(p)} icon={<ArrowLeftRight className="h-4 w-4" strokeWidth={1.75} />} aria-label={`Transferir ${p.name}`} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </TableShell>
            </div>
          )}
        </Card>
      </StaggerItem>

      <StaggerItem>
        <Transfers units={unidades.data ?? []} products={produtos.data ?? []} />
      </StaggerItem>

      <Modal
        open={limitOpen}
        onClose={() => setLimitOpen(false)}
        size="sm"
        title={`O Deluxe inclui até ${limite.limit ?? 2} unidades`}
        description="Com duas lojas você já tem estoque, caixa, vendas e equipe separados, e um painel que soma tudo."
        footer={<Button variant="primary" href="/suporte" onClick={() => setLimitOpen(false)}>Falar com a Evo sobre mais unidades</Button>}
      >
        <p className="text-[14px] leading-6 text-ink-soft">Precisa de uma terceira? Fale com a gente: montamos um plano sob medida. Enquanto isso, dá para editar uma unidade existente.</p>
      </Modal>
      {form && <UnitForm unit={form.unit} onClose={() => setForm(null)} />}
      {transfer && <TransferModal productId={transfer.id} products={transferiveis} units={ativas} onClose={() => setTransfer(null)} />}
    </Stagger>
  );
}
