import { describe, expect, it } from 'vitest';
import {
  backupFileName,
  backupPasswordProblem,
  BackupError,
  canRevertChange,
  dailyBackupDate,
  formatBRL,
  historyRetention,
  historyValueText,
  parseBackupData,
  parseBackupFile,
  parseHistoryChanges,
  summarizeBackup,
} from '../index';

describe('histórico', () => {
  it('mostra valores em português', () => {
    expect(historyValueText('price_cents', 2500)).toBe(formatBRL(2500));
    expect(historyValueText('quantity', -2, 'loss · caixa amassada')).toBe('Perda · caixa amassada');
    expect(historyValueText('quantity', 5, 'carga de teste')).toBe('carga de teste');
    expect(historyValueText('active', false)).toBe('Não');
    expect(historyValueText('status', 'canceled')).toBe('Cancelada');
    expect(historyValueText('quantity', 5)).toBe('+5');
    expect(historyValueText('tags', ['vip', 'atacado'])).toBe('vip, atacado');
    expect(historyValueText('address', { street: 'Rua A', city: 'Santos' })).toBe('Rua A, Santos');
    expect(historyValueText('phone', null)).toBe('—');
    expect(historyValueText('category_id', 'x', 'Bebidas')).toBe('Bebidas');
  });
  it('só produto e cliente voltam', () => {
    expect(canRevertChange({ table: 'products', revertedFields: [] }, 'name')).toBe(true);
    expect(canRevertChange({ table: 'products', revertedFields: ['name'] }, 'name')).toBe(false);
    expect(canRevertChange({ table: 'sales', revertedFields: [] })).toBe(false);
  });
  it('retenção padrão de 90 dias', () => {
    expect(historyRetention({})).toBe(90);
    expect(historyRetention({ history_retention_days: 365 })).toBe(365);
    expect(historyRetention({ history_retention_days: 7 })).toBe(90);
  });
  it('lê as mudanças do banco', () => {
    expect(parseHistoryChanges([{ field: 'name', label: 'Nome', before: 'a', after: 'b' }, 3, { x: 1 }])).toEqual([
      { field: 'name', label: 'Nome', before: 'a', after: 'b', beforeText: null, afterText: null },
    ]);
  });
});

describe('backup', () => {
  it('confere a senha', () => {
    expect(backupPasswordProblem('curta', 'curta')).toMatch(/8/);
    expect(backupPasswordProblem('senhaforte1', 'senhaforte2')).toMatch(/iguais/);
    expect(backupPasswordProblem('senhaforte1', 'senhaforte1')).toBeNull();
  });
  it('recusa arquivo que não é do Evo', () => {
    expect(() => parseBackupFile('oi')).toThrow(BackupError);
    expect(() => parseBackupFile('{"format":"outro"}')).toThrow(/não é um backup/);
    expect(() => parseBackupFile(JSON.stringify({ format: 'evo-backup', version: 99, payload: 'x' }))).toThrow(/mais nova/);
    const ok = { format: 'evo-backup', version: 2, encrypted: true, salt: 'a', iv: 'b', iterations: 1, payload: 'c', createdAt: '', companyName: 'X' };
    expect(parseBackupFile(JSON.stringify(ok)).salt).toBe('a');
  });
  it('resume o conteúdo', () => {
    const d = parseBackupData(JSON.stringify({ format: 'evo-backup-data', version: 1, tables: { products: [{}, {}], customers: [{}], outra: [] } }));
    expect(summarizeBackup(d)).toEqual([
      { label: 'Clientes', count: 1 },
      { label: 'Produtos', count: 2 },
    ]);
    expect(() => parseBackupData('{"format":"evo-backup-data","tables":{"x":1}}')).toThrow(BackupError);
  });
  it('nomes de arquivo', () => {
    expect(backupFileName('Padaria São João', new Date('2026-12-15T12:00:00Z'))).toBe('evo-backup-padaria-sao-joao-2026-12-15.evo');
    expect(dailyBackupDate('2026-12-15.json.gz')).toBe('15/12/2026');
    expect(dailyBackupDate('x.txt')).toBeNull();
  });
});
