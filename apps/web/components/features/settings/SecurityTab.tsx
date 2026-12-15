'use client';

import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { DownloadCloud, FileCheck2, History, Lock, RotateCcw, ShieldCheck } from 'lucide-react';
import {
  backupFileName,
  backupPasswordProblem,
  BackupError,
  canRevertChange,
  dailyBackupDate,
  HISTORY_ENTITIES,
  HISTORY_RETENTION_OPTIONS,
  historyEntityLabel,
  historyValueText,
  parseBackupFile,
  summarizeBackup,
  type BackupData,
  type BackupFile,
  type HistoryEntity,
  type HistoryEntry,
  type HistoryRetention,
} from '@evo/core';
import {
  useBackupData,
  useCompanyProfile,
  useDailyBackupLink,
  useDailyBackups,
  useFeature,
  useHistoryEntries,
  useHistoryRetention,
  useRevertChange,
  useSetHistoryRetention,
} from '@evo/data';
import { downloadText, encryptBackup, openBackup } from '@/lib/backup-crypto';
import { cn, dateTimeBR } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Field, Input, Select } from '@/components/ui/Field';
import { FilterChips } from '@/components/ui/Table';
import { LoadError, errorText } from '@/components/ui/LoadError';
import {
  Badge,
  Callout,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
} from '@/components/ui/primitives';

const kb = (n: number) =>
  n > 1024 * 1024
    ? `${(n / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(n / 1024))} KB`;

function ExportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const data = useBackupData();
  const profile = useCompanyProfile();
  const close = () => {
    setPw('');
    setPw2('');
    setErr('');
    onClose();
  };
  return (
    <Modal
      open={open}
      onClose={close}
      size="sm"
      title="Baixar backup"
      description="O arquivo sai cifrado com a senha que você escolher agora. O Evo não guarda essa senha: sem ela, ninguém abre o arquivo, nem nós."
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            loading={busy}
            onClick={async () => {
              const p = backupPasswordProblem(pw, pw2);
              if (p) return setErr(p);
              setBusy(true);
              setErr('');
              try {
                const json = await data.mutateAsync();
                const name = profile.data?.name ?? 'empresa';
                const file = await encryptBackup(json, pw, name);
                const text = JSON.stringify(file);
                downloadText(backupFileName(name), text);
                toast.success('Backup baixado', {
                  description: `${kb(text.length)} · guarde num lugar seguro (pendrive, nuvem) e anote a senha.`,
                });
                close();
              } catch (e) {
                setErr(errorText(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            Baixar backup
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Senha do arquivo" htmlFor="bk-pw" hint="Pelo menos 8 caracteres.">
          <Input
            id="bk-pw"
            type="password"
            autoComplete="new-password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            invalid={!!err}
          />
        </Field>
        <Field label="Repita a senha" htmlFor="bk-pw2" error={err}>
          <Input
            id="bk-pw2"
            type="password"
            autoComplete="new-password"
            value={pw2}
            onChange={(e) => setPw2(e.target.value)}
            invalid={!!err}
          />
        </Field>
      </div>
    </Modal>
  );
}

function CheckModal({ file, onClose }: { file: BackupFile | null; onClose: () => void }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState<BackupData | null>(null);
  if (!file) return null;
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title="Conferir backup"
      description={`${file.companyName} · criado em ${dateTimeBR(file.createdAt)}`}
      footer={
        data ? (
          <Button variant="primary" onClick={onClose}>
            Fechar
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              loading={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  setData(await openBackup(file, pw));
                  setErr('');
                } catch (e) {
                  setErr(e instanceof BackupError ? e.message : 'Arquivo inválido.');
                } finally {
                  setBusy(false);
                }
              }}
            >
              Abrir
            </Button>
          </>
        )
      }
    >
      {!data ? (
        <Field label="Senha do backup" htmlFor="ck-pw" error={err}>
          <Input
            id="ck-pw"
            type="password"
            autoComplete="off"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            invalid={!!err}
          />
        </Field>
      ) : (
        <div className="space-y-3">
          <p className="text-[14px] text-ink">
            O arquivo abriu e está inteiro. Isto é o que tem nele:
          </p>
          <ul className="grid grid-cols-2 gap-2">
            {summarizeBackup(data).map((s) => (
              <li
                key={s.label}
                className="flex justify-between rounded-ctl bg-lav-clara px-3 py-2 text-[14px]"
              >
                <span className="text-ink-soft">{s.label}</span>
                <span className="t-data text-ink">{s.count}</span>
              </li>
            ))}
          </ul>
          <Callout tone="info">
            Para voltar a empresa inteira para este backup, fale com o suporte. A restauração é
            feita pela equipe do Evo, com a sua confirmação.
          </Callout>
        </div>
      )}
    </Modal>
  );
}

function Backups() {
  const [exporting, setExporting] = useState(false);
  const [check, setCheck] = useState<BackupFile | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const daily = useDailyBackups();
  const link = useDailyBackupLink();
  const last = daily.data?.[0];
  return (
    <Card className="p-5 sm:p-6">
      <CardHeader
        icon={<ShieldCheck className="h-[18px] w-[18px]" strokeWidth={1.75} />}
        title="Backup"
        subtitle={
          last
            ? `Última cópia diária: ${dailyBackupDate(last.name) ?? last.name}`
            : 'Baixe um arquivo cifrado com tudo da empresa.'
        }
        actions={last ? <Badge tone="sucesso">Protegido</Badge> : undefined}
      />
      <div className="mt-5 flex flex-wrap gap-2">
        <Button
          variant="primary"
          icon={<DownloadCloud className="h-4 w-4" strokeWidth={1.75} />}
          onClick={() => setExporting(true)}
        >
          Baixar backup agora
        </Button>
        <Button
          variant="secondary"
          icon={<FileCheck2 className="h-4 w-4" strokeWidth={1.75} />}
          onClick={() => input.current?.click()}
        >
          Conferir um arquivo
        </Button>
        <input
          ref={input}
          type="file"
          accept=".evo,.json,application/json"
          className="sr-only"
          aria-label="Arquivo de backup"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            try {
              setCheck(parseBackupFile(await f.text()));
            } catch (err) {
              toast.error(
                err instanceof BackupError ? err.message : 'Esse arquivo não é um backup do Evo.',
              );
            }
          }}
        />
      </div>

      <div className="mt-6 border-t border-[var(--line-light)] pt-5">
        <p className="t-h6 text-ink">Cópia diária automática</p>
        <p className="t-caption mt-1 text-ink-soft">
          Todo dia de madrugada o Evo guarda uma cópia da empresa num espaço privado. Ficam as 7
          últimas. Só o dono baixa.
        </p>
        {daily.isLoading ? (
          <p className="mt-3 text-[14px] text-ink-soft">Carregando…</p>
        ) : daily.isError ? (
          <LoadError
            message="Não deu para ver as cópias diárias."
            onRetry={() => void daily.refetch()}
          />
        ) : !daily.data?.length ? (
          <p className="mt-3 text-[14px] text-ink-soft">
            Nenhuma cópia ainda. A primeira sai na próxima madrugada.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-[var(--line-light)]">
            {daily.data.map((d) => (
              <li key={d.path} className="flex flex-wrap items-center gap-3 py-2.5 text-[14px]">
                <span className="t-data text-ink">{dailyBackupDate(d.name) ?? d.name}</span>
                {d.size ? <span className="t-data text-ink-soft">{kb(d.size)}</span> : null}
                <Button
                  size="sm"
                  variant="ghost"
                  className="ml-auto"
                  icon={<DownloadCloud className="h-4 w-4" strokeWidth={1.75} />}
                  loading={link.isPending && link.variables === d.path}
                  onClick={async () => {
                    try {
                      window.location.assign(await link.mutateAsync(d.path));
                    } catch (e) {
                      toast.error(errorText(e));
                    }
                  }}
                >
                  Baixar
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <ExportModal open={exporting} onClose={() => setExporting(false)} />
      <CheckModal
        key={check ? check.createdAt + check.payload.length : 'none'}
        file={check}
        onClose={() => setCheck(null)}
      />
    </Card>
  );
}

function ChangeLine({ e, onRevert }: { e: HistoryEntry; onRevert: (field?: string) => void }) {
  return (
    <dl className="mt-2 space-y-1 text-[13px]">
      {e.changes.map((c) => {
        const voltou = e.revertedFields.includes(c.field);
        return (
          <div key={c.field} className="flex flex-wrap items-center gap-x-2">
            <dt className="text-ink-soft">{c.label}:</dt>
            <dd className={cn(voltou && 'opacity-60')}>
              {e.table !== 'stock_movements' && (
                <>
                  <del className="text-erro-ink/80">
                    {historyValueText(c.field, c.before, c.beforeText)}
                  </del>{' '}
                  <span aria-hidden>→</span>
                  <span className="sr-only">passou para</span>{' '}
                </>
              )}
              <ins className="text-sucesso-ink no-underline">
                {historyValueText(c.field, c.after, c.afterText)}
              </ins>
            </dd>
            {voltou ? (
              <span className="t-caption text-ink-soft">voltou</span>
            ) : canRevertChange(e, c.field) && e.changes.length > 1 ? (
              <button
                type="button"
                className="t-caption text-indigo underline-offset-2 hover:underline"
                onClick={() => onRevert(c.field)}
              >
                Voltar este campo
              </button>
            ) : null}
          </div>
        );
      })}
    </dl>
  );
}

function HistoryTimeline() {
  const [f, setF] = useState<HistoryEntity | 'todos'>('todos');
  const entries = useHistoryEntries(f === 'todos' ? null : f);
  const retention = useHistoryRetention();
  const setRetention = useSetHistoryRetention();
  const revert = useRevertChange();
  const [ask, setAsk] = useState<{ e: HistoryEntry; field?: string } | null>(null);
  const list = entries.data ?? [];
  const campo = ask?.field ? ask.e.changes.find((c) => c.field === ask.field) : null;
  return (
    <Card className="p-5 sm:p-6">
      <CardHeader
        icon={<History className="h-[18px] w-[18px]" strokeWidth={1.75} />}
        title="Histórico de alterações"
        subtitle="Quem mudou o quê, com o antes e o depois."
        actions={
          <label className="flex items-center gap-2 text-[14px] text-ink-soft">
            Guardar por
            <Select
              aria-label="Por quanto tempo guardar o histórico"
              value={retention.data ?? 90}
              disabled={retention.isLoading || setRetention.isPending}
              onChange={(e) =>
                setRetention.mutate(Number(e.target.value) as HistoryRetention, {
                  onSuccess: () => toast.success('Prazo do histórico salvo'),
                  onError: (er) => toast.error(errorText(er)),
                })
              }
              className="h-10 w-auto"
            >
              {HISTORY_RETENTION_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {d} dias
                </option>
              ))}
            </Select>
          </label>
        }
      />
      <div className="mt-4">
        <FilterChips
          label="Filtrar histórico"
          value={f}
          onChange={setF}
          items={[
            { value: 'todos' as const, label: 'Tudo' },
            ...HISTORY_ENTITIES.map((k) => ({ value: k.id, label: k.label })),
          ]}
        />
      </div>
      {entries.isLoading ? (
        <p className="mt-4 text-[14px] text-ink-soft">Carregando…</p>
      ) : entries.isError ? (
        <div className="mt-4">
          <LoadError message={errorText(entries.error)} onRetry={() => void entries.refetch()} />
        </div>
      ) : list.length === 0 ? (
        <EmptyState
          title="Nada alterado ainda"
          description="Quando alguém mudar um produto, preço, estoque, cliente ou venda, aparece aqui."
        />
      ) : (
        <ol className="mt-4 space-y-3">
          {list.map((e) => (
            <li
              key={e.id}
              className={cn(
                'rounded-[14px] border border-[var(--line-light)] bg-white p-4',
                e.revertedAt && 'opacity-60',
              )}
            >
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="lavanda">{historyEntityLabel(e.entity)}</Badge>
                <span className="text-[15px] font-medium text-ink">{e.title}</span>
                <span className="t-caption ml-auto text-ink-soft">
                  {e.userName} · {dateTimeBR(e.createdAt)}
                </span>
              </div>
              <ChangeLine e={e} onRevert={(field) => setAsk({ e, field })} />
              {canRevertChange(e) && !e.revertedAt && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="mt-2"
                  icon={<RotateCcw className="h-4 w-4" strokeWidth={1.75} />}
                  onClick={() => setAsk({ e })}
                >
                  {e.changes.length > 1 ? 'Voltar tudo' : 'Voltar este campo'}
                </Button>
              )}
              {e.revertedAt && (
                <p className="t-caption mt-2 text-ink-soft">
                  Desfeito em {dateTimeBR(e.revertedAt)}.
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
      <ConfirmDialog
        open={!!ask}
        onClose={() => setAsk(null)}
        onConfirm={() => {
          if (!ask) return;
          revert.mutate(
            {
              id: ask.e.id,
              field:
                ask.field ?? (ask.e.changes.length === 1 ? ask.e.changes[0]?.field : undefined),
            },
            {
              onSuccess: () =>
                toast.success('Voltou para como era antes', { description: ask.e.title }),
              onError: (er) => toast.error(errorText(er)),
            },
          );
        }}
        title={campo ? `Voltar “${campo.label}”?` : 'Voltar esta alteração?'}
        description={
          ask
            ? campo
              ? `${ask.e.title}: ${campo.label} volta a ser ${historyValueText(campo.field, campo.before, campo.beforeText)}. A volta também fica no histórico.`
              : `${ask.e.title} volta a ser como era antes de ${dateTimeBR(ask.e.createdAt)}. A volta também fica no histórico.`
            : ''
        }
        confirmLabel="Voltar"
      />
    </Card>
  );
}

/** Aba "Segurança" de Configurações (F4 T11). Só o dono; recurso do Deluxe. */
export function SecurityTab() {
  const allowed = useFeature('backup-diario');
  if (!allowed)
    return (
      <Card className="p-5 sm:p-6">
        <CardHeader
          icon={<Lock className="h-[18px] w-[18px]" strokeWidth={1.75} />}
          title="Backup diário e histórico de alterações"
          subtitle="Volte atrás em qualquer mudança e guarde uma cópia cifrada da empresa."
          actions={<Badge tone="lavanda">Deluxe</Badge>}
        />
        <div className="mt-5">
          <Button variant="primary" href="/planos">
            Ver planos
          </Button>
        </div>
      </Card>
    );
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Backups />
      <HistoryTimeline />
    </div>
  );
}
