"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, ImagePlus, TrendingUp, X } from "lucide-react";
import { toast } from "sonner";
import { PRODUCT_KINDS, UNITS, formatQuantity, productSchema, stockProfitPotential, unitAllowsFraction, type ProductValues, profitOf } from "@evo/core";
import { useCategories, useModules, usePermissions, useRecipes, useSaveProduct, useUploadProductPhoto, type Product } from "@evo/data";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/Field";
import { SupplierPrices } from "@/components/features/products/SupplierPrices";
import { CentsInput } from "@/components/ui/CentsInput";
import { CreatableSelect } from "@/components/ui/CreatableSelect";
import { CountUp, Tabs } from "@/components/ui/primitives";
import { profitPct } from "@/components/ui/Profit";
import { errorText } from "@/components/ui/LoadError";
import { brl, cn } from "@/lib/format";

const EMPTY: ProductValues = {
  kind: "product",
  name: "",
  sku: "",
  barcode: "",
  categoryName: "",
  unit: "un",
  priceCents: 0,
  costCents: 0,
  minStock: 0,
  initialStock: 0,
  trackStock: true,
  description: "",
};

/** Lucro enquanto a pessoa digita os preços (só para quem vê custo). */
function LiveProfit({ cost, price, stock, unit }: { cost: number; price: number; stock: number; unit: string }) {
  const ready = cost > 0 && price > 0;
  const { profitCents, percent } = profitOf(price, cost);
  const loss = ready && profitCents <= 0;
  const potential = stockProfitPotential(stock, price, cost);
  return (
    <div
      aria-live="polite"
      className={cn("rounded-ctl border p-4 transition-colors sm:col-span-2", !ready ? "border-[var(--line-light)] bg-lav-clara/50" : loss ? "border-erro/40 bg-[#FFF1F3]" : "border-sucesso/50 bg-[#ECFBF4]")}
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
              <CountUp value={profitCents} format={brl} duration={0.35} /> · <CountUp value={percent} format={profitPct} duration={0.35} />
            </p>
          </div>
          {stock > 0 && (
            <div>
              <p className="t-caption text-ink-soft">Lucro potencial do estoque ({formatQuantity(stock, unit)})</p>
              <p className={cn("t-data mt-0.5 text-[18px]", loss ? "text-erro-ink" : "text-sucesso-ink")}>
                <CountUp value={potential} format={brl} duration={0.35} />
              </p>
            </div>
          )}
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

export function ProductForm({
  open,
  onClose,
  product,
  defaultKind = "product",
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  product?: Product | null;
  defaultKind?: ProductValues["kind"];
  onSaved?: (id: string) => void;
}) {
  const { data: categories = [] } = useCategories();
  const { can } = usePermissions();
  const seeCost = can("see_costs");
  const { has } = useModules();
  const { data: recipes } = useRecipes();
  const hasRecipe = !!product && !!recipes?.get(product.id)?.length;
  const save = useSaveProduct();
  const upload = useUploadProductPhoto();
  const [photo, setPhoto] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProductValues>({ resolver: zodResolver(productSchema), defaultValues: EMPTY });

  useEffect(() => {
    if (!open) return;
    setPhoto(product?.photoUrl ?? null);
    reset(
      product
        ? {
            kind: product.kind,
            name: product.name,
            sku: product.sku ?? "",
            barcode: product.barcode ?? "",
            categoryName: product.categoryName,
            unit: product.unit,
            priceCents: product.priceCents,
            costCents: product.costCents ?? 0,
            minStock: product.minStock,
            initialStock: 0,
            trackStock: product.trackStock,
            description: product.description ?? "",
          }
        : { ...EMPTY, kind: defaultKind, trackStock: defaultKind !== "service" },
    );
  }, [open, product, reset, defaultKind]);

  const [kind, cost, price, initialStock, unit, trackStock] = useWatch({
    control,
    name: ["kind", "costCents", "priceCents", "initialStock", "unit", "trackStock"],
  });
  const catOptions = useMemo(() => categories.filter((c) => c.kind === kind && c.active).map((c) => c.name), [categories, kind]);
  const step = unitAllowsFraction(unit) ? "0.001" : "1";

  const onPhoto = async (f: File | undefined) => {
    if (!f) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(f.type) || f.size > 5 * 1024 * 1024) {
      toast.error("Use uma foto JPG, PNG ou WEBP de até 5 MB.");
      return;
    }
    try {
      const url = await upload.mutateAsync({ body: f, contentType: f.type as "image/jpeg" });
      setPhoto(url);
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  const kindLabel = PRODUCT_KINDS.find((k) => k.value === kind)?.label.toLowerCase() ?? "produto";

  const onSubmit = async (v: ProductValues) => {
    try {
      const id = await save.mutateAsync({
        id: product?.id,
        values: v,
        photoUrl: photo,
        withCost: seeCost && !hasRecipe,
      });
      toast.success(`${kindLabel.charAt(0).toUpperCase()}${kindLabel.slice(1)} ${product ? "salvo" : "cadastrado"}`, { description: v.name });
      onSaved?.(id);
      onClose();
    } catch (e) {
      toast.error(errorText(e));
    }
  };


  return (
    <Modal
      open={open}
      onClose={onClose}
      title={product ? `Editar ${kindLabel}` : "Novo cadastro"}
      description={product ? undefined : "Produto você vende, insumo você usa para produzir, serviço não tem estoque."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" type="submit" form="product-form" loading={isSubmitting}>
            {product ? "Salvar" : `Cadastrar ${kindLabel}`}
          </Button>
        </>
      }
    >
      <form id="product-form" onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        {!product && (
          <Controller
            control={control}
            name="kind"
            render={({ field }) => <Tabs id="produto-tipo" className="sm:col-span-2" value={field.value} onChange={(v) => field.onChange(v)} items={PRODUCT_KINDS.map((k) => ({ value: k.value, label: k.label }))} />}
          />
        )}
        <Field label="Nome" htmlFor="p-name" error={errors.name?.message} className="sm:col-span-2">
          <Input id="p-name" data-autofocus placeholder={kind === "service" ? "Ex.: Estampa personalizada" : "Ex.: Camiseta básica"} invalid={!!errors.name} {...register("name")} />
        </Field>
        <Field label="Categoria" htmlFor="p-cat" error={errors.categoryName?.message} optional>
          <Controller
            control={control}
            name="categoryName"
            render={({ field }) => (
              <CreatableSelect
                key={`${open}-${product?.id ?? "novo"}-${kind}`}
                id="p-cat"
                value={field.value}
                onChange={field.onChange}
                options={catOptions}
                placeholder="Sem categoria"
                writeLabel="Nome da nova categoria"
                writePlaceholder="Ex.: Roupas"
              />
            )}
          />
        </Field>
        <Field label="Unidade" htmlFor="p-unit">
          <Select id="p-unit" {...register("unit")}>
            {UNITS.map((u) => (
              <option key={u.value} value={u.value}>
                {u.label} ({u.short})
              </option>
            ))}
          </Select>
        </Field>
        {seeCost && (
          <Field label="Preço de compra (custo)" htmlFor="p-cost" error={errors.costCents?.message} hint={hasRecipe ? "Calculado pela ficha técnica" : "Quanto você paga por unidade"} optional>
            <Controller control={control} name="costCents" render={({ field }) => <CentsInput id="p-cost" value={field.value} onChange={field.onChange} invalid={!!errors.costCents} disabled={hasRecipe} />} />
          </Field>
        )}
        {kind !== "supply" && (
          <Field label="Preço de venda (valor unitário)" htmlFor="p-price" error={errors.priceCents?.message} hint="Quanto você cobra por unidade">
            <Controller control={control} name="priceCents" render={({ field }) => <CentsInput id="p-price" value={field.value} onChange={field.onChange} invalid={!!errors.priceCents} />} />
          </Field>
        )}
        {seeCost && kind !== "supply" && <LiveProfit cost={cost} price={price} stock={product ? product.stock : initialStock} unit={unit} />}

        {kind !== "service" && (
          <div className="sm:col-span-2">
            <Controller control={control} name="trackStock" render={({ field }) => <Checkbox checked={field.value} onChange={field.onChange} label="Controlar estoque deste item" />} />
          </div>
        )}
        {kind !== "service" && trackStock && (
          <>
            {!product && (
              <Field label="Quantidade em estoque hoje" htmlFor="p-stock" error={errors.initialStock?.message} optional>
                <Input id="p-stock" type="number" inputMode="decimal" min={0} step={step} className="t-data" invalid={!!errors.initialStock} {...register("initialStock", { valueAsNumber: true })} />
              </Field>
            )}
            <Field label="Avisar quando chegar a" htmlFor="p-min" error={errors.minStock?.message} hint="Entra em “Está acabando”" optional>
              <Input id="p-min" type="number" inputMode="decimal" min={0} step={step} className="t-data" invalid={!!errors.minStock} {...register("minStock", { valueAsNumber: true })} />
            </Field>
          </>
        )}
        <Field label="Código" htmlFor="p-sku" error={errors.sku?.message} hint="O código que você usa na loja" optional>
          <Input id="p-sku" placeholder="Ex.: CAM-P-AZ" {...register("sku")} />
        </Field>
        <Field label="Código de barras" htmlFor="p-barcode" error={errors.barcode?.message} hint="Bipe com o leitor ou digite" optional>
          <Input id="p-barcode" inputMode="numeric" placeholder="Ex.: 7891000100103" {...register("barcode")} />
        </Field>
        <Field label="Foto" htmlFor="p-photo" optional>
          <div className="flex items-center gap-3">
            {photo ? (
              <span className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo} alt="" className="h-12 w-12 rounded-ctl object-cover" />
                <button type="button" onClick={() => setPhoto(null)} aria-label="Tirar a foto" className="absolute -right-2 -top-2 rounded-full bg-white p-0.5 shadow">
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ) : null}
            <input ref={fileRef} id="p-photo" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => void onPhoto(e.target.files?.[0])} />
            <Button variant="secondary" size="sm" loading={upload.isPending} icon={<ImagePlus className="h-4 w-4" strokeWidth={1.75} />} onClick={() => fileRef.current?.click()}>
              {photo ? "Trocar foto" : "Enviar foto"}
            </Button>
          </div>
        </Field>
        <Field label="Descrição" htmlFor="p-desc" error={errors.description?.message} className="sm:col-span-2" optional>
          <Textarea id="p-desc" rows={2} {...register("description")} />
        </Field>
      </form>
      {product && seeCost && has("purchases") && <SupplierPrices productId={product.id} />}
    </Modal>
  );
}
