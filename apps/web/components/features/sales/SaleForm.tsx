"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Plus, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Checkbox, Field, Input } from "@/components/ui/Field";
import { Combobox } from "@/components/ui/Combobox";
import { MoneyInput } from "@/components/ui/MoneyInput";
import { CountUp } from "@/components/ui/primitives";
import { CustomerForm } from "@/components/features/customers/CustomerForm";
import { useCustomers } from "@/lib/store/customers";
import { useProducts } from "@/lib/store/products";
import { salesApi, StockError } from "@/lib/store/sales";
import { int, money, uid, cn } from "@/lib/format";
import { sumProfit } from "@/lib/profit";
import { ProfitLine } from "@/components/ui/Profit";
import { notifyStockAfterSale } from "@/lib/stockAlerts";

interface Line {
  key: string;
  productId: string;
  qty: number;
  unitPrice: number;
}
const newLine = (): Line => ({ key: uid("l"), productId: "", qty: 1, unitPrice: 0 });

export function SaleForm({ open, onClose, initialCustomerId }: { open: boolean; onClose: () => void; initialCustomerId?: string | null }) {
  const router = useRouter();
  const customers = useCustomers();
  const products = useProducts();
  const [customerId, setCustomerId] = useState("");
  const [lines, setLines] = useState<Line[]>([newLine()]);
  const [received, setReceived] = useState(true);
  const [errors, setErrors] = useState<{ customer?: string; lines?: string; stock?: string }>({});
  const [saving, setSaving] = useState(false);
  const [newCustomer, setNewCustomer] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCustomerId(initialCustomerId && customers.some((c) => c.id === initialCustomerId) ? initialCustomerId : "");
    setLines([newLine()]);
    setReceived(true);
    setErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialCustomerId]);

  const total = useMemo(() => lines.reduce((s, l) => s + (l.qty || 0) * l.unitPrice, 0), [lines]);
  // lucro ao vivo com o custo atual de cada produto (é o custo que a venda vai gravar)
  const lineProfit = (l: Line) => {
    const p = products.find((x) => x.id === l.productId);
    return p ? sumProfit([{ qty: l.qty || 0, unitPrice: l.unitPrice, unitCost: p.cost }]) : null;
  };
  const totalProfit = useMemo(
    () =>
      sumProfit(
        lines.flatMap((l) => {
          const p = products.find((x) => x.id === l.productId);
          return p ? [{ qty: l.qty || 0, unitPrice: l.unitPrice, unitCost: p.cost }] : [];
        }),
      ),
    [lines, products],
  );
  const hasItems = lines.some((l) => l.productId);

  // estoque pedido por produto, somando linhas repetidas
  const requested = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of lines) if (l.productId) m.set(l.productId, (m.get(l.productId) ?? 0) + (l.qty || 0));
    return m;
  }, [lines]);

  const update = (key: string, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const productOptions = products.map((p) => ({
    value: p.id,
    label: p.name,
    hint: (
      <span className="t-data">
        {money(p.price)} · {p.stock === 0 ? "sem estoque" : `${int(p.stock)} un.`}
      </span>
    ),
    keywords: p.category,
    disabled: p.stock === 0,
  }));

  const submit = async () => {
    const e: typeof errors = {};
    if (!customerId) e.customer = "Escolha o cliente da venda";
    const valid = lines.filter((l) => l.productId && l.qty > 0);
    if (!valid.length) e.lines = "Adicione pelo menos um produto com quantidade";
    else if (lines.some((l) => l.productId && (!l.qty || l.qty < 1))) e.lines = "A quantidade precisa ser 1 ou mais";
    else if (valid.some((l) => l.unitPrice <= 0)) e.lines = "Confira o preço: precisa ser maior que zero";
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    await new Promise((r) => setTimeout(r, 450));
    try {
      const sale = salesApi.create({
        customerId,
        status: received ? "recebida" : "a-receber",
        items: valid.map((l) => ({ productId: l.productId, name: products.find((p) => p.id === l.productId)!.name, qty: Math.round(l.qty), unitPrice: l.unitPrice })),
      });
      const c = customers.find((x) => x.id === customerId);
      toast.success("Venda registrada", {
        description: `${money(sale.total)} para ${c?.name ?? "cliente"}. Estoque atualizado.`,
        action: { label: "Ver cliente", onClick: () => router.push(`/clientes/${customerId}`) },
      });
      notifyStockAfterSale(sale.items.map((i) => i.productId), (href) => router.push(href));
      onClose();
    } catch (err) {
      setErrors({ stock: err instanceof StockError ? err.message : "Não deu para registrar agora. Tente de novo." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        size="lg"
        title="Registrar venda"
        description="O estoque baixa sozinho e o preço fica no histórico do cliente."
        footer={
          <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Checkbox checked={received} onChange={setReceived} label="Já recebi o pagamento" />
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button variant="secondary" onClick={onClose}>
                Cancelar
              </Button>
              <Button variant="primary" onClick={submit} loading={saving}>
                Registrar venda
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-5">
          <Field label="Cliente" htmlFor="sale-customer" error={errors.customer}>
            <Combobox
              id="sale-customer"
              value={customerId}
              onChange={(v) => (setCustomerId(v), setErrors((e) => ({ ...e, customer: undefined })))}
              options={customers.map((c) => ({ value: c.id, label: c.name, hint: [c.phone, c.city].filter(Boolean).join(" · "), keywords: `${c.cpf} ${c.cnpj} ${c.email}` }))}
              placeholder="Escolha o cliente"
              searchPlaceholder="Buscar por nome, telefone ou documento"
              emptyText="Nenhum cliente com esse nome."
              invalid={!!errors.customer}
              footer={
                <button type="button" onClick={() => setNewCustomer(true)} className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2 text-[14px] text-indigo hover:bg-lav-clara">
                  <UserPlus className="h-4 w-4" strokeWidth={1.75} /> Cadastrar cliente novo
                </button>
              }
            />
          </Field>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[14px] font-medium text-ink">Produtos</p>
              <p className="t-caption text-ink-soft">Preço vem do cadastro e pode ser mudado</p>
            </div>
            <div className="hidden grid-cols-[minmax(0,1fr)_96px_140px_110px_36px] gap-2 px-1 pb-1.5 text-[12px] text-ink-soft sm:grid">
              <span>Produto</span>
              <span>Qtd.</span>
              <span>Preço unit.</span>
              <span className="text-right">Subtotal</span>
              <span />
            </div>
            <ul className="space-y-2.5">
              <AnimatePresence initial={false}>
                {lines.map((l, idx) => {
                  const p = products.find((x) => x.id === l.productId);
                  const short = p && (requested.get(p.id) ?? 0) > p.stock;
                  const lp = lineProfit(l);
                  const belowCost = !!p && l.unitPrice > 0 && l.unitPrice <= p.cost;
                  return (
                    <motion.li
                      key={l.key}
                      layout
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, height: 0 }}
                      className="rounded-[14px] border border-[var(--line-light)] p-2.5 sm:border-0 sm:p-0"
                    >
                      <div className="grid grid-cols-[1fr_1fr] gap-2 sm:grid-cols-[minmax(0,1fr)_96px_140px_110px_36px] sm:items-center">
                        <div className="col-span-2 sm:col-span-1">
                          <Combobox
                            aria-label={`Produto da linha ${idx + 1}`}
                            value={l.productId}
                            onChange={(v) => {
                              const prod = products.find((x) => x.id === v);
                              update(l.key, { productId: v, unitPrice: prod?.price ?? 0 });
                            }}
                            options={productOptions}
                            placeholder="Escolha o produto"
                            searchPlaceholder="Buscar produto"
                            emptyText="Nenhum produto com esse nome."
                          />
                        </div>
                        <Input
                          aria-label={`Quantidade da linha ${idx + 1}`}
                          type="number"
                          inputMode="numeric"
                          min={1}
                          step={1}
                          value={Number.isNaN(l.qty) ? "" : l.qty}
                          onChange={(e) => update(l.key, { qty: e.target.valueAsNumber })}
                          invalid={!!short}
                          className="t-data"
                        />
                        <MoneyInput aria-label={`Preço unitário da linha ${idx + 1}`} value={l.unitPrice} onChange={(v) => update(l.key, { unitPrice: v })} />
                        <span className="t-data flex items-center text-[14px] text-ink sm:justify-end">{money((l.qty || 0) * l.unitPrice)}</span>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="justify-self-end hover:text-erro-ink"
                          aria-label={`Remover linha ${idx + 1}`}
                          disabled={lines.length === 1}
                          onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                        </Button>
                      </div>
                      {p && (
                        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 px-1">
                          <p className={cn("t-caption", short ? "text-erro-ink" : "text-ink-soft")}>
                            {short ? `Restam ${int(p.stock)} un. de ${p.name}` : `Em estoque: ${int(p.stock)} un. · custo ${money(p.cost)}`}
                          </p>
                          {lp && (
                            <span className="flex items-center gap-2 text-[12px]">
                              {belowCost && <span className="font-medium text-erro-ink">Vendendo abaixo do custo</span>}
                              <ProfitLine profit={lp.profit} percent={lp.percent} />
                            </span>
                          )}
                        </div>
                      )}
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
            <Button variant="ghost" size="sm" className="mt-2" icon={<Plus className="h-4 w-4" strokeWidth={1.75} />} onClick={() => setLines((ls) => [...ls, newLine()])}>
              Adicionar produto
            </Button>
            {errors.lines && (
              <p role="alert" className="t-caption animate-shake mt-1 text-erro-ink">
                {errors.lines}
              </p>
            )}
          </div>

          <AnimatePresence>
            {errors.stock && (
              <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} role="alert" className="animate-shake flex items-start gap-3 rounded-[14px] border border-erro/40 bg-erro/[0.08] px-4 py-3 text-[14px] text-ink">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-erro-ink" strokeWidth={1.75} aria-hidden />
                {errors.stock}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex items-center justify-between gap-4 rounded-[14px] bg-lav-clara px-4 py-3.5">
            <span className="text-[15px] text-ink-soft">Total da venda</span>
            <span className="flex flex-col items-end">
              <motion.span key={Math.round(total * 100)} initial={{ scale: 1.04 }} animate={{ scale: 1 }} className="t-data text-[22px] font-medium text-ink">
                <CountUp value={total} format={money} duration={0.4} />
              </motion.span>
              {hasItems && <ProfitLine profit={totalProfit.profit} percent={totalProfit.percent} label="Lucro total" className="text-[13px]" />}
            </span>
          </div>
        </div>
      </Modal>
      <CustomerForm open={newCustomer} onClose={() => setNewCustomer(false)} onSaved={(c) => setCustomerId(c.id)} />
    </>
  );
}
