import { UNITS, productSchema, type ProductKind, type ProductValues } from './catalog';
import { customerRow, customerSchema, emptyCustomer, type CustomerValues } from './customers';
import { parseBRL } from './money';

/**
 * Importação por planilha (ADR 0009). O app lê o arquivo (CSV ou XLSX) e entrega uma matriz
 * de textos: a primeira linha é o cabeçalho. Aqui ficam as regras puras: reconhecer as
 * colunas, converter valores brasileiros e validar cada linha com os mesmos esquemas dos
 * formulários. O banco valida de novo em import_rows.
 */
export type ImportKind = 'products' | 'customers';

interface Coluna {
  key: string;
  label: string;
  /** Outros nomes aceitos no cabeçalho (sem acento, minúsculos). */
  aliases: string[];
  required?: boolean;
  example: string;
}

export const IMPORT_COLUMNS: Record<ImportKind, Coluna[]> = {
  products: [
    {
      key: 'name',
      label: 'nome',
      aliases: ['produto', 'descricao', 'item'],
      required: true,
      example: 'Camiseta preta P',
    },
    { key: 'kind', label: 'tipo', aliases: [], example: 'produto' },
    { key: 'category', label: 'categoria', aliases: ['grupo'], example: 'Camisetas' },
    { key: 'unit', label: 'unidade', aliases: ['un', 'medida'], example: 'un' },
    {
      key: 'price',
      label: 'preco',
      aliases: ['preco de venda', 'valor', 'preco venda', 'venda'],
      example: '59,90',
    },
    {
      key: 'cost',
      label: 'custo',
      aliases: ['preco de custo', 'custo unitario'],
      example: '25,00',
    },
    {
      key: 'stock',
      label: 'estoque',
      aliases: ['saldo', 'quantidade', 'estoque inicial', 'qtd'],
      example: '10',
    },
    { key: 'minStock', label: 'estoque minimo', aliases: ['minimo', 'estoque min'], example: '3' },
    { key: 'sku', label: 'codigo', aliases: ['sku', 'cod', 'referencia', 'ref'], example: 'CAM-P' },
  ],
  customers: [
    {
      key: 'name',
      label: 'nome',
      aliases: ['cliente', 'nome completo', 'razao social'],
      required: true,
      example: 'Ana Lima',
    },
    {
      key: 'phone',
      label: 'telefone',
      aliases: ['whatsapp', 'celular', 'fone', 'tel'],
      example: '(14) 99112-1573',
    },
    { key: 'email', label: 'email', aliases: ['e-mail'], example: 'ana@email.com' },
    {
      key: 'document',
      label: 'cpf/cnpj',
      aliases: ['cpf', 'cnpj', 'documento', 'cpf cnpj'],
      example: '',
    },
    { key: 'cep', label: 'cep', aliases: [], example: '17500-000' },
    { key: 'street', label: 'endereco', aliases: ['rua', 'logradouro'], example: 'Rua das Flores' },
    { key: 'number', label: 'numero', aliases: ['n', 'no'], example: '123' },
    { key: 'district', label: 'bairro', aliases: [], example: 'Centro' },
    { key: 'city', label: 'cidade', aliases: ['municipio'], example: 'Marília' },
    { key: 'state', label: 'uf', aliases: ['estado'], example: 'SP' },
    {
      key: 'birthday',
      label: 'aniversario',
      aliases: ['nascimento', 'data de nascimento'],
      example: '21/05/1990',
    },
    {
      key: 'notes',
      label: 'observacoes',
      aliases: ['obs', 'anotacoes', 'observacao'],
      example: '',
    },
  ],
};

export const MAX_IMPORT_ROWS = 2000;

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[_\-.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Cabeçalho de exemplo e uma linha de exemplo, para o modelo de planilha. */
export function importTemplate(kind: ImportKind): string[][] {
  const cols = IMPORT_COLUMNS[kind];
  return [cols.map((c) => c.label), cols.map((c) => c.example)];
}

/** Matriz -> CSV com ponto e vírgula (o Excel em português abre direto). */
export function toCsv(rows: string[][]): string {
  const cel = (v: string) => (/[;"\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return rows.map((r) => r.map(cel).join(';')).join('\r\n');
}

/** Liga cada coluna conhecida à posição dela no cabeçalho. Colunas desconhecidas ficam de fora. */
export function mapHeader(kind: ImportKind, header: string[]) {
  const cols = IMPORT_COLUMNS[kind];
  const map: Record<string, number> = {};
  const ignored: string[] = [];
  header.forEach((h, i) => {
    const n = norm(h);
    if (!n) return;
    const col = cols.find((c) => norm(c.label) === n || c.aliases.some((a) => norm(a) === n));
    if (col && map[col.key] === undefined) map[col.key] = i;
    else ignored.push(h);
  });
  const missing = cols.filter((c) => c.required && map[c.key] === undefined).map((c) => c.label);
  return { map, ignored, missing };
}

/** "1.234,5" / "1234.5" / "10" -> número. null se vazio; NaN se não for número. */
export function parseQuantity(texto: string): number | null {
  const t = texto.trim().replace(/\s/g, '');
  if (!t) return null;
  const n = t.includes(',') ? Number(t.replace(/\./g, '').replace(',', '.')) : Number(t);
  return n;
}

/** "21/05/1990" ou "1990-05-21" -> "1990-05-21". "" se vazio; null se inválida. */
export function parseDateBR(texto: string): string | null {
  const t = texto.trim();
  if (!t) return '';
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(t);
  if (!m) return null;
  const ano = m[3]!.length === 2 ? `19${m[3]}` : m[3]!;
  const d = new Date(`${ano}-${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}T12:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.getUTCDate() !== Number(m[1])) return null;
  return `${ano}-${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}`;
}

const KIND_ALIASES: Record<string, ProductKind> = {
  produto: 'product',
  product: 'product',
  insumo: 'supply',
  materia: 'supply',
  'materia prima': 'supply',
  supply: 'supply',
  servico: 'service',
  service: 'service',
};

function unitFrom(texto: string): ProductValues['unit'] | null {
  const n = norm(texto).replace(/\.$/, '');
  if (!n) return 'un';
  const u = UNITS.find(
    (x) => x.value === n || norm(x.short).replace(/\.$/, '') === n || norm(x.label) === n,
  );
  return u ? u.value : null;
}

export interface ImportRowResult<T> {
  /** Linha na planilha, contando o cabeçalho como 1 (o que a pessoa vê no Excel). */
  line: number;
  ok: boolean;
  errors: string[];
  /** Linha pronta para import_rows (só quando ok). */
  row?: T;
  /** Texto curto para a prévia. */
  preview: string;
}

export interface ProductImportRow {
  kind: ProductKind;
  name: string;
  category: string;
  unit: string;
  price_cents: number;
  cost_cents: number;
  initial_stock: number;
  min_stock: number;
  sku: string;
  track_stock: boolean;
}

export type CustomerImportRow = ReturnType<typeof customerRow>;

const cell = (r: string[], map: Record<string, number>, key: string) => {
  const i = map[key];
  return i === undefined ? '' : String(r[i] ?? '').trim();
};

function money(texto: string, campo: string, errors: string[]): number {
  if (!texto) return 0;
  // "59.90" (ponto decimal, comum em CSV exportado) vira "59,90"; "1.234" continua milhar.
  const t = /^\s*(R\$)?\s*-?\d+\.\d{1,2}\s*$/.test(texto) ? texto.replace('.', ',') : texto;
  const v = parseBRL(t);
  if (v === null) {
    errors.push(`${campo}: “${texto}” não é um valor`);
    return 0;
  }
  return v;
}

export function parseProductRow(
  r: string[],
  map: Record<string, number>,
  line: number,
): ImportRowResult<ProductImportRow> {
  const errors: string[] = [];
  const tipo = norm(cell(r, map, 'kind'));
  const kind = tipo ? KIND_ALIASES[tipo] : 'product';
  if (!kind) errors.push(`tipo: use produto, insumo ou serviço`);
  const unit = unitFrom(cell(r, map, 'unit'));
  if (!unit) errors.push(`unidade: “${cell(r, map, 'unit')}” não é conhecida`);
  const stockTxt = cell(r, map, 'stock');
  const stock = parseQuantity(stockTxt);
  if (stock !== null && Number.isNaN(stock)) errors.push(`estoque: “${stockTxt}” não é número`);
  const minTxt = cell(r, map, 'minStock');
  const min = parseQuantity(minTxt);
  if (min !== null && Number.isNaN(min)) errors.push(`estoque mínimo: “${minTxt}” não é número`);

  const values: ProductValues = {
    kind: kind ?? 'product',
    name: cell(r, map, 'name'),
    sku: cell(r, map, 'sku'),
    categoryName: cell(r, map, 'category'),
    unit: unit ?? 'un',
    priceCents: money(cell(r, map, 'price'), 'preço', errors),
    costCents: money(cell(r, map, 'cost'), 'custo', errors),
    minStock: min && !Number.isNaN(min) ? min : 0,
    initialStock: stock && !Number.isNaN(stock) ? stock : 0,
    trackStock: (kind ?? 'product') !== 'service',
    description: '',
  };
  if (!errors.length) {
    const v = productSchema.safeParse(values);
    if (!v.success) errors.push(...v.error.issues.map((i) => i.message));
  }
  const preview = values.name || '(sem nome)';
  if (errors.length) return { line, ok: false, errors, preview };
  return {
    line,
    ok: true,
    errors,
    preview,
    row: {
      kind: values.kind,
      name: values.name.trim(),
      category: values.categoryName.trim(),
      unit: values.unit,
      price_cents: values.priceCents,
      cost_cents: values.costCents,
      initial_stock: values.trackStock ? values.initialStock : 0,
      min_stock: values.minStock,
      sku: values.sku.trim(),
      track_stock: !!values.trackStock,
    },
  };
}

export function parseCustomerRow(
  r: string[],
  map: Record<string, number>,
  line: number,
): ImportRowResult<CustomerImportRow> {
  const errors: string[] = [];
  const nasc = parseDateBR(cell(r, map, 'birthday'));
  if (nasc === null)
    errors.push(`aniversário: “${cell(r, map, 'birthday')}” não é uma data (use dia/mês/ano)`);
  const values: CustomerValues = {
    ...emptyCustomer,
    name: cell(r, map, 'name'),
    phone: cell(r, map, 'phone'),
    email: cell(r, map, 'email'),
    document: cell(r, map, 'document'),
    cep: cell(r, map, 'cep'),
    street: cell(r, map, 'street'),
    number: cell(r, map, 'number'),
    district: cell(r, map, 'district'),
    city: cell(r, map, 'city'),
    state: cell(r, map, 'state').slice(0, 2),
    birthday: nasc ?? '',
    notes: cell(r, map, 'notes'),
  };
  const v = customerSchema.safeParse(values);
  if (!v.success) errors.push(...v.error.issues.map((i) => i.message));
  const preview = values.name || '(sem nome)';
  if (errors.length) return { line, ok: false, errors, preview };
  return { line, ok: true, errors, preview, row: customerRow(values) };
}

const WINDOWS_1252_ALTO: Record<number, string> = {
  0x80: '€', 0x82: '‚', 0x83: 'ƒ', 0x84: '„', 0x85: '…', 0x86: '†', 0x87: '‡', 0x88: 'ˆ', 0x89: '‰', 0x8a: 'Š', 0x8b: '‹', 0x8c: 'Œ',
  0x8e: 'Ž', 0x91: '‘', 0x92: '’', 0x93: '“', 0x94: '”', 0x95: '•', 0x96: '–', 0x97: '—', 0x98: '˜', 0x99: '™', 0x9a: 'š', 0x9b: '›',
  0x9c: 'œ', 0x9e: 'ž', 0x9f: 'Ÿ',
};

/**
 * Texto de um arquivo CSV a partir dos bytes (sem depender de TextDecoder, que nem todo celular tem).
 * Tenta UTF-8; se houver byte que não é UTF-8 válido, o arquivo veio do Excel em português
 * (Windows-1252) e é lido assim. O BOM do começo é descartado.
 */
export function decodeCsvBytes(bytes: Uint8Array): string {
  let i = bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? 3 : 0;
  const inicio = i;
  let out = '';
  let valido = true;
  while (i < bytes.length) {
    const b = bytes[i]!;
    let n = 0;
    let cp = b;
    if (b < 0x80) n = 0;
    else if (b >= 0xc2 && b <= 0xdf) (n = 1), (cp = b & 0x1f);
    else if (b >= 0xe0 && b <= 0xef) (n = 2), (cp = b & 0x0f);
    else if (b >= 0xf0 && b <= 0xf4) (n = 3), (cp = b & 0x07);
    else {
      valido = false;
      break;
    }
    if (i + n > bytes.length - 1) {
      valido = false; // sequência cortada no fim do arquivo
      break;
    }
    for (let k = 1; k <= n; k++) {
      const c = bytes[i + k];
      if (c === undefined || (c & 0xc0) !== 0x80) {
        valido = false;
        break;
      }
      cp = (cp << 6) | (c & 0x3f);
    }
    if (!valido) break;
    out += String.fromCodePoint(cp);
    i += n + 1;
  }
  if (valido) return out;
  let latin = '';
  for (let k = inicio; k < bytes.length; k++) {
    const b = bytes[k]!;
    latin += b >= 0x80 && b <= 0x9f ? (WINDOWS_1252_ALTO[b] ?? '\uFFFD') : String.fromCharCode(b);
  }
  return latin;
}

export interface ImportPlan<T> {
  missing: string[];
  ignored: string[];
  rows: ImportRowResult<T>[];
  tooMany: boolean;
}

/** Linhas em branco são puladas; a numeração continua a do arquivo. */
export function planImport(kind: 'products', matrix: string[][]): ImportPlan<ProductImportRow>;
export function planImport(kind: 'customers', matrix: string[][]): ImportPlan<CustomerImportRow>;
export function planImport(
  kind: ImportKind,
  matrix: string[][],
): ImportPlan<ProductImportRow | CustomerImportRow> {
  const [header = [], ...data] = matrix;
  const { map, ignored, missing } = mapHeader(kind, header.map(String));
  if (missing.length) return { missing, ignored, rows: [], tooMany: false };
  const rows: ImportRowResult<ProductImportRow | CustomerImportRow>[] = [];
  data.forEach((r, i) => {
    if (!r.some((c) => String(c ?? '').trim())) return;
    const cells = r.map((c) => String(c ?? ''));
    rows.push(
      kind === 'products'
        ? parseProductRow(cells, map, i + 2)
        : parseCustomerRow(cells, map, i + 2),
    );
  });
  return { missing, ignored, rows, tooMany: rows.length > MAX_IMPORT_ROWS };
}
