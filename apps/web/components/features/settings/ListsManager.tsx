"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Pencil, Tags, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { listsApi, useCategories, usePaymentMethods, type ListKind } from "@/lib/store/lists";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { Card, CardHeader } from "@/components/ui/primitives";

function Row({ kind, value }: { kind: ListKind; value: string }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(value);
  const [error, setError] = useState("");
  const save = () => {
    if (text.trim() === value) return setEditing(false);
    const r = listsApi.rename(kind, value, text);
    if (!r.ok) return setError(r.error);
    setEditing(false);
    toast.success("Nome atualizado", { description: `${value} → ${text.trim()}` });
  };
  const used = listsApi.usage(kind, value);
  return (
    <motion.li layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }} className="flex items-center gap-2 py-2">
      {editing ? (
        <form
          className="flex flex-1 items-start gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="flex-1">
            <Input
              autoFocus
              aria-label={`Novo nome para ${value}`}
              value={text}
              onChange={(e) => (setText(e.target.value), setError(""))}
              onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), setEditing(false), setText(value))}
              invalid={!!error}
              className="h-9"
            />
            {error && <p className="t-caption mt-1 text-erro-ink">{error}</p>}
          </div>
          <Button type="submit" variant="ghost" size="icon-sm" aria-label="Salvar nome">
            <Check className="h-4 w-4" strokeWidth={1.75} />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Cancelar" onClick={() => (setEditing(false), setText(value), setError(""))}>
            <X className="h-4 w-4" strokeWidth={1.75} />
          </Button>
        </form>
      ) : (
        <>
          <span className="min-w-0 flex-1 truncate text-[14px] text-ink">{value}</span>
          <span className="t-data shrink-0 text-[12px] text-ink-soft">{used} em uso</span>
          <Button variant="ghost" size="icon-sm" aria-label={`Renomear ${value}`} onClick={() => setEditing(true)}>
            <Pencil className="h-4 w-4" strokeWidth={1.75} />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Remover ${value}`}
            className="hover:text-erro-ink"
            onClick={() => {
              listsApi.remove(kind, value);
              toast("Removido da lista", {
                description: used ? `${value} · quem já usa continua com esse nome` : value,
                action: { label: "Desfazer", onClick: () => listsApi.ensure(kind, value) },
              });
            }}
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
          </Button>
        </>
      )}
    </motion.li>
  );
}

function Group({ kind, title, items }: { kind: ListKind; title: string; items: string[] }) {
  const custom = items.filter((x) => !listsApi.isDefault(kind, x));
  return (
    <div>
      <p className="text-[14px] font-medium text-ink">{title}</p>
      {custom.length === 0 ? (
        <p className="t-caption mt-1.5 text-ink-soft">Nenhuma criada ainda. Use “Outro…” no formulário para criar.</p>
      ) : (
        <ul className="mt-1 divide-y divide-[var(--line-light)]">
          <AnimatePresence initial={false}>
            {custom.map((v) => (
              <Row key={v} kind={kind} value={v} />
            ))}
          </AnimatePresence>
        </ul>
      )}
      <p className="t-caption mt-2 text-ink-soft">Padrão: {items.filter((x) => listsApi.isDefault(kind, x)).join(", ")}</p>
    </div>
  );
}

/** Renomear e remover as categorias e formas de pagamento que o cliente criou em "Outro…" */
export function ListsManager() {
  const categories = useCategories();
  const payments = usePaymentMethods();
  return (
    <Card className="p-5 sm:p-6">
      <CardHeader icon={<Tags className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Categorias e formas de pagamento" subtitle="As que você criou em “Outro…”. Renomear atualiza os produtos e compras que usam o nome." />
      <div className="mt-5 grid gap-6 md:grid-cols-2">
        <Group kind="categories" title="Categorias de produto" items={categories} />
        <Group kind="paymentMethods" title="Formas de pagamento" items={payments} />
      </div>
    </Card>
  );
}
