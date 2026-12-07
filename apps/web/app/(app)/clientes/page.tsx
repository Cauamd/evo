"use client";

import type { Sale } from "@/lib/types";
import { sumSalesProfit } from "@/lib/profit";
import { ProfitLine } from "@/components/ui/Profit";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { customersApi, STAGES, stageLabel, stageTone, useCustomers } from "@/lib/store/customers";
import { useSales } from "@/lib/store/sales";
import { useQueryParam } from "@/lib/useQuery";
import { money, cn } from "@/lib/format";
import type { Customer, FunnelStage } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Avatar, Badge, Card, ConfirmDialog, EmptyState, PageHeader, PageSkeleton, SectionTag, useSimulatedLoading } from "@/components/ui/primitives";
import { FilterChips, SearchInput, SortHeader, TableShell, Th, matches, tdClass, trClass, useSort } from "@/components/ui/Table";
import { CustomerForm } from "@/components/features/customers/CustomerForm";

function ClientsInner() {
  const loading = useSimulatedLoading();
  const router = useRouter();
  const customers = useCustomers();
  const sales = useSales();
  const [novo, clearNovo] = useQueryParam("novo");
  const [q, setQ] = useState("");
  const [stage, setStage] = useState<"todos" | FunnelStage>("todos");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [toDelete, setToDelete] = useState<Customer | null>(null);

  useEffect(() => {
    if (novo) {
      setEditing(null);
      setFormOpen(true);
      clearNovo();
    }
  }, [novo, clearNovo]);

  const totals = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of sales) m.set(s.customerId, (m.get(s.customerId) ?? 0) + s.total);
    return m;
  }, [sales]);
  const profits = useMemo(() => {
    const m = new Map<string, Sale[]>();
    for (const s of sales) m.set(s.customerId, [...(m.get(s.customerId) ?? []), s]);
    return new Map([...m.entries()].map(([k, v]) => [k, sumSalesProfit(v)]));
  }, [sales]);

  const filtered = useMemo(
    () => customers.filter((c) => (stage === "todos" || c.stage === stage) && matches(q, c.name, c.cpf, c.cnpj, c.email, c.phone, c.city)),
    [customers, q, stage],
  );
  const { sorted, key, dir, toggle } = useSort(filtered, "name", { name: (c) => c.name, city: (c) => c.city, total: (c) => totals.get(c.id) ?? 0 });

  if (loading) return <PageSkeleton />;

  const remove = (c: Customer) => {
    const snap = customersApi.remove(c.id);
    toast("Cliente excluído", { description: c.name, action: { label: "Desfazer", onClick: () => customersApi.restore(snap) } });
  };
  const salesCount = (id: string) => sales.filter((s) => s.customerId === id).length;

  const rowActions = (c: Customer) => (
    <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
      <Button variant="ghost" size="icon-sm" aria-label={`Editar ${c.name}`} onClick={() => (setEditing(c), setFormOpen(true))}>
        <Pencil className="h-4 w-4" strokeWidth={1.75} />
      </Button>
      <Button variant="ghost" size="icon-sm" aria-label={`Excluir ${c.name}`} onClick={() => setToDelete(c)} className="hover:text-erro-ink">
        <Trash2 className="h-4 w-4" strokeWidth={1.75} />
      </Button>
    </div>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        tag={<SectionTag n={5}>Clientes</SectionTag>}
        first="Meus clientes."
        second="Cada um com seu histórico."
        actions={
          <Button variant="primary" icon={<Plus className="h-4 w-4" strokeWidth={2} />} onClick={() => (setEditing(null), setFormOpen(true))}>
            Novo cliente
          </Button>
        }
      />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 p-4 sm:p-5 xl:flex-row xl:items-center xl:justify-between">
          <SearchInput value={q} onChange={setQ} placeholder="Buscar por nome, CPF, CNPJ, e-mail ou telefone" className="sm:max-w-[420px]" />
          <FilterChips
            label="Filtrar por etapa"
            value={stage}
            onChange={setStage}
            items={[{ value: "todos" as const, label: "Todos", count: customers.length }, ...STAGES.map((s) => ({ value: s.id, label: s.label, count: customers.filter((c) => c.stage === s.id).length }))]}
          />
        </div>

        {customers.length === 0 ? (
          <EmptyState illustration="people" title="Nenhum cliente ainda" description="Cadastre o primeiro em 30 segundos. Só o nome já basta." action={<Button variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => setFormOpen(true)}>Cadastrar cliente</Button>} />
        ) : sorted.length === 0 ? (
          <EmptyState illustration="search" title="Nenhum cliente encontrado" description="Confira o que digitou ou limpe os filtros." action={<Button variant="secondary" onClick={() => (setQ(""), setStage("todos"))}>Limpar filtros</Button>} />
        ) : (
          <>
            <div className="hidden md:block">
              <TableShell minWidth={860}>
                <thead>
                  <tr>
                    <SortHeader label="Cliente" active={key === "name"} dir={dir} onClick={() => toggle("name")} className="pl-5" />
                    <Th>Telefone</Th>
                    <SortHeader label="Cidade" active={key === "city"} dir={dir} onClick={() => toggle("city")} />
                    <Th>Documento</Th>
                    <Th>Etapa</Th>
                    <SortHeader label="Total comprado" active={key === "total"} dir={dir} onClick={() => toggle("total")} align="right" />
                    <Th className="pr-5">
                      <span className="sr-only">Ações</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  <AnimatePresence initial={false}>
                    {sorted.map((c) => (
                      <motion.tr
                        key={c.id}
                        layout="position"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0, x: -12 }}
                        className={cn(trClass, "cursor-pointer")}
                        onClick={() => router.push(`/clientes/${c.id}`)}
                      >
                        <td className={cn(tdClass, "pl-5")}>
                          <Link href={`/clientes/${c.id}`} onClick={(e) => e.stopPropagation()} className="flex items-center gap-3 rounded-ctl">
                            <Avatar name={c.name} size={36} />
                            <span className="min-w-0">
                              <span className="block max-w-[220px] truncate text-ink">{c.name}</span>
                              <span className="t-caption block max-w-[220px] truncate text-ink-soft">{c.email || "sem e-mail"}</span>
                            </span>
                          </Link>
                        </td>
                        <td className={cn(tdClass, "t-data whitespace-nowrap text-[13px] text-ink")}>{c.phone || "—"}</td>
                        <td className={cn(tdClass, "whitespace-nowrap text-ink")}>{c.city || "—"}</td>
                        <td className={cn(tdClass, "t-data whitespace-nowrap text-[13px] text-ink-soft")}>{c.cnpj || c.cpf || "—"}</td>
                        <td className={tdClass}>
                          <Badge tone={stageTone(c.stage)} dot>
                            {stageLabel(c.stage)}
                          </Badge>
                        </td>
                        <td className={cn(tdClass, "whitespace-nowrap text-right text-[13px] text-ink")}>
                          <span className="t-data block">{money(totals.get(c.id) ?? 0)}</span>
                          {profits.get(c.id) && <ProfitLine profit={profits.get(c.id)!.profit} percent={profits.get(c.id)!.percent} label="" className="justify-end text-[11px]" />}
                        </td>
                        <td className={cn(tdClass, "pr-5")}>{rowActions(c)}</td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </tbody>
              </TableShell>
            </div>
            <ul className="divide-y divide-[var(--line-light)] border-t border-[var(--line-light)] md:hidden">
              {sorted.map((c) => (
                <li key={c.id}>
                  <Link href={`/clientes/${c.id}`} className="flex items-center gap-3 px-4 py-3.5 active:bg-lav-clara/60">
                    <Avatar name={c.name} size={40} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-ink">{c.name}</span>
                      <span className="t-caption block truncate text-ink-soft">
                        {c.city || "Sem cidade"} · <span className="t-data">{money(totals.get(c.id) ?? 0)}</span>
                      </span>
                      <Badge tone={stageTone(c.stage)} dot className="mt-1.5">
                        {stageLabel(c.stage)}
                      </Badge>
                    </span>
                    <ChevronRight className="h-5 w-5 text-ink-soft" strokeWidth={1.75} aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <CustomerForm open={formOpen} onClose={() => setFormOpen(false)} customer={editing} />
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={() => toDelete && remove(toDelete)}
        title={`Excluir ${toDelete?.name ?? "cliente"}?`}
        description="O cliente sai da lista e do funil."
        impact={
          toDelete && salesCount(toDelete.id) > 0 ? (
            <>
              Vai apagar também o histórico de compras dele: <strong>{salesCount(toDelete.id)} venda{salesCount(toDelete.id) > 1 ? "s" : ""}</strong>. Os relatórios vão mudar.
            </>
          ) : (
            "Esse cliente ainda não tem compras registradas."
          )
        }
        confirmLabel="Excluir cliente"
      />
    </div>
  );
}

export default function ClientsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ClientsInner />
    </Suspense>
  );
}
