"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Archive, ArchiveRestore, ChevronRight, FileSpreadsheet, MessageCircle, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { FUNNEL_STAGES, formatDocument, mascararTelefone, profitOf, whatsappLink, type FunnelStage } from "@evo/core";
import { useCustomerCosts, useCustomerStats, useCustomers, useDeleteCustomer, useModules, usePermissions, useSetCustomerActive, type Customer } from "@evo/data";
import { useQueryParam } from "@/lib/useQuery";
import { brl, cn } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Avatar, Badge, Card, ConfirmDialog, EmptyState, PageHeader, PageSkeleton, SectionTag } from "@/components/ui/primitives";
import { FilterChips, SearchInput, SortHeader, TableShell, Th, matches, tdClass, trClass, useSort } from "@/components/ui/Table";
import { Checkbox, Select } from "@/components/ui/Field";
import { CustomerForm } from "@/components/features/customers/CustomerForm";
import { LoadError, errorText } from "@/components/ui/LoadError";
import { ProfitLine } from "@/components/ui/Profit";
import { stageLabel, stageTone } from "@/lib/stages";

function ClientsInner() {
  const router = useRouter();
  const { data: customers = [], isLoading, isError, refetch } = useCustomers();
  const { has } = useModules();
  const history = has("customer_history");
  const funnel = has("funnel");
  const { data: stats } = useCustomerStats();
  const { isOwner, can } = usePermissions();
  const { data: costs } = useCustomerCosts(history && can("see_costs"));
  const setActive = useSetCustomerActive();
  const del = useDeleteCustomer();
  const [novo, clearNovo] = useQueryParam("novo");
  const [q, setQ] = useState("");
  const [stage, setStage] = useState<"todos" | FunnelStage>("todos");
  const [tag, setTag] = useState("");
  const [showInactive, setShowInactive] = useState(false);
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

  const visible = useMemo(() => customers.filter((c) => showInactive || c.active), [customers, showInactive]);
  const allTags = useMemo(() => [...new Set(visible.flatMap((c) => c.tags))].sort(), [visible]);
  const filtered = useMemo(
    () =>
      visible.filter(
        (c) => (stage === "todos" || c.stage === stage) && (!tag || c.tags.includes(tag)) && matches(q, c.name, c.tags.join(" "), c.document ?? "", formatDocument(c.document), c.email ?? "", c.phone ?? "", mascararTelefone(c.phone ?? ""), c.address.city ?? ""),
      ),
    [visible, q, stage, tag],
  );
  const total = (id: string) => stats?.get(id)?.totalCents ?? 0;
  const profitOfCustomer = (id: string) => (costs?.has(id) && total(id) > 0 ? profitOf(total(id), costs.get(id)!) : null);
  const { sorted, key, dir, toggle } = useSort(filtered, "name", {
    name: (c) => c.name,
    city: (c) => c.address.city ?? "",
    total: (c) => total(c.id),
  });

  if (isLoading) return <PageSkeleton />;
  if (isError) return <LoadError message="Não deu para carregar os clientes." onRetry={() => void refetch()} />;

  const toggleActive = async (c: Customer) => {
    try {
      await setActive.mutateAsync({ id: c.id, active: !c.active });
      toast.success(c.active ? "Cliente inativado" : "Cliente reativado", { description: c.name });
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  const remove = async (c: Customer) => {
    try {
      await del.mutateAsync(c.id);
      toast.success("Cliente excluído", { description: c.name });
    } catch (e) {
      toast.error(errorText(e), {
        action: c.active ? { label: "Inativar", onClick: () => void toggleActive(c) } : undefined,
      });
    }
  };

  const rowActions = (c: Customer) => {
    const wa = whatsappLink(c.phone);
    return (
      <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
        {wa && (
          <Button variant="ghost" size="icon-sm" aria-label={`WhatsApp de ${c.name}`} href={wa} external>
            <MessageCircle className="h-4 w-4" strokeWidth={1.75} />
          </Button>
        )}
        <Button variant="ghost" size="icon-sm" aria-label={`Editar ${c.name}`} onClick={() => (setEditing(c), setFormOpen(true))}>
          <Pencil className="h-4 w-4" strokeWidth={1.75} />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label={c.active ? `Inativar ${c.name}` : `Reativar ${c.name}`} onClick={() => void toggleActive(c)}>
          {c.active ? <Archive className="h-4 w-4" strokeWidth={1.75} /> : <ArchiveRestore className="h-4 w-4" strokeWidth={1.75} />}
        </Button>
        {isOwner && (
          <Button variant="ghost" size="icon-sm" aria-label={`Excluir ${c.name}`} onClick={() => setToDelete(c)} className="hover:text-erro-ink">
            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
          </Button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        tag={<SectionTag n={5}>Clientes</SectionTag>}
        first="Meus clientes."
        second="Cada um com seu histórico."
        actions={
          <div className="flex flex-wrap gap-2 lg:flex-nowrap">
            <Button variant="secondary" icon={<FileSpreadsheet className="h-4 w-4" strokeWidth={1.75} />} onClick={() => router.push("/importar?tipo=clientes")}>
              Importar planilha
            </Button>
            <Button variant="primary" icon={<Plus className="h-4 w-4" strokeWidth={2} />} onClick={() => (setEditing(null), setFormOpen(true))}>
              Novo cliente
            </Button>
          </div>
        }
      />

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 p-4 sm:p-5 xl:flex-row xl:items-center xl:justify-between">
          <SearchInput value={q} onChange={setQ} placeholder="Buscar por nome, CPF, CNPJ, e-mail ou telefone" className="sm:max-w-[420px]" />
          <div className="flex flex-wrap items-center gap-3">
            {funnel && (
              <FilterChips
                label="Filtrar por etapa"
                value={stage}
                onChange={setStage}
                items={[
                  { value: "todos" as const, label: "Todos", count: visible.length },
                  ...FUNNEL_STAGES.map((s) => ({
                    value: s.value,
                    label: s.label,
                    count: visible.filter((c) => c.stage === s.value).length,
                  })),
                ]}
              />
            )}
            {allTags.length > 0 && (
              <Select aria-label="Filtrar por tag" value={tag} onChange={(e) => setTag(e.target.value)} className="h-10 w-auto min-w-[150px]">
                <option value="">Todas as tags</option>
                {allTags.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            )}
            <Checkbox checked={showInactive} onChange={setShowInactive} label="Mostrar inativos" />
          </div>
        </div>

        {visible.length === 0 ? (
          <EmptyState
            illustration="people"
            title="Nenhum cliente ainda"
            description="Cadastre o primeiro em 30 segundos. Só o nome já basta."
            action={
              <Button variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => setFormOpen(true)}>
                Cadastrar cliente
              </Button>
            }
          />
        ) : sorted.length === 0 ? (
          <EmptyState
            illustration="search"
            title="Nenhum cliente encontrado"
            description="Confira o que digitou ou limpe os filtros."
            action={
              <Button variant="secondary" onClick={() => (setQ(""), setStage("todos"), setTag(""))}>
                Limpar filtros
              </Button>
            }
          />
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
                    {funnel && <Th>Etapa</Th>}
                    {history && <SortHeader label="Total comprado" active={key === "total"} dir={dir} onClick={() => toggle("total")} align="right" />}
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
                        className={cn(trClass, "cursor-pointer", !c.active && "opacity-60")}
                        onClick={() => router.push(`/clientes/${c.id}`)}
                      >
                        <td className={cn(tdClass, "pl-5")}>
                          <Link href={`/clientes/${c.id}`} onClick={(e) => e.stopPropagation()} className="flex items-center gap-3 rounded-ctl">
                            <Avatar name={c.name} size={36} />
                            <span className="min-w-0">
                              <span className="block max-w-[220px] truncate text-ink">
                                {c.name} {!c.active && <Badge tone="neutral">Inativo</Badge>}
                              </span>
                              <span className="t-caption block max-w-[220px] truncate text-ink-soft">{[c.email || "sem e-mail", ...c.tags].join(" · ")}</span>
                            </span>
                          </Link>
                        </td>
                        <td className={cn(tdClass, "t-data whitespace-nowrap text-[13px] text-ink")}>{c.phone ? mascararTelefone(c.phone) : "—"}</td>
                        <td className={cn(tdClass, "whitespace-nowrap text-ink")}>{c.address.city || "—"}</td>
                        <td className={cn(tdClass, "t-data whitespace-nowrap text-[13px] text-ink-soft")}>{formatDocument(c.document) || "—"}</td>
                        {funnel && (
                          <td className={tdClass}>
                            <Badge tone={stageTone(c.stage)} dot>
                              {stageLabel(c.stage)}
                            </Badge>
                          </td>
                        )}
                        {history && (
                          <td className={cn(tdClass, "whitespace-nowrap text-right text-[13px] text-ink")}>
                            <span className="t-data block">{brl(total(c.id))}</span>
                            {(() => {
                              const pr = profitOfCustomer(c.id);
                              return pr && <ProfitLine profit={pr.profitCents / 100} percent={pr.percent} label="" className="justify-end text-[11px]" />;
                            })()}
                          </td>
                        )}
                        <td className={cn(tdClass, "pr-5")}>{rowActions(c)}</td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </tbody>
              </TableShell>
            </div>
            <ul className="divide-y divide-[var(--line-light)] border-t border-[var(--line-light)] md:hidden">
              {sorted.map((c) => (
                <li key={c.id} className={cn(!c.active && "opacity-60")}>
                  <Link href={`/clientes/${c.id}`} className="flex items-center gap-3 px-4 py-3.5 active:bg-lav-clara/60">
                    <Avatar name={c.name} size={40} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-ink">{c.name}</span>
                      <span className="t-caption block truncate text-ink-soft">
                        {c.address.city || "Sem cidade"}
                        {history && (
                          <>
                            {" "}
                            · <span className="t-data">{brl(total(c.id))}</span>
                          </>
                        )}
                      </span>
                      {funnel && (
                        <Badge tone={stageTone(c.stage)} dot className="mt-1.5">
                          {stageLabel(c.stage)}
                        </Badge>
                      )}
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
        onConfirm={() => toDelete && void remove(toDelete)}
        title={`Excluir ${toDelete?.name ?? "cliente"}?`}
        description="Só dá para excluir cliente que nunca comprou."
        impact="Se ele já tiver compras, inative: some da lista e o histórico fica."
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
