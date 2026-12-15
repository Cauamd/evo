// Cópia diária (ADR 0031): o pg_cron chama esta função com o cabeçalho x-cron-key.
// Para cada empresa com o recurso 'backup-diario', grava backups/<empresa>/<aaaa-mm-dd>.json.gz e guarda as 7 últimas.
// Segredos: BACKUP_CRON_KEY (aqui, nas secrets das Edge Functions) igual ao `backup_cron_key` do Vault.
import { adminClient, json } from '../_shared/asaas.ts';

const KEEP = 7;

async function gzip(text: string): Promise<Uint8Array> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Compara sem vazar o tamanho do acerto pelo tempo. */
function sameKey(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405);
  const expected = Deno.env.get('BACKUP_CRON_KEY') ?? '';
  const got = req.headers.get('x-cron-key') ?? '';
  if (!expected || !sameKey(got, expected)) return json({ error: 'Não autorizado.' }, 401);

  const db = adminClient();
  const { data: ids, error } = await db.rpc('backup_companies_due');
  if (error) return json({ error: error.message }, 500);

  const day = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
  let ok = 0;
  const failed: string[] = [];
  for (const company of (ids ?? []) as string[]) {
    try {
      const { data: payload, error: e1 } = await db.rpc('backup_payload_service', {
        p_company: company,
      });
      if (e1) throw e1;
      const body = await gzip(JSON.stringify(payload));
      const { error: e2 } = await db.storage
        .from('backups')
        .upload(`${company}/${day}.json.gz`, body, {
          contentType: 'application/gzip',
          upsert: true,
        });
      if (e2) throw e2;
      const { data: files } = await db.storage
        .from('backups')
        .list(company, { limit: 100, sortBy: { column: 'name', order: 'desc' } });
      const old = (files ?? [])
        .filter((f) => f.name.endsWith('.json.gz'))
        .slice(KEEP)
        .map((f) => `${company}/${f.name}`);
      if (old.length) await db.storage.from('backups').remove(old);
      ok++;
    } catch (e) {
      console.error('daily-backup', company, e instanceof Error ? e.message : e);
      failed.push(company);
    }
  }
  return json({ day, ok, failed: failed.length });
});
