/**
 * Arquivo de backup (ADR 0031). O conteúdo vem de `backup_company_data` e é cifrado no navegador com a
 * senha que o dono escolhe (AES-GCM com chave por PBKDF2). Aqui ficam só as regras puras: formato,
 * conferência e resumo. A cifra mora na web (WebCrypto).
 */
export const BACKUP_FORMAT = 'evo-backup';
export const BACKUP_VERSION = 2;
export const BACKUP_ITERATIONS = 210_000;
export const BACKUP_MIN_PASSWORD = 8;

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: number;
  createdAt: string;
  companyName: string;
  encrypted: true;
  salt: string;
  iv: string;
  iterations: number;
  payload: string;
}

export interface BackupData {
  format: 'evo-backup-data';
  version: number;
  company_id: string;
  created_at: string;
  company: Record<string, unknown> | null;
  tables: Record<string, Record<string, unknown>[]>;
}

export class BackupError extends Error {}

export function backupPasswordProblem(pw: string, confirm: string): string | null {
  if (pw.length < BACKUP_MIN_PASSWORD) return `Use pelo menos ${BACKUP_MIN_PASSWORD} caracteres.`;
  if (pw !== confirm) return 'As duas senhas não são iguais.';
  return null;
}

/** Lê o arquivo e confere formato e versão. Não abre nada. */
export function parseBackupFile(text: string): BackupFile {
  let f: Partial<BackupFile>;
  try {
    f = JSON.parse(text) as Partial<BackupFile>;
  } catch {
    throw new BackupError('Esse arquivo não é um backup do Evo (não deu para ler).');
  }
  if (!f || f.format !== BACKUP_FORMAT || typeof f.payload !== 'string')
    throw new BackupError('Esse arquivo não é um backup do Evo.');
  if ((f.version ?? 0) > BACKUP_VERSION)
    throw new BackupError(
      'Esse backup é de uma versão mais nova do Evo. Atualize a página e tente de novo.',
    );
  if (!f.encrypted || typeof f.salt !== 'string' || typeof f.iv !== 'string')
    throw new BackupError('O backup está incompleto.');
  return f as BackupFile;
}

/** Confere o conteúdo depois de aberto. */
export function parseBackupData(json: string): BackupData {
  let d: Partial<BackupData>;
  try {
    d = JSON.parse(json) as Partial<BackupData>;
  } catch {
    throw new BackupError('O conteúdo do backup está danificado.');
  }
  if (!d || d.format !== 'evo-backup-data' || !d.tables || typeof d.tables !== 'object')
    throw new BackupError('O conteúdo do backup está danificado.');
  for (const v of Object.values(d.tables))
    if (!Array.isArray(v)) throw new BackupError('O conteúdo do backup está danificado.');
  return d as BackupData;
}

const LABELS: Record<string, string> = {
  customers: 'Clientes',
  products: 'Produtos',
  sales: 'Vendas',
  purchases: 'Compras',
  suppliers: 'Fornecedores',
  stock_movements: 'Movimentos de estoque',
  quotes: 'Orçamentos',
  receivables: 'Contas a receber',
  payables: 'Contas a pagar',
  charges: 'Cobranças',
  employees: 'Funcionários',
};

/** Prévia do que tem no arquivo (as tabelas principais primeiro). */
export function summarizeBackup(d: Pick<BackupData, 'tables'>): { label: string; count: number }[] {
  return Object.keys(LABELS)
    .filter((k) => k in d.tables)
    .map((k) => ({ label: LABELS[k]!, count: d.tables[k]!.length }));
}

export function backupFileName(companyName: string, now = new Date()): string {
  const slug =
    companyName
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'empresa';
  return `evo-backup-${slug}-${now.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })}.evo`;
}

/** Nome da cópia diária (aaaa-mm-dd.json.gz) → data para a tela. */
export function dailyBackupDate(name: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})\.json\.gz$/.exec(name);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : null;
}
