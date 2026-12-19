import { formatBRL, formatQuantity, mascararTelefone, vocabLabel } from '@evo/core';
import { useCompany, useCustomers, useModules, usePermissions, usePlan, useProducts, useSuppliers, useVocab, useWritable } from '@evo/data';
import { useRouter } from 'expo-router';
import { ArrowLeft, ChevronRight, House, Lock, Package, Plus, Search, ShoppingBag, Truck, User, Users, X, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { rota } from '@/lib/ir';
import { menuVisivel } from '@/lib/menu';
import { voltar } from '@/lib/voltar';
import { useCasca } from '@/ui/casca/CascaContext';
import { Icone, Texto, colors } from '@/ui/evo';
import { familia } from '@/ui/evo/fontes';

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
interface Achado {
  chave: string;
  rotulo: string;
  dica?: string;
  icone: LucideIcon;
  travado?: boolean;
  abrir: () => void;
}

/** Busca em tela cheia: clientes, produtos, fornecedores, páginas e ações, conforme módulo, plano e perfil. */
export default function BuscaGlobal() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { has, modules } = useModules();
  const { active } = useCompany();
  const dono = active?.role === 'owner';
  const { can, canRoute, canScreen } = usePermissions();
  const plano = usePlan();
  const vocab = useVocab();
  const escreve = useWritable();
  const { liberar } = useCasca();
  const [q, setQ] = useState('');
  const clientes = useCustomers();
  const produtos = useProducts();
  const fornecedores = useSuppliers();

  const termo = norm(q.trim());
  const digitos = termo.replace(/\D/g, '');
  const tem = (s: string) => !termo || norm(s).includes(termo);
  // a busca sai da pilha: voltar da tela aberta cai onde a pessoa estava
  const ir = (r: string) => () => router.replace(rota(r));

  const paginas: Achado[] = [
    { rota: '/', rotulo: 'Início', icone: House, ver: true },
    { rota: '/vendas', rotulo: 'Vendas', icone: ShoppingBag, ver: has('sales') && canRoute('/vendas') },
    { rota: '/clientes', rotulo: 'Clientes', icone: Users, ver: has('customers') && canRoute('/clientes') },
  ]
    .filter((p) => p.ver)
    .map((p) => ({ chave: p.rota, rotulo: vocabLabel(p.rotulo, vocab), icone: p.icone, abrir: ir(p.rota) }));
  for (const i of menuVisivel({ modulos: modules, plano, dono, veCusto: can('see_costs'), podeRota: canRoute })) {
    const trava = i.trava;
    paginas.push({ chave: i.rota, rotulo: vocabLabel(i.rotulo, vocab), icone: i.icone, ...(trava ? { dica: `A partir do ${trava.plano}`, travado: true } : {}), abrir: trava ? () => liberar(trava.alvo) : ir(i.rota) });
  }
  const acoes: Achado[] = [
    { rota: '/vendas/nova', rotulo: 'Nova venda', ver: has('sales') && canScreen('sales', 'create') },
    { rota: '/clientes/form', rotulo: 'Novo cliente', ver: has('customers') && canScreen('customers', 'create') },
    { rota: '/produtos/form', rotulo: 'Novo produto', ver: has('products') && canScreen('products', 'create') },
    { rota: '/compras/nova', rotulo: 'Nova compra', ver: has('purchases') && canScreen('purchases', 'create') && can('see_costs') },
  ]
    .filter((a) => a.ver && escreve)
    .map((a) => ({ chave: a.rota, rotulo: a.rotulo, icone: Plus, abrir: ir(a.rota) }));

  const registros = !termo
    ? []
    : [
        {
          titulo: vocabLabel('Clientes', vocab),
          itens: (has('customers') && canRoute('/clientes') ? (clientes.data ?? []) : [])
            .filter((c) => c.active && (tem(`${c.name} ${c.email ?? ''}`) || (digitos.length > 2 && (c.phone ?? '').replace(/\D/g, '').includes(digitos))))
            .slice(0, 8)
            .map((c): Achado => ({ chave: c.id, rotulo: c.name, dica: c.phone ? mascararTelefone(c.phone) : 'Sem telefone', icone: User, abrir: ir(`/clientes/${c.id}`) })),
        },
        {
          titulo: 'Produtos',
          itens: (has('products') && canRoute('/produtos') ? (produtos.data ?? []) : [])
            .filter((p) => p.active && tem(`${p.name} ${p.categoryName} ${p.sku ?? ''} ${p.barcode ?? ''}`))
            .slice(0, 8)
            .map((p): Achado => ({ chave: p.id, rotulo: p.name, dica: [formatBRL(p.priceCents), ...(p.trackStock ? [`${formatQuantity(p.stock, p.unit)} em estoque`] : [])].join(' · '), icone: Package, abrir: ir(`/produtos/form?id=${p.id}`) })),
        },
        {
          titulo: 'Fornecedores',
          itens: (has('purchases') && canRoute('/fornecedores') ? (fornecedores.data ?? []) : [])
            .filter((f) => f.active && tem(f.name))
            .slice(0, 6)
            .map((f): Achado => ({ chave: f.id, rotulo: f.name, dica: f.phone ? mascararTelefone(f.phone) : 'Sem telefone', icone: Truck, abrir: ir(`/fornecedores?busca=${encodeURIComponent(f.name)}`) })),
        },
      ];
  const achadas = { titulo: 'Páginas', itens: paginas.filter((p) => tem(p.rotulo)) };
  const fazer = { titulo: 'Ações', itens: acoes.filter((a) => tem(a.rotulo)) };
  const grupos = (termo ? [...registros, achadas, fazer] : [fazer, achadas]).filter((g) => g.itens.length);

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.base, paddingTop: insets.top }}>
      <View className="flex-row items-center gap-1 px-2 py-2">
        <Pressable accessibilityRole="button" accessibilityLabel="Fechar busca" onPress={() => voltar(router, '/')} className="h-12 w-12 items-center justify-center rounded-full active:bg-surface-1">
          <Icone icone={ArrowLeft} cor="lavClara" />
        </Pressable>
        <View className="min-h-12 flex-1 flex-row items-center gap-2 rounded-[14px] border border-line bg-surface-1 pl-3.5 pr-1">
          <Icone icone={Search} tamanho={20} cor="lavSuave" />
          <TextInput
            autoFocus
            accessibilityLabel="Buscar"
            placeholder="Cliente, produto ou página"
            placeholderTextColor="rgba(184, 188, 224, 0.6)"
            selectionColor={colors.lavDeco}
            value={q}
            onChangeText={setQ}
            autoCorrect={false}
            returnKeyType="search"
            style={{ flex: 1, minWidth: 0, minHeight: 48, outlineWidth: 0, fontSize: 16, fontFamily: familia(400, false), color: colors.lavClara }}
          />
          {q ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Limpar busca" onPress={() => setQ('')} className="h-11 w-11 items-center justify-center">
              <Icone icone={X} tamanho={18} cor="lavSuave" />
            </Pressable>
          ) : null}
        </View>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24 }}>
        {grupos.length === 0 ? (
          <Texto v="legenda" cor="lavSuave" accessibilityRole="alert" className="py-12 text-center">
            Nada encontrado para “{q.trim()}”.
          </Texto>
        ) : null}
        {grupos.map((g) => (
          <View key={g.titulo} className="mt-4">
            <Texto v="tag" cor="lavSuave" accessibilityRole="header" className="mb-2" style={{ textTransform: 'uppercase' }}>
              {g.titulo}
            </Texto>
            <View className="overflow-hidden rounded-[18px] border border-line bg-surface-1">
              {g.itens.map((h, i) => (
                <Pressable key={h.chave} accessibilityRole="button" accessibilityLabel={h.dica ? `${h.rotulo}, ${h.dica}` : h.rotulo} onPress={h.abrir} className={`min-h-14 flex-row items-center gap-3 px-4 py-2.5 active:bg-surface-2 ${i ? 'border-t border-line' : ''}`}>
                  <View className="h-9 w-9 items-center justify-center rounded-[10px] bg-surface-2">
                    <Icone icone={h.icone} tamanho={20} cor="lavDeco" />
                  </View>
                  <View className="min-w-0 flex-1">
                    <Texto v="corpo" cor="lavClara" numberOfLines={1} style={{ fontSize: 15 }}>
                      {h.rotulo}
                    </Texto>
                    {h.dica ? (
                      <Texto v="legenda" cor="lavSuave" numberOfLines={1}>
                        {h.dica}
                      </Texto>
                    ) : null}
                  </View>
                  <Icone icone={h.travado ? Lock : ChevronRight} tamanho={18} cor="lavSuave" />
                </Pressable>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
