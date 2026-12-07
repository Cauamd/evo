import type { Customer, Product, Purchase, Sale, Supplier } from "./types";
import { completeCNPJ, completeCPF } from "./validators";

/** PRNG determinístico (mulberry32): o seed sai igual em toda máquina */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SeedData {
  customers: Customer[];
  products: Product[];
  sales: Sale[];
  suppliers: Supplier[];
  purchases: Purchase[];
  counters: { sale: number; purchase: number };
  /** Categorias de produto (iniciais + as que o cliente escreveu em "Outro…") */
  categories: string[];
  /** Formas de pagamento das compras (iniciais + as escritas em "Outro…") */
  paymentMethods: string[];
}

export const DEFAULT_CATEGORIES = ["Embalagens", "Alimentos", "Bebidas", "Roupas e acessórios", "Beleza e cuidados", "Eletrônicos", "Casa e decoração"];
export const DEFAULT_PAYMENTS = ["Pix", "Dinheiro", "Cartão de crédito", "Cartão de débito", "Boleto", "Transferência"];

// [nome, categoria, custo, venda, estoque]. Margens variadas; saco zip e etiqueta com margem baixa.
const PRODUCTS: [string, string, number, number, number][] = [
  ["Caixa de papelão P (16×11×6)", "Embalagens", 0.95, 1.9, 240],
  ["Caixa de papelão M (27×18×9)", "Embalagens", 1.6, 3.2, 90],
  ["Caixa de papelão G (40×30×20)", "Embalagens", 3.1, 5.8, 4],
  ["Caixa para presente kraft", "Casa e decoração", 3.9, 7.5, 38],
  ["Sacola kraft com alça P", "Embalagens", 0.8, 1.6, 310],
  ["Sacola kraft com alça M", "Embalagens", 1.2, 2.3, 150],
  ["Sacola plástica personalizada", "Embalagens", 0.55, 0.9, 0],
  ["Envelope de segurança 26×36", "Embalagens", 0.35, 0.75, 520],
  ["Saco zip 15×20 (pct 100)", "Embalagens", 13.9, 14.9, 3],
  ["Plástico bolha 1m × 10m", "Embalagens", 12.5, 24.9, 22],
  ["Fita adesiva transparente 45mm", "Embalagens", 2.4, 4.5, 64],
  ["Etiqueta térmica 100×150 (rolo)", "Embalagens", 28.9, 32.0, 12],
  ["Papel de seda (pct 50)", "Casa e decoração", 9.5, 18.5, 5],
  ["Laço de cetim pronto (pct 20)", "Casa e decoração", 6.2, 12.9, 45],
  ["Tag para roupa com barbante (pct 100)", "Roupas e acessórios", 8.4, 19.9, 30],
];

const CUSTOMERS: [string, string, string, string][] = [
  ["Mariana Okada", "Marília", "Centro", "Rua Nove de Julho"],
  ["Ana Paula Ribeiro", "Bauru", "Vila Universitária", "Rua Gustavo Maciel"],
  ["Carlos Henrique Souza", "Assis", "Vila Operária", "Av. Rui Barbosa"],
  ["Juliana Martins", "Ourinhos", "Jardim Matilde", "Rua Paraná"],
  ["Rafael Lima", "Garça", "Centro", "Rua Carlos Ferrari"],
  ["Beatriz Almeida", "Tupã", "Centro", "Av. Tamoios"],
  ["Lucas Ferreira", "Lins", "Vila Ramos", "Rua Rio Branco"],
  ["Fernanda Costa", "Botucatu", "Vila dos Lavradores", "Rua Amando de Barros"],
  ["Thiago Nascimento", "Jaú", "Centro", "Rua Edgard Ferraz"],
  ["Camila Rocha", "Pompéia", "Centro", "Av. Expedicionários"],
  ["Gustavo Pereira", "Marília", "Fragata", "Av. Sampaio Vidal"],
  ["Larissa Gomes", "Bauru", "Jardim Estoril", "Av. Getúlio Vargas"],
  ["Doces da Lu", "Marília", "Palmital", "Rua Bahia"],
  ["Ateliê Flor de Lis", "Assis", "Centro", "Rua Floriano Peixoto"],
  ["Pedro Augusto Dias", "Presidente Prudente", "Vila Nova", "Av. Washington Luiz"],
  ["Renata Vieira", "Ourinhos", "Vila Odilon", "Rua Antônio Prado"],
];

const DDD: Record<string, string> = {
  "Marília": "14", Bauru: "14", Assis: "18", Ourinhos: "14", "Garça": "14", "Tupã": "14",
  Lins: "14", Botucatu: "14", "Jaú": "14", "Pompéia": "14", "Presidente Prudente": "18",
};

const pad = (n: number, l: number) => String(n).padStart(l, "0");

export function buildSeed(now = new Date()): SeedData {
  const r = rng(20261206);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const between = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  const daysAgo = (d: number, h = 10) => {
    const x = new Date(now);
    x.setDate(x.getDate() - d);
    x.setHours(h, between(0, 59), 0, 0);
    return x.toISOString();
  };

  const products: Product[] = PRODUCTS.map(([name, category, cost, price, stock], i) => ({
    id: `p${i + 1}`,
    name,
    category,
    cost,
    price,
    stock,
    priceHistory: [],
    createdAt: daysAgo(400 - i),
  }));

  const customers: Customer[] = CUSTOMERS.map(([name, city, district, street], i) => {
    const isCompany = name.startsWith("Doces") || name.startsWith("Ateliê");
    const digits = pad(between(10_000_000, 99_999_999), 8);
    const email =
      name
        .toLowerCase()
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/[^a-z ]/g, "")
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .join(".") + "@gmail.com";
    const ddd = DDD[city] ?? "14";
    return {
      id: `c${i + 1}`,
      name,
      cep: `${pad(between(17500, 19099), 5)}-${pad(between(0, 999), 3)}`,
      street,
      number: String(between(12, 1890)),
      district,
      city: `${city} - SP`,
      cpf: isCompany ? "" : formatCPF(completeCPF(pad(between(100_000_000, 999_999_999), 9))),
      cnpj: isCompany ? formatCNPJ(completeCNPJ(pad(between(10_000_000, 99_999_999), 8) + "0001")) : "",
      email,
      phone: `(${ddd}) 9${digits.slice(0, 4)}-${digits.slice(4)}`,
      stage: i < 7 ? "finalizado" : i < 11 ? "andamento" : "conversando",
      stageSince: daysAgo(i >= 12 ? between(6, 14) : between(1, 30)),
      createdAt: daysAgo(380 - i * 12),
    };
  });

  // Vendas: 12 meses, com crescimento leve e sazonalidade em nov/dez
  const sales: Sale[] = [];
  let code = 1000;
  const buyers = customers.slice(0, 14);
  for (let d = 360; d >= 0; d--) {
    const date = new Date(now);
    date.setDate(date.getDate() - d);
    const month = date.getMonth();
    const growth = 1 + (360 - d) / 520;
    const season = month === 10 || month === 11 ? 1.35 : month === 0 || month === 1 ? 0.8 : 1;
    const chance = 0.42 * growth * season;
    const count = r() < chance ? (r() < 0.25 ? 2 : 1) : 0;
    for (let k = 0; k < count; k++) {
      const nItems = between(1, 3);
      const used = new Set<string>();
      const items = [];
      for (let j = 0; j < nItems; j++) {
        const p = pick(products);
        if (used.has(p.id)) continue;
        used.add(p.id);
        const bulk = p.price < 3 ? between(20, 120) : p.price < 10 ? between(5, 40) : between(1, 6);
        const unitPrice = Math.round(p.price * (r() < 0.2 ? 0.92 : 1) * 100) / 100;
        // custo de antes de 6 meses era ~6% menor (o lucro antigo fica gravado na venda)
        const unitCost = Math.round(p.cost * (d > 180 ? 0.94 : 1) * 100) / 100;
        items.push({ productId: p.id, name: p.name, qty: bulk, unitPrice, unitCost });
      }
      const total = Math.round(items.reduce((s, it) => s + it.qty * it.unitPrice, 0) * 100) / 100;
      const id = `s${code}`;
      sales.push({
        id,
        code: code++,
        customerId: pick(buyers).id,
        date: daysAgo(d, between(8, 18)),
        items,
        total,
        status: d < 6 && r() < 0.4 ? "a-receber" : "recebida",
      });
      for (const it of items) {
        const p = products.find((x) => x.id === it.productId)!;
        p.priceHistory.push({ date: sales[sales.length - 1].date, price: it.unitPrice, saleId: id });
      }
    }
  }
  for (const p of products) p.priceHistory = p.priceHistory.slice(-12);

  const suppliers: Supplier[] = [
    {
      id: "f1",
      name: "Embalagens Paulista",
      phone: "(11) 98877-4521",
      notes: "Entrega em 3 a 5 dias úteis. Pedido mínimo de R$ 150.",
      link: "https://www.mercadolivre.com.br/pagina/embalagenspaulista",
      createdAt: daysAgo(300),
      items: [
        { id: "fi1", name: "Caixa de papelão M", channel: "mercado-livre", url: "https://www.mercadolivre.com.br/caixa-papelao-27x18x9" },
        { id: "fi2", name: "Caixa de papelão G", channel: "mercado-livre", url: "https://www.mercadolivre.com.br/caixa-papelao-40x30x20" },
        { id: "fi3", name: "Fita adesiva 45mm", channel: "site", url: "https://www.embalagenspaulista.com.br/fitas" },
      ],
    },
    {
      id: "f2",
      name: "Kraft & Cia",
      phone: "(14) 99654-2210",
      notes: "Fábrica em Bauru. Dá para retirar no local.",
      link: "https://shopee.com.br/kraftecia",
      createdAt: daysAgo(260),
      items: [
        { id: "fi4", name: "Sacola kraft P e M", channel: "shopee", url: "https://shopee.com.br/sacola-kraft-alca" },
        { id: "fi5", name: "Caixa para presente", channel: "whatsapp", url: "https://wa.me/5514996542210" },
      ],
    },
    {
      id: "f3",
      name: "Rolo Certo Etiquetas",
      phone: "(19) 99120-7788",
      notes: "Etiqueta térmica compatível com Zebra e Elgin.",
      link: "https://www.amazon.com.br/s?k=rolo+certo+etiquetas",
      createdAt: daysAgo(200),
      items: [
        { id: "fi6", name: "Etiqueta térmica 100×150", channel: "amazon", url: "https://www.amazon.com.br/dp/B0EXEMPLO1" },
        { id: "fi7", name: "Plástico bolha", channel: "mercado-livre", url: "https://www.mercadolivre.com.br/plastico-bolha-1m" },
      ],
    },
    {
      id: "f4",
      name: "Distribuidora Seda Fina",
      phone: "(14) 3433-5120",
      notes: "Atende só por telefone de manhã.",
      link: "",
      createdAt: daysAgo(90),
      items: [{ id: "fi8", name: "Papel de seda colorido", channel: "outro", url: "" }],
    },
  ];

  const purchases: Purchase[] = [];
  let pcode = 500;
  const pTemplates: [string, string, number | undefined, [string, number, number, string?][]][] = [
    ["f1", "Boleto", undefined, [["Caixa de papelão M", 200, 1.6, "p2"], ["Fita adesiva 45mm", 24, 2.4, "p11"]]],
    ["f2", "Pix", undefined, [["Sacola kraft com alça P", 300, 0.8, "p5"]]],
    ["f3", "Cartão de crédito", 3, [["Etiqueta térmica 100×150", 10, 28.9, "p12"]]],
    ["f1", "Boleto", undefined, [["Caixa de papelão G", 100, 3.1, "p3"]]],
    ["f2", "Pix", undefined, [["Caixa para presente kraft", 50, 3.9, "p4"], ["Sacola kraft com alça M", 150, 1.2, "p6"]]],
    ["f4", "Dinheiro", undefined, [["Papel de seda (pct 50)", 20, 9.5, "p13"], ["Laço de cetim pronto", 30, 6.2, "p14"]]],
    ["f3", "Cartão de crédito", 2, [["Plástico bolha 1m × 10m", 15, 12.5, "p10"]]],
    ["f1", "Transferência", undefined, [["Envelope de segurança 26×36", 500, 0.35, "p8"]]],
  ];
  const offsets = [150, 120, 95, 70, 40, 18, 9, 3];
  pTemplates.forEach(([supplierId, payment, installments, its], i) => {
    const items = its.map(([name, qty, unitPrice, productId]) => ({ name, qty, unitPrice, productId }));
    const total = Math.round(items.reduce((s, it) => s + it.qty * it.unitPrice, 0) * 100) / 100;
    const pending = offsets[i] < 25;
    const date = daysAgo(offsets[i]);
    const due = new Date(date);
    due.setDate(due.getDate() + (i === 6 ? 12 : 28));
    purchases.push({
      id: `c-${pcode}`,
      code: pcode++,
      supplierId,
      items,
      total,
      date,
      dueDate: due.toISOString(),
      status: pending ? "pendente" : "pago",
      received: offsets[i] > 5,
      payment,
      ...(installments ? { installments } : {}),
    });
  });

  return {
    customers,
    products,
    sales,
    suppliers,
    purchases,
    counters: { sale: code, purchase: pcode },
    categories: [...DEFAULT_CATEGORIES],
    paymentMethods: [...DEFAULT_PAYMENTS],
  };
}

function formatCPF(d: string) {
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}
function formatCNPJ(d: string) {
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
}

export function emptyData(): SeedData {
  return {
    customers: [],
    products: [],
    sales: [],
    suppliers: [],
    purchases: [],
    counters: { sale: 1000, purchase: 500 },
    categories: [...DEFAULT_CATEGORIES],
    paymentMethods: [...DEFAULT_PAYMENTS],
  };
}
