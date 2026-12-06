"use client";

import { useEffect } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { MoneyInput } from "@/components/ui/MoneyInput";
import { CreatableSelect } from "@/components/ui/CreatableSelect";
import { CountUp } from "@/components/ui/primitives";
import { profitPct } from "@/components/ui/Profit";
import { productSchema, type ProductValues } from "@/lib/validators";
import { productsApi } from "@/lib/store/products";
import { useCategories } from "@/lib/store/lists";
import { productProfitPercent, unitProfit } from "@/lib/profit";
import { cn, int, money } from "@/lib/format";
import type { Product } from "@/lib/types";

const EMPTY: ProductValues = { name: "", category: "Embalagens", cost: 0, price: 0, stock: 0 };

/** Bloco que mostra o lucro enquanto a pessoa digita os preços */
function LiveProfit({ cost, price, stock }: { cost: number; price: number; stock: number }) {
  const ready = cost > 0 && price > 0;
  const profit = unitProfit(price, cost);
  const percent = productProfitPercent(price, cost);
  const loss = ready && profit <= 0;
  const potential = Math.max(0, Number.isFinite(stock) ? stock : 0) * profit;
  return (
    <div
      aria-live="polite"
      className={cn(
        "rounded-ctl border p-4 transition-colors sm:col-span-2",
        !ready ? "border-[var(--line-light)] bg-lav-clara/50" : loss ? "border-erro/40 bg-[#FFF1F3]" : "border-sucesso/50 bg-[#ECFBF4]",
      )}
    >
      {!ready ? (
        <p className="flex items-center gap-2 text-[14px] text-ink-soft">
          <TrendingUp className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
          Digite o preço de compra e o de venda para ver o lucro.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="t-caption text-ink-soft">Lucro por unidade</p>
            <p className={cn("t-data mt-0.5 text-[18px]", loss ? "text-erro-ink" : "text-sucesso-ink")}>
              <CountUp value={profit} format={money} duration={0.35} /> · <CountUp value={percent} format={profitPct} duration={0.35} />
            </p>
          </div>
          <div>
            <p className="t-caption text-ink-soft">Lucro potencial do estoque{stock > 0 ? ` (${int(stock)} un.)` : ""}</p>
            <p className={cn("t-data mt-0.5 text-[18px]", loss ? "text-erro-ink" : "text-sucesso-ink")}>
              <CountUp value={potential} format={money} duration={0.35} />
            </p>
          </div>
          {loss && (
            <p className="flex items-center gap-1.5 text-[13px] font-medium text-erro-ink sm:col-span-2">
              <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
              Vendendo abaixo do custo. Confira o preço de venda.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function ProductForm({ open, onClose, product }: { open: boolean; onClose: () => void; product?: Product | null }) {
  const categories = useCategories();
  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProductValues>({ resolver: zodResolver(productSchema), defaultValues: EMPTY });

  useEffect(() => {
    if (open) reset(product ? { name: product.name, category: product.category, cost: product.cost, price: product.price, stock: product.stock } : EMPTY);
  }, [open, product, reset]);

  const [cost, price, stock, name, category] = useWatch({ control, name: ["cost", "price", "stock", "name", "category"] });
  const canSave = cost > 0 && price > 0 && Number.isInteger(stock) && stock >= 0 && name.trim().length >= 2 && category.trim().length > 0;

  const onSubmit = async (v: ProductValues) => {
    await new Promise((r) => setTimeout(r, 250));
    if (product) {
      productsApi.update(product.id, v);
      toast.success("Produto salvo");
    } else {
      productsApi.create(v);
      toast.success("Produto cadastrado", { description: v.name });
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={product ? "Editar produto" : "Novo produto"}
      description={product ? undefined : "Nome, preços e quanto você tem em estoque. O lucro aparece enquanto você digita."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" type="submit" form="product-form" loading={isSubmitting} disabled={!canSave}>
            {product ? "Salvar" : "Cadastrar produto"}
          </Button>
        </>
      }
    >
      <form id="product-form" onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="Nome do produto" htmlFor="p-name" error={errors.name?.message} className="sm:col-span-2">
          <Input id="p-name" data-autofocus placeholder="Ex.: Caixa de papelão M" invalid={!!errors.name} {...register("name")} />
        </Field>
        <Field label="Categoria" htmlFor="p-cat" error={errors.category?.message} className="sm:col-span-2">
          <Controller
            control={control}
            name="category"
            render={({ field }) => (
              <CreatableSelect
                key={`${open}-${product?.id ?? "novo"}`}
                id="p-cat"
                value={field.value}
                onChange={field.onChange}
                options={categories}
                invalid={!!errors.category}
                writeLabel="Nome da nova categoria"
                writePlaceholder="Ex.: Papelaria"
              />
            )}
          />
        </Field>
        <Field label="Preço de compra (custo)" htmlFor="p-cost" error={errors.cost?.message} hint="Quanto você paga por unidade">
          <Controller control={control} name="cost" render={({ field }) => <MoneyInput id="p-cost" value={field.value} onChange={field.onChange} invalid={!!errors.cost} />} />
        </Field>
        <Field label="Preço de venda (valor unitário)" htmlFor="p-price" error={errors.price?.message} hint="Quanto você cobra por unidade">
          <Controller control={control} name="price" render={({ field }) => <MoneyInput id="p-price" value={field.value} onChange={field.onChange} invalid={!!errors.price} />} />
        </Field>
        <LiveProfit cost={cost} price={price} stock={stock} />
        <Field label="Quantidade em estoque" htmlFor="p-stock" error={errors.stock?.message} hint="Em unidades" className="sm:col-span-2">
          <Input id="p-stock" type="number" inputMode="numeric" min={0} step={1} className="t-data" invalid={!!errors.stock} {...register("stock", { valueAsNumber: true })} />
        </Field>
      </form>
    </Modal>
  );
}
