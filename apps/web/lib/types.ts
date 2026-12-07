export type ID = string;

export type FunnelStage = "conversando" | "andamento" | "finalizado";

export interface Customer {
  id: ID;
  name: string;
  cep: string;
  street: string;
  number: string;
  district: string;
  city: string;
  cpf: string;
  cnpj: string;
  email: string;
  phone: string;
  stage: FunnelStage;
  stageSince: string; // ISO
  createdAt: string; // ISO
}

export interface PricePoint {
  date: string;
  price: number;
  saleId: ID;
}

export interface Product {
  id: ID;
  name: string;
  category: string;
  /** Preço de compra (custo) */
  cost: number;
  /** Preço de venda (valor unitário) */
  price: number;
  stock: number;
  priceHistory: PricePoint[];
  createdAt: string;
}

export interface SaleItem {
  productId: ID;
  name: string;
  qty: number;
  /** Preço praticado na venda */
  unitPrice: number;
  /** Custo do produto no momento da venda (o lucro antigo não muda se o custo mudar) */
  unitCost: number;
}

export type SaleStatus = "recebida" | "a-receber";

export interface Sale {
  id: ID;
  code: number;
  customerId: ID;
  date: string; // ISO
  items: SaleItem[];
  total: number;
  status: SaleStatus;
}

export type SupplierChannel = "mercado-livre" | "shopee" | "amazon" | "site" | "whatsapp" | "outro";

export interface SupplierItem {
  id: ID;
  name: string;
  channel: SupplierChannel;
  url: string;
}

export interface Supplier {
  id: ID;
  name: string;
  phone: string;
  notes: string;
  link: string;
  items: SupplierItem[];
  createdAt: string;
}

export interface PurchaseItem {
  name: string;
  qty: number;
  unitPrice: number;
  productId?: ID;
}

export type PurchaseStatus = "pendente" | "pago";

export interface Purchase {
  id: ID;
  code: number;
  supplierId: ID;
  items: PurchaseItem[];
  total: number;
  date: string;
  dueDate: string;
  status: PurchaseStatus;
  received: boolean;
  /** Forma de pagamento (lista editável + texto livre) */
  payment: string;
  /** Nº de parcelas, só com Cartão de crédito */
  installments?: number;
}

export type PlanId = "teste" | "essencial" | "pro" | "completo";

export type ModuleId =
  | "dashboard"
  | "funil"
  | "vendas"
  | "relatorio-vendas"
  | "clientes"
  | "produtos"
  | "fornecedores"
  | "compras"
  | "relatorio-compras";
