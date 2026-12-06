import { toast } from "sonner";
import { db } from "@/lib/store/db";
import { LOW_STOCK } from "@/lib/store/products";
import type { ID } from "@/lib/types";

const un = (n: number) => `${n} ${n === 1 ? "unidade" : "unidades"}`;

/**
 * Depois de uma venda, avisa (no mesmo Toaster das outras notificações) os produtos
 * vendidos que acabaram ou ficaram com estoque baixo. Um aviso por produto.
 */
export function notifyStockAfterSale(productIds: ID[], go: (href: string) => void) {
  const { products } = db.get();
  const touched = [...new Set(productIds)].map((id) => products.find((p) => p.id === id)).filter((p) => p && p.stock <= LOW_STOCK);
  touched
    // o que acabou entra por último, para ficar na frente da pilha
    .sort((a, b) => b!.stock - a!.stock)
    .forEach((p, i) => {
      const out = p!.stock === 0;
      // escalona levemente para não empilhar tudo no mesmo instante da confirmação da venda
      setTimeout(() => {
        (out ? toast.error : toast.warning)(out ? `${p!.name} acabou` : `Estoque baixo: ${p!.name}`, {
          id: `estoque-${p!.id}`,
          description: out ? "O estoque zerou com esta venda. Registre uma compra para repor." : `Restam ${un(p!.stock)}. Vale repor antes de faltar.`,
          duration: 7000,
          action: { label: "Ver produtos", onClick: () => go(`/produtos?filtro=${out ? "sem" : "baixo"}`) },
        });
      }, 350 + i * 150);
    });
}
