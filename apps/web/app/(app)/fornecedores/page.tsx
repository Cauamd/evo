"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Archive, ArchiveRestore, ExternalLink, Link2, MessageCircle, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { SUPPLIER_CHANNELS, emptySupplier, mascararTelefone, supplierSchema, whatsappLink, type SupplierChannel, type SupplierLink, type SupplierValues } from "@evo/core";
import { useDeleteSupplier, usePermissions, useSaveSupplier, useSetSupplierActive, useSuppliers, type Supplier } from "@evo/data";
import { useQueryParam } from "@/lib/useQuery";
import { cn } from "@/lib/format";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/Field";
import { Badge, Card, ConfirmDialog, EmptyState, PageHeader, PageSkeleton, SectionTag, type BadgeTone } from "@/components/ui/primitives";
import { SearchInput, matches } from "@/components/ui/Table";
import { LoadError, errorText } from "@/components/ui/LoadError";

const channelTone: Record<SupplierChannel, BadgeTone> = {
  "mercado-livre": "aviso",
  shopee: "erro",
  amazon: "info",
  site: "indigo",
  whatsapp: "sucesso",
  outro: "neutral",
};
const channelLabel = (c: string) => SUPPLIER_CHANNELS.find((x) => x.value === c)?.label ?? "Outro";
const isUrl = (v: string) => !v || /^https?:\/\/\S+\.\S+/.test(v.trim());

function SupplierForm({ open, onClose, supplier }: { open: boolean; onClose: () => void; supplier?: Supplier | null }) {
  const save = useSaveSupplier();
  const [v, setV] = useState<SupplierValues>(emptySupplier);
  const [err, setErr] = useState<Record<string, string>>({});
  const [aberto, setAberto] = useState<{ open: boolean; supplier?: Supplier | null }>({ open: false });
  if (aberto.open !== open || aberto.supplier !== supplier) {
    setAberto({ open, supplier });
    if (open) {
      setV(supplier ? { name: supplier.name, phone: mascararTelefone(supplier.phone ?? ""), link: supplier.link ?? "", notes: supplier.notes ?? "" } : emptySupplier);
      setErr({});
    }
  }
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = supplierSchema.safeParse(v);
    if (!r.success) {
      setErr(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErr({});
    try {
      await save.mutateAsync({ id: supplier?.id, values: v, links: supplier?.links ?? [] });
      toast.success(supplier ? "Fornecedor salvo" : "Fornecedor cadastrado", supplier ? undefined : { description: "Agora adicione o que ele vende." });
      onClose();
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={supplier ? "Editar fornecedor" : "Novo fornecedor"}
      description={supplier ? undefined : "Onde você compra. Depois é só adicionar os itens e os links."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" type="submit" form="supplier-form" loading={save.isPending}>
            {supplier ? "Salvar" : "Cadastrar fornecedor"}
          </Button>
        </>
      }
    >
      <form id="supplier-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="Nome" htmlFor="s-name" error={err.name} className="sm:col-span-2">
          <Input id="s-name" data-autofocus value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} invalid={!!err.name} placeholder="Ex.: Embalagens Paulista" />
        </Field>
        <Field label="Telefone" htmlFor="s-phone" error={err.phone} optional>
          <Input id="s-phone" type="tel" className="t-data" value={v.phone} onChange={(e) => setV({ ...v, phone: mascararTelefone(e.target.value) })} invalid={!!err.phone} placeholder="(11) 98877-4521" />
        </Field>
        <Field label="Link principal" htmlFor="s-link" error={err.link} optional>
          <Input id="s-link" type="url" value={v.link} onChange={(e) => setV({ ...v, link: e.target.value })} invalid={!!err.link} placeholder="https://loja.com.br" />
        </Field>
        <Field label="Observações" htmlFor="s-notes" error={err.notes} className="sm:col-span-2" optional>
          <Textarea id="s-notes" value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} placeholder="Prazo de entrega, pedido mínimo, contato…" />
        </Field>
      </form>
    </Modal>
  );
}

/** Salva a lista de links mantendo os dados do fornecedor. */
function useSaveLinks() {
  const save = useSaveSupplier();
  return {
    pending: save.isPending,
    run: (s: Supplier, links: SupplierLink[]) =>
      save.mutateAsync({ id: s.id, values: { name: s.name, phone: s.phone ?? "", link: s.link ?? "", notes: s.notes ?? "" }, links }),
  };
}

function AddItem({ s }: { s: Supplier }) {
  const saveLinks = useSaveLinks();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [channel, setChannel] = useState<SupplierChannel>("mercado-livre");
  const [url, setUrl] = useState("");
  const [err, setErr] = useState("");
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return setErr("Digite o nome do item");
    if (!isUrl(url)) return setErr("Cole o link completo, começando com https://");
    try {
      await saveLinks.run(s, [...s.links, { name: name.trim(), channel, url: url.trim() }]);
      toast.success("Item adicionado", { description: `${name.trim()} · ${channelLabel(channel)}` });
      setName("");
      setUrl("");
      setErr("");
    } catch (e) {
      setErr(errorText(e));
    }
  };
  if (!open)
    return (
      <Button variant="ghost" size="sm" icon={<Plus className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setOpen(true)} className="-ml-2">
        Adicionar item
      </Button>
    );
  return (
    <motion.form initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} onSubmit={add} className="space-y-2 rounded-[14px] bg-lav-clara/70 p-3" noValidate>
      <div className="grid gap-2 sm:grid-cols-[1fr_150px]">
        <Input aria-label="Nome do item" autoFocus placeholder="Ex.: caixa" value={name} onChange={(e) => setName(e.target.value)} className="h-10" />
        <Select aria-label="Onde vende" value={channel} onChange={(e) => setChannel(e.target.value as SupplierChannel)} className="h-10">
          {SUPPLIER_CHANNELS.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </Select>
      </div>
      <Input aria-label="Link do item" type="url" placeholder="https://… (opcional)" value={url} onChange={(e) => setUrl(e.target.value)} className="h-10" />
      {err && (
        <p role="alert" className="t-caption animate-shake text-erro-ink">
          {err}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={() => (setOpen(false), setErr(""))}>
          Fechar
        </Button>
        <Button type="submit" variant="dark" size="sm" loading={saveLinks.pending}>
          Adicionar
        </Button>
      </div>
    </motion.form>
  );
}

function SupplierCard({ s, q, canEdit, onEdit, onArchive, onDelete }: { s: Supplier; q: string; canEdit: boolean; onEdit: () => void; onArchive: () => void; onDelete: () => void }) {
  const saveLinks = useSaveLinks();
  const wa = whatsappLink(s.phone, "Olá! Gostaria de fazer um pedido.");
  const remove = async (i: number) => {
    const it = s.links[i]!;
    try {
      await saveLinks.run(s, s.links.filter((_, j) => j !== i));
      toast("Item removido", { description: it.name });
    } catch (e) {
      toast.error(errorText(e));
    }
  };
  return (
    <Card as="article" interactive className={cn("flex flex-col p-5", !s.active && "opacity-70")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="t-h5 truncate text-ink">{s.name}</h2>
          {s.phone && <p className="t-data mt-0.5 text-[13px] text-ink-soft">{mascararTelefone(s.phone)}</p>}
          {!s.active && <Badge tone="neutral" className="mt-1">Inativo</Badge>}
        </div>
        {canEdit && (
          <div className="flex shrink-0 gap-1">
            <Button variant="ghost" size="icon-sm" aria-label={`Editar ${s.name}`} onClick={onEdit}>
              <Pencil className="h-4 w-4" strokeWidth={1.75} />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label={s.active ? `Inativar ${s.name}` : `Reativar ${s.name}`} onClick={onArchive}>
              {s.active ? <Archive className="h-4 w-4" strokeWidth={1.75} /> : <ArchiveRestore className="h-4 w-4" strokeWidth={1.75} />}
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label={`Excluir ${s.name}`} onClick={onDelete} className="hover:text-erro-ink">
              <Trash2 className="h-4 w-4" strokeWidth={1.75} />
            </Button>
          </div>
        )}
      </div>
      {s.notes && <p className="mt-3 text-[14px] leading-[22px] text-ink-soft">{s.notes}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {s.link && (
          <Button variant="secondary" size="sm" href={s.link} external icon={<Link2 className="h-4 w-4" strokeWidth={1.75} />}>
            Link principal
          </Button>
        )}
        {wa && (
          <Button variant="secondary" size="sm" href={wa} external icon={<MessageCircle className="h-4 w-4" strokeWidth={1.75} />}>
            WhatsApp
          </Button>
        )}
      </div>

      <div className="mt-5 border-t border-[var(--line-light)] pt-4">
        <p className="mb-2.5 text-[13px] font-semibold text-indigo">
          O que vende <span className="t-data font-normal text-ink-soft">· {s.links.length}</span>
        </p>
        {s.links.length === 0 && <p className="mb-2 text-[14px] text-ink-soft">Nenhum item ainda.{canEdit ? " Adicione o primeiro." : ""}</p>}
        <ul className="space-y-1.5">
          {s.links.map((it, i) => (
            <li key={`${it.name}-${i}`} className={cn("group flex items-center gap-2 rounded-[10px] px-2 py-1.5 transition-colors hover:bg-lav-clara/60", q && matches(q, it.name) && "bg-lav-deco/15")}>
              <span className="min-w-0 flex-1 truncate text-[14px] text-ink">{it.name}</span>
              <Badge tone={channelTone[it.channel] ?? "neutral"}>{channelLabel(it.channel)}</Badge>
              {it.url ? (
                <a href={it.url} target="_blank" rel="noopener noreferrer" aria-label={`Abrir link de ${it.name} (${channelLabel(it.channel)})`} className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] text-indigo hover:bg-indigo/[0.08]">
                  <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} />
                </a>
              ) : (
                <span className="w-7" />
              )}
              {canEdit && (
                <button onClick={() => void remove(i)} aria-label={`Remover ${it.name}`} className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] text-ink-soft opacity-60 hover:bg-erro/10 hover:text-erro-ink group-hover:opacity-100">
                  <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              )}
            </li>
          ))}
        </ul>
        {canEdit && (
          <div className="mt-2">
            <AddItem s={s} />
          </div>
        )}
      </div>
    </Card>
  );
}

function SuppliersInner() {
  const { data: suppliers = [], isLoading, error, refetch } = useSuppliers();
  const { can } = usePermissions();
  const canEdit = can("see_costs");
  const setActive = useSetSupplierActive();
  const del = useDeleteSupplier();
  const [novo, clearNovo] = useQueryParam("novo");
  const [qParam] = useQueryParam("q");
  const [q, setQ] = useState(qParam ?? "");
  const [showInactive, setShowInactive] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [toDelete, setToDelete] = useState<Supplier | null>(null);

  useEffect(() => {
    if (novo && canEdit) {
      setEditing(null);
      setFormOpen(true);
      clearNovo();
    }
  }, [novo, clearNovo, canEdit]);

  const filtered = useMemo(
    () => suppliers.filter((s) => (showInactive || s.active) && matches(q, s.name, s.notes ?? "", ...s.links.map((i) => i.name), ...s.links.map((i) => channelLabel(i.channel)))),
    [suppliers, q, showInactive],
  );

  if (isLoading) return <PageSkeleton variant="grid" />;
  if (error) return <LoadError message={errorText(error)} onRetry={() => void refetch()} />;

  const archive = (s: Supplier) =>
    setActive.mutate(
      { id: s.id, active: !s.active },
      { onSuccess: () => toast.success(s.active ? "Fornecedor inativado" : "Fornecedor reativado"), onError: (e) => toast.error(errorText(e)) },
    );

  return (
    <div className="space-y-5">
      <PageHeader
        tag={<SectionTag n={7}>Fornecedores</SectionTag>}
        first="Meus fornecedores."
        second="Onde comprar cada item, com o link."
        actions={
          canEdit && (
            <Button variant="primary" icon={<Plus className="h-4 w-4" strokeWidth={2} />} onClick={() => (setEditing(null), setFormOpen(true))}>
              Novo fornecedor
            </Button>
          )
        }
      />
      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <SearchInput value={q} onChange={setQ} placeholder="Buscar fornecedor ou item (ex.: caixa)" />
        <Checkbox checked={showInactive} onChange={setShowInactive} label="Mostrar inativos" />
      </Card>

      {suppliers.length === 0 ? (
        <Card>
          <EmptyState
            illustration="truck"
            title="Nenhum fornecedor ainda"
            description={canEdit ? "Cadastre onde você compra e guarde o link de cada item. Leva 30 segundos." : "O dono ainda não cadastrou fornecedores."}
            action={
              canEdit ? (
                <Button variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => setFormOpen(true)}>
                  Cadastrar fornecedor
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState illustration="search" title="Ninguém vende isso ainda" description="Nenhum fornecedor ou item com esse nome." action={<Button variant="secondary" onClick={() => setQ("")}>Limpar busca</Button>} />
        </Card>
      ) : (
        <motion.div layout className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          <AnimatePresence initial={false}>
            {filtered.map((s, i) => (
              <motion.div key={s.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.04 } }} exit={{ opacity: 0, scale: 0.97 }}>
                <SupplierCard s={s} q={q} canEdit={canEdit} onEdit={() => (setEditing(s), setFormOpen(true))} onArchive={() => archive(s)} onDelete={() => setToDelete(s)} />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      <SupplierForm open={formOpen} onClose={() => setFormOpen(false)} supplier={editing} />
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={() => {
          if (!toDelete) return;
          del.mutate(toDelete.id, { onSuccess: () => toast("Fornecedor excluído", { description: toDelete.name }), onError: (e) => toast.error(errorText(e)) });
        }}
        title={`Excluir ${toDelete?.name ?? "fornecedor"}?`}
        description="O fornecedor e a lista do que ele vende saem do sistema."
        impact="Fornecedor com compras não pode ser excluído: inative em vez disso."
        confirmLabel="Excluir fornecedor"
      />
    </div>
  );
}

export default function SuppliersPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="grid" />}>
      <SuppliersInner />
    </Suspense>
  );
}
