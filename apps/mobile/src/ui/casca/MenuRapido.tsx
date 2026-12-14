import { usePermissions, useModules, useWritable } from '@evo/data';
import { useRouter } from 'expo-router';
import { Package, Receipt, ShoppingBag, UserPlus, type LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { rota } from '@/lib/ir';
import { Sheet, Texto } from '@/ui/evo';

import { Atalho } from './Atalho';

type Item = { chave: string; rotulo: string; texto: string; icone: LucideIcon; rota: string; liberado: boolean };

/** Folha do botão (+): o que dá para registrar agora, conforme módulo ativo, perfil e modo só leitura. */
export function MenuRapido({ aberta, aoFechar }: { aberta: boolean; aoFechar: () => void }) {
  const router = useRouter();
  const { modules } = useModules();
  const escreve = useWritable();
  const { can, canScreen } = usePermissions();
  const tem = (k: string) => (modules as string[]).includes(k);

  const itens: Item[] = [
    { chave: 'venda', rotulo: 'Nova venda', texto: 'Cliente, produtos e lucro na hora', icone: ShoppingBag, rota: '/vendas/nova', liberado: tem('sales') && escreve && canScreen('sales', 'create') },
    { chave: 'cliente', rotulo: 'Novo cliente', texto: 'Contato, CEP e etapa do funil', icone: UserPlus, rota: '/clientes/form', liberado: tem('customers') && escreve && canScreen('customers', 'create') },
    { chave: 'produto', rotulo: 'Novo produto', texto: 'Custo, preço e estoque', icone: Package, rota: '/produtos/form', liberado: tem('products') && escreve && canScreen('products', 'create') },
    { chave: 'compra', rotulo: 'Nova compra', texto: 'Fornecedor, pagamento e vencimento', icone: Receipt, rota: '/compras/nova', liberado: tem('purchases') && escreve && canScreen('purchases', 'create') && can('see_costs') },
  ].filter((i) => i.liberado);

  return (
    <Sheet aberta={aberta} aoFechar={aoFechar} escura titulo="Criar" descricao="O que você quer registrar?">
      {itens.length === 0 ? (
        <Texto v="corpo" cor="lavSuave" className="py-8 text-center">
          Não dá para registrar nada agora. Ligue um módulo ou veja a faixa de assinatura.
        </Texto>
      ) : (
        <View className="flex-row flex-wrap gap-3 pb-2">
          {itens.map((i, n) => (
            <View key={i.chave} style={{ width: '48%' }}>
              <Atalho
                icone={i.icone}
                rotulo={i.rotulo}
                texto={i.texto}
                destaque={n === 0}
                onPress={() => {
                  aoFechar();
                  router.push(rota(i.rota));
                }}
              />
            </View>
          ))}
        </View>
      )}
    </Sheet>
  );
}
