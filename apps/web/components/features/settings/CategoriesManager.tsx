"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Pencil, Tags, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { PRODUCT_KINDS } from "@evo/core";
import { useCategories, useDeleteCategory, usePermissions, useProducts, useRenameCategory, type Category } from "@evo/data";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { Card, CardHeader, ConfirmDialog, Skeleton } from "@/components/ui/primitives";
import { errorText } from "@/components/ui/LoadError";

function Row({ c, used, canEdit, canDelete, onDelete }: { c: Category; used: number; canEdit: boolean; canDelete: boolean; onDelete: (c: Category) => void }) {
  const rename = useRenameCategory();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(c.name);
  const [error, setError] = useState("");
  const save = async () => {
    const name = text.trim();
    if (name === c.name) return setEditing(false);
    if (name.length < 2) return setError("Use pelo menos 2 letras");
    try {
      await rename.mutateAsync({ id: c.id, name });
      setEditing(false);
      toast.success("Nome atualizado", { description: `${c.name} → ${name}` });
    } catch (e) {
      setError(errorText(e));
    }
  };
  return (
    <motion.li layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, height: 0 }} className="flex items-center gap-2 py-2">
      {editing ? (
        <form
          className="flex flex-1 items-start gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <div className="flex-1">
            <Input
              autoFocus
              aria-label={`Novo nome para ${c.name}`}
              value={text}
              onChange={(e) => (setText(e.target.value), setError(""))}
              onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), setEditing(false), setText(c.name))}
              invalid={!!error}
              className="h-9"
            />
            {error && <p className="t-caption mt-1 text-erro-ink">{error}</p>}
          </div>
          <Button type="submit" variant="ghost" size="icon-sm" aria-label="Salvar nome" loading={rename.isPending}>
            <Check className="h-4 w-4" strokeWidth={1.75} />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Cancelar" onClick={() => (setEditing(false), setText(c.name), setError(""))}>
            <X className="h-4 w-4" strokeWidth={1.75} />
          </Button>
        </form>
      ) : (
        <>
          <span className="min-w-0 flex-1 truncate text-[14px] text-ink">{c.name}</span>
          <span className="t-data shrink-0 text-[12px] text-ink-soft">{used} em uso</span>
          {canEdit && (
            <Button variant="ghost" size="icon-sm" aria-label={`Renomear ${c.name}`} onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" strokeWidth={1.75} />
            </Button>
          )}
          {canDelete && (
            <Button variant="ghost" size="icon-sm" aria-label={`Apagar ${c.name}`} className="hover:text-erro-ink" onClick={() => onDelete(c)}>
              <Trash2 className="h-4 w-4" strokeWidth={1.75} />
            </Button>
          )}
        </>
      )}
    </motion.li>
  );
}

/** Renomear e apagar as categorias de produto, insumo e serviço. */
export function CategoriesManager() {
  const { data: categories = [], isLoading } = useCategories();
  const { data: products = [] } = useProducts();
  const { can, isOwner } = usePermissions();
  const del = useDeleteCategory();
  const [toDelete, setToDelete] = useState<Category | null>(null);
  const usage = (id: string) => products.filter((p) => p.categoryId === id).length;

  const remove = async (c: Category) => {
    try {
      await del.mutateAsync(c.id);
      toast.success("Categoria apagada", { description: c.name });
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  return (
    <Card className="p-5 sm:p-6">
      <CardHeader icon={<Tags className="h-[18px] w-[18px]" strokeWidth={1.75} />} title="Categorias" subtitle="Crie no cadastro do produto. Aqui você renomeia ou apaga." />
      {isLoading ? (
        <Skeleton className="mt-5 h-24 w-full" />
      ) : (
        <div className="mt-5 grid gap-6 md:grid-cols-3">
          {PRODUCT_KINDS.map((k) => {
            const items = categories.filter((c) => c.kind === k.value);
            return (
              <div key={k.value}>
                <p className="text-[14px] font-medium text-ink">{k.plural}</p>
                {items.length === 0 ? (
                  <p className="t-caption mt-1.5 text-ink-soft">Nenhuma ainda.</p>
                ) : (
                  <ul className="mt-1 divide-y divide-[var(--line-light)]">
                    <AnimatePresence initial={false}>
                      {items.map((c) => (
                        <Row key={c.id} c={c} used={usage(c.id)} canEdit={can("edit_products")} canDelete={isOwner} onDelete={setToDelete} />
                      ))}
                    </AnimatePresence>
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      )}
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={() => toDelete && void remove(toDelete)}
        title={`Apagar a categoria ${toDelete?.name ?? ""}?`}
        description="Os itens dela continuam cadastrados, só ficam sem categoria."
        impact={toDelete ? `${usage(toDelete.id)} ${usage(toDelete.id) === 1 ? "item fica" : "itens ficam"} sem categoria.` : undefined}
        confirmLabel="Apagar categoria"
      />
    </Card>
  );
}
