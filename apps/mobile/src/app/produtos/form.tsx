import { UNITS, kindLabel, productSchema, profitOf, unitAllowsFraction, formatBRL, type ProductKind, type ProductValues } from '@evo/core';
import { useModules, usePermissions, useProducts, useRecipes, useSaveProduct, useSetProductActive } from '@evo/data';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';

import { useDescartar } from '@/lib/descartar';
import { voltar } from '@/lib/voltar';
import { Page } from '@/ui/casca/Page';
import { PrecoPorFornecedor } from '@/ui/produtos/PrecoPorFornecedor';
import { Aviso, Botao, Campo, CampoMoeda, Card, Chip, Interruptor, Skeleton, Texto } from '@/ui/evo';

const num = (t: string) => {
  const n = Number(t.replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

export default function FormProduto() {
  const { id, tipo } = useLocalSearchParams<{ id?: string; tipo?: ProductKind }>();
  const router = useRouter();
  const { data: produtos, isLoading } = useProducts();
  const { can } = usePermissions();
  const verCusto = can('see_costs');
  const { has } = useModules();
  const { data: fichas } = useRecipes();
  const salvar = useSaveProduct();
  const ativar = useSetProductActive();
  const [erro, setErro] = useState<string | null>(null);
  const p = id ? produtos?.find((x) => x.id === id) : undefined;
  const temFicha = !!p && !!fichas?.get(p.id)?.length;
  const kind: ProductKind = p?.kind ?? (tipo === 'supply' || tipo === 'service' ? tipo : 'product');

  const {
    control,
    handleSubmit,
    setFocus,
    formState: { errors, isDirty },
  } = useForm<ProductValues>({
    resolver: zodResolver(productSchema),
    values: p
      ? {
          kind: p.kind,
          name: p.name,
          sku: p.sku ?? '',
          categoryName: p.categoryName,
          unit: p.unit as ProductValues['unit'],
          priceCents: p.priceCents,
          costCents: p.costCents ?? 0,
          minStock: p.minStock,
          initialStock: 0,
          trackStock: p.trackStock,
          description: p.description ?? '',
        }
      : {
          kind,
          name: '',
          sku: '',
          categoryName: '',
          unit: 'un',
          priceCents: 0,
          costCents: 0,
          minStock: 0,
          initialStock: 0,
          trackStock: kind !== 'service',
          description: '',
        },
  });
  const [preco, custo, unidade, controla] = useWatch({ control, name: ['priceCents', 'costCents', 'unit', 'trackStock'] });
  // Voltar com algo digitado pergunta antes de descartar (D10).
  const liberar = useDescartar(isDirty);
  /** "Próximo" do teclado leva ao campo de texto seguinte (os chips de unidade e os interruptores ficam fora). */
  const proximo = (campo: 'categoryName' | 'minStock' | 'sku' | 'description') => ({ returnKeyType: 'next' as const, submitBehavior: 'submit' as const, onSubmitEditing: () => setFocus(campo) });

  if (id && isLoading)
    return (
      <Page titulo="Editar" voltar semIcones>
        <Skeleton className="h-48 rounded-card" />
      </Page>
    );

  const enviar = async (v: ProductValues) => {
    setErro(null);
    try {
      await salvar.mutateAsync({ id, values: { ...v, trackStock: v.kind === 'service' ? false : v.trackStock }, withCost: verCusto && !temFicha });
      liberar();
      voltar(router, '/produtos');
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não deu para salvar.');
    }
  };
  const lucro = profitOf(preco ?? 0, custo ?? 0);

  return (
    <Page
      titulo={p ? 'Editar' : `Novo ${kindLabel(kind).toLowerCase()}`}
      voltar
      semIcones
      rodape={
        <View className="gap-2 pb-3">
          {erro ? <Aviso tom="erro" texto={erro} /> : null}
          {/* Erro de validação: o foco vai para o primeiro campo errado e o aviso fica sempre à vista aqui no rodapé. */}
          <Botao titulo={p ? 'Salvar' : `Cadastrar ${kindLabel(kind).toLowerCase()}`} cheio tamanho="lg" onPress={handleSubmit(enviar, () => setErro('Confira os campos marcados em vermelho.'))} carregando={salvar.isPending} />
        </View>
      }>
      <View className="gap-4">
        <Controller control={control} name="name" render={({ field }) => <Campo ref={field.ref} rotulo="Nome" value={field.value} onChangeText={field.onChange} erro={errors.name?.message} autoFocus={!p} {...proximo('categoryName')} />} />
        <Controller
          control={control}
          name="categoryName"
          render={({ field }) => <Campo ref={field.ref} rotulo="Categoria (opcional)" value={field.value} onChangeText={field.onChange} erro={errors.categoryName?.message} placeholder="Ex.: Camisetas (se não existir, é criada)" returnKeyType="done" />}
        />
        <View className="gap-1.5">
          <Texto v="corpo" peso={500} style={{ fontSize: 14, lineHeight: 20 }}>
            Unidade
          </Texto>
          <Controller
            control={control}
            name="unit"
            render={({ field }) => (
              <View className="flex-row flex-wrap gap-2">
                {UNITS.map((u) => (
                  <Chip key={u.value} rotulo={u.short} ativo={field.value === u.value} onPress={() => field.onChange(u.value)} />
                ))}
              </View>
            )}
          />
        </View>
        {verCusto && temFicha ? (
          <Card className="gap-1">
            <Texto v="legenda" cor="inkSoft">
              Custo pela ficha técnica
            </Texto>
            <Texto v="h4">{formatBRL(custo ?? 0)}</Texto>
            <Texto v="legenda" cor="inkSoft">
              A ficha técnica é editada na web.
            </Texto>
          </Card>
        ) : verCusto ? (
          <Controller control={control} name="costCents" render={({ field }) => <CampoMoeda ref={field.ref} rotulo="Custo (quanto você paga)" valor={field.value} onChange={field.onChange} erro={errors.costCents?.message} />} />
        ) : null}
        {kind !== 'supply' ? (
          <Controller control={control} name="priceCents" render={({ field }) => <CampoMoeda ref={field.ref} rotulo="Preço de venda" valor={field.value} onChange={field.onChange} erro={errors.priceCents?.message} />} />
        ) : null}
        {verCusto && kind !== 'supply' && (preco ?? 0) > 0 ? (
          <Aviso tom={lucro.profitCents < 0 ? 'erro' : 'sucesso'} texto={`Lucro por unidade: ${formatBRL(lucro.profitCents)} (${lucro.percent.toFixed(0)}%)`} />
        ) : null}
        {kind !== 'service' ? (
          <Controller control={control} name="trackStock" render={({ field }) => <Interruptor rotulo="Controlar estoque deste item" valor={field.value} onChange={field.onChange} />} />
        ) : null}
        {kind !== 'service' && controla ? (
          <>
            {!p ? (
              <Controller
                control={control}
                name="initialStock"
                render={({ field }) => (
                  <Campo ref={field.ref}
                    rotulo="Quantidade em estoque hoje"
                    keyboardType={unitAllowsFraction(unidade ?? 'un') ? 'decimal-pad' : 'number-pad'}
                    value={field.value ? String(field.value) : ''}
                    onChangeText={(t) => field.onChange(num(t))}
                    erro={errors.initialStock?.message}
                    placeholder="0"
                    {...proximo('minStock')}
                  />
                )}
              />
            ) : null}
            <Controller
              control={control}
              name="minStock"
              render={({ field }) => (
                <Campo ref={field.ref}
                  rotulo="Avisar quando chegar a"
                  keyboardType="decimal-pad"
                  value={field.value ? String(field.value) : ''}
                  onChangeText={(t) => field.onChange(num(t))}
                  erro={errors.minStock?.message}
                  placeholder="0"
                  {...proximo('sku')}
                />
              )}
            />
          </>
        ) : null}
        <Controller control={control} name="sku" render={({ field }) => <Campo ref={field.ref} rotulo="Código (opcional)" value={field.value} onChangeText={field.onChange} erro={errors.sku?.message} autoCapitalize="characters" {...proximo('description')} />} />
        <Controller control={control} name="description" render={({ field }) => <Campo ref={field.ref} rotulo="Descrição (opcional)" value={field.value} onChangeText={field.onChange} multiline erro={errors.description?.message} />} />
        {p && verCusto && has('purchases') ? <PrecoPorFornecedor produtoId={p.id} /> : null}
        {p ? (
          <Botao
            titulo={p.active ? 'Inativar (sai das vendas, o histórico fica)' : 'Reativar'}
            variante="fantasma"
            cheio
            carregando={ativar.isPending}
            onPress={() => void ativar.mutateAsync({ id: p.id, active: !p.active }).then(() => (liberar(), voltar(router, '/produtos')), (e: Error) => setErro(e.message))}
          />
        ) : null}
      </View>
    </Page>
  );
}
