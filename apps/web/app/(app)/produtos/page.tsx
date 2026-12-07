"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Package, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useProducts, productsApi, LOW_STOCK, stockLevel } from "@/lib/store/products";
import { useQueryParam } from "@/lib/useQuery";
import { useUI } from "@/lib/store/ui";
import { int, money, cn } from "@/lib/format";
import type { Product } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Badge, Callout, Card, ConfirmDialog, EmptyState, PageHeader, PageSkeleton, SectionTag, useSimulatedLoading } from "@/components/ui/primitives";
import { FilterChips, SearchInput, SortHeader, TableShell, Th, matches, tdClass, trClass, useSort } from "@/components/ui/Table";
import { ProductForm } from "@/components/features/products/ProductForm";
import { Select } from "@/components/ui/Field";
import { ProfitCell, ProfitLine } from "@/components/ui/Profit";
import { useCategories } from "@/lib/store/lists";
import { productProfitPercent, unitProfit } from "@/lib/profit";

type Filter = "todos" | "baixo" | "sem";

function StockCell({ p }: { p: Product }) {
  const level = stockLevel(p.stock);
  const pctValue = Math.min(100, (p.stock / 120) * 100);
  return (
    <div className="flex items-center gap-3">
      <span className="t-data w-[64px] text-[13px] text-ink">{int(p.stock)} un.</span>
      <span className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-indigo/[0.08] sm:block" aria-hidden>
        <motion.span
          className="block h-full rounded-full"
          style={{ background: level === "ok" ? "#5F63F2" : level === "baixo" ? "#F5C451" : "#FF6B7A" }}
          initial={{ width: 0 }}
          animate={{ width: `${Math.max(level === "sem" ? 0 : 6, pctValue)}%` }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        />
      </span>
      {level === "baixo" && <Badge tone="aviso">Estoque baixo</Badge>}
      {level === "sem" && <Badge tone="erro">Sem estoque</Badge>}
    </div>
  );
}

function ProductsInner() {
  const loading = useSimulatedLoading();
  const products = useProducts();
  const [novo, clearNovo] = useQueryParam("novo");
  const [qParam] = useQueryParam("q");
  const [filtroParam] = useQueryParam("filtro");
  const [q, setQ] = useState(qParam ?? "");
  const [filter, setFilter] = useState<Filter>(filtroParam === "baixo" || filtroParam === "sem" ? filtroParam : "todos");
  const [cat, setCat] = useState("");
  // "Ver produtos" nos avisos de estoque troca o filtro mesmo com a página já aberta
  useEffect(() => {
    if (filtroParam === "baixo" || filtroParam === "sem") setFilter(filtroParam);
  }, [filtroParam]);
  const categories = useCategories();
  const catOptions = useMemo(() => [...new Set([...categories, ...products.map((p) => p.category)])], [categories, products]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [toDelete, setToDelete] = useState<Product | null>(null);
  const dismissed = useUI((s) => s.dismissedTips);
  const dismissTip = useUI((s) => s.dismissTip);

  useEffect(() => {
    if (novo) {
      setEditing(null);
      setFormOpen(true);
      clearNovo();
    }
  }, [novo, clearNovo]);

  const counts = useMemo(
    () => ({ todos: products.length, baixo: products.filter((p) => p.stock > 0 && p.stock <= LOW_STOCK).length, sem: products.filter((p) => p.stock === 0).length }),
    [products],
  );
  const filtered = useMemo(
    () =>
      products.filter(
        (p) =>
          matches(q, p.name, p.category) &&
          (!cat || p.category === cat) &&
          (filter === "todos" || (filter === "baixo" ? p.stock > 0 && p.stock <= LOW_STOCK : p.stock === 0)),
      ),
    [products, q, filter, cat],
  );
  const { sorted, key, dir, toggle } = useSort(filtered, "name", {
    name: (p) => p.name,
    category: (p) => p.category,
    cost: (p) => p.cost,
    price: (p) => p.price,
    profit: (p) => unitProfit(p.price, p.cost),
    stock: (p) => p.stock,
  });

  const lowest = products.filter((p) => p.stock > 0 && p.stock <= LOW_STOCK).sort((a, b) => a.stock - b.stock)[0];
  const tipId = lowest ? `prod-low-${lowest.id}-${lowest.stock}` : "";

  if (loading) return <PageSkeleton />;

  const remove = (p: Product) => {
    const snap = productsApi.remove(p.id);
    toast("Produto excluído", { description: p.name, action: { label: "Desfazer", onClick: () => productsApi.restore(snap) } });
  };

  const actions = (p: Product) => (
    <div className="flex justify-end gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Editar ${p.name}`}
        onClick={() => {
          setEditing(p);
          setFormOpen(true);
        }}
      >
        <Pencil className="h-4 w-4" strokeWidth={1.75} />
      </Button>
      <Button variant="ghost" size="icon-sm" aria-label={`Excluir ${p.name}`} onClick={() => setToDelete(p)} className="hover:text-erro-ink">
        <Trash2 className="h-4 w-4" strokeWidth={1.75} />
      </Button>
    </div>
  );

  return (
    <motion.div initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05 } } }} className="space-y-5">
      <PageHeader
        tag={<SectionTag n={6}>Produtos</SectionTag>}
        first="Meus produtos."
        second="Preço e estoque sempre em dia."
        actions={
          <Button
            variant="primary"
            icon={<Plus className="h-4 w-4" strokeWidth={2} />}
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            Novo produto
          </Button>
        }
      />

      <AnimatePresence>
        {lowest && !dismissed.includes(tipId) && (
          <Callout
            tone="info"
            title={`Faltam ${int(lowest.stock)} un. de ${lowest.name}.`}
            onDismiss={() => dismissTip(tipId)}
            action={
              <Button size="sm" variant="secondary" href="/compras?nova=1">
                Registrar compra
              </Button>
            }
          >
            Quer registrar uma compra para repor antes que acabe?
          </Callout>
        )}
      </AnimatePresence>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <SearchInput value={q} onChange={setQ} placeholder="Buscar produto ou categoria" />
            <div className="sm:w-[240px]">
              <Select aria-label="Filtrar por categoria" value={cat} onChange={(e) => setCat(e.target.value)}>
                <option value="">Todas as categorias</option>
                {catOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <FilterChips
            label="Filtrar por estoque"
            value={filter}
            onChange={setFilter}
            items={[
              { value: "todos", label: "Todos", count: counts.todos },
              { value: "baixo", label: "Estoque baixo", count: counts.baixo },
              { value: "sem", label: "Sem estoque", count: counts.sem },
            ]}
          />
        </div>

        {products.length === 0 ? (
          <EmptyState
            illustration="box"
            title="Nenhum produto ainda"
            description="Cadastre o primeiro em 20 segundos: nome, preço de compra, preço de venda e estoque. O lucro aparece na hora."
            action={
              <Button variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => setFormOpen(true)}>
                Cadastrar produto
              </Button>
            }
          />
        ) : sorted.length === 0 ? (
          <EmptyState illustration="search" title="Nada encontrado" description="Tente outro nome ou limpe os filtros." action={<Button variant="secondary" onClick={() => (setQ(""), setFilter("todos"), setCat(""))}>Limpar filtros</Button>} />
        ) : (
          <>
            {/* Desktop/tablet: tabela */}
            <div className="hidden md:block">
              <TableShell minWidth={900}>
                <thead>
                  <tr>
                    <SortHeader label="Produto" active={key === "name"} dir={dir} onClick={() => toggle("name")} className="pl-5" />
                    <SortHeader label="Categoria" active={key === "category"} dir={dir} onClick={() => toggle("category")} className="hidden 2xl:table-cell" />
                    <SortHeader label="Custo" active={key === "cost"} dir={dir} onClick={() => toggle("cost")} align="right" />
                    <SortHeader label="Valor unitário" active={key === "price"} dir={dir} onClick={() => toggle("price")} align="right" />
                    <SortHeader label="Lucro" active={key === "profit"} dir={dir} onClick={() => toggle("profit")} align="right" />
                    <SortHeader label="Estoque" active={key === "stock"} dir={dir} onClick={() => toggle("stock")} />
                    <Th align="right" className="pr-5">
                      <span className="sr-only">Ações</span>
                    </Th>
                  </tr>
                </thead>
                <tbody>
                  <AnimatePresence initial={false}>
                    {sorted.map((p) => (
                      <motion.tr key={p.id} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, x: -12 }} className={trClass}>
                        <td className={cn(tdClass, "pl-5")}>
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-ctl bg-lav-clara text-indigo">
                              <Package className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden />
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate text-ink">{p.name}</span>
                              <span className="t-caption block text-ink-soft 2xl:hidden">{p.category}</span>
                            </span>
                          </div>
                        </td>
                        <td className={cn(tdClass, "hidden whitespace-nowrap text-ink-soft 2xl:table-cell")}>{p.category}</td>
                        <td className={cn(tdClass, "t-data text-right text-[13px] text-ink-soft")}>{money(p.cost)}</td>
                        <td className={cn(tdClass, "t-data text-right text-[13px] text-ink")}>{money(p.price)}</td>
                        <td className={cn(tdClass, "text-right text-[13px]")}>
                          <ProfitCell profit={unitProfit(p.price, p.cost)} percent={productProfitPercent(p.price, p.cost)} />
                        </td>
                        <td className={tdClass}>
                          <StockCell p={p} />
                        </td>
                        <td className={cn(tdClass, "pr-5")}>{actions(p)}</td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </tbody>
              </TableShell>
            </div>
            {/* Mobile: cartões */}
            <ul className="divide-y divide-[var(--line-light)] border-t border-[var(--line-light)] md:hidden">
              <AnimatePresence initial={false}>
                {sorted.map((p) => (
                  <motion.li key={p.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="px-4 py-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-ink">{p.name}</p>
                        <p className="t-caption text-ink-soft">
                          {p.category} · custo <span className="t-data">{money(p.cost)}</span> · venda <span className="t-data">{money(p.price)}</span>
                        </p>
                        <ProfitLine profit={unitProfit(p.price, p.cost)} percent={productProfitPercent(p.price, p.cost)} label="Lucro/un." className="text-[12px]" />
                      </div>
                      {actions(p)}
                    </div>
                    <div className="mt-2">
                      <StockCell p={p} />
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </>
        )}
      </Card>

      <ProductForm open={formOpen} onClose={() => setFormOpen(false)} product={editing} />
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={() => toDelete && remove(toDelete)}
        title={`Excluir ${toDelete?.name ?? "produto"}?`}
        description="O produto sai da lista e não aparece mais para novas vendas."
        impact="As vendas que já usaram este produto continuam no histórico dos clientes."
        confirmLabel="Excluir produto"
      />
    </motion.div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProductsInner />
    </Suspense>
  );
}
