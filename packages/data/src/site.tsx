import { parseSiteContent, siteContentPayload, type Json, type SiteContent, type SiteModelId } from '@evo/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useCompany } from './company';
import { DataError, fail } from './errors';

/** Site do negócio (F4 T10). Null enquanto o dono não salvou. */
export interface CompanySite {
  id: string;
  slug: string;
  model: SiteModelId;
  content: SiteContent;
  published: boolean;
  publishedAt: string | null;
}

export interface SiteLead {
  id: string;
  name: string;
  phone: string;
  message: string;
  readAt: string | null;
  createdAt: string;
}

export function useSite() {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['site', companyId],
    enabled: !!companyId,
    queryFn: async (): Promise<CompanySite | null> => {
      const { data, error } = await client
        .from('sites')
        .select('id, slug, model, content, published, published_at')
        .eq('company_id', companyId!)
        .maybeSingle();
      if (error) fail(error);
      if (!data) return null;
      return {
        id: data.id,
        slug: data.slug,
        model: data.model as SiteModelId,
        content: parseSiteContent(data.content),
        published: data.published,
        publishedAt: data.published_at,
      };
    },
  });
}

export function useSaveSite() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (input: { slug: string; model: SiteModelId; content: SiteContent }) => {
      const { error } = await client.rpc('save_site', {
        p_company: companyId!,
        p_slug: input.slug,
        p_model: input.model,
        p_content: siteContentPayload(input.content) as unknown as Json,
      });
      if (error) fail(error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['site', companyId] }),
  });
}

export function useSetSitePublished() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async (published: boolean) => {
      const { error } = await client.rpc('set_site_published', { p_company: companyId!, p_published: published });
      if (error) fail(error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['site', companyId] }),
  });
}

/** Mensagens do formulário de contato (dono e quem vê Clientes). */
export function useSiteLeads(enabled = true) {
  const { client, active } = useCompany();
  const companyId = active?.id ?? null;
  return useQuery({
    queryKey: ['site-leads', companyId],
    enabled: !!companyId && enabled,
    queryFn: async (): Promise<SiteLead[]> => {
      const { data, error } = await client
        .from('site_leads')
        .select('id, name, phone, message, read_at, created_at')
        .eq('company_id', companyId!)
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) fail(error);
      return (data ?? []).map((l) => ({ id: l.id, name: l.name, phone: l.phone, message: l.message, readAt: l.read_at, createdAt: l.created_at }));
    },
  });
}

export function useMarkSiteLeadsRead() {
  const { client, active } = useCompany();
  const qc = useQueryClient();
  const companyId = active?.id ?? null;
  return useMutation({
    mutationFn: async () => {
      const { error } = await client.rpc('mark_site_leads_read', { p_company: companyId! });
      if (error) fail(error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['site-leads', companyId] }),
  });
}

/** Envia uma foto da galeria (Deluxe) e devolve a URL pública. */
export function useUploadSiteImage() {
  const { client, active } = useCompany();
  return useMutation({
    mutationFn: async ({ body, contentType }: { body: Blob | ArrayBuffer; contentType: 'image/jpeg' | 'image/png' | 'image/webp' }) => {
      if (!active) throw new DataError('Escolha uma empresa primeiro.');
      const nome = `${active.id}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.${contentType.split('/')[1]}`;
      const { error } = await client.storage.from('site-images').upload(nome, body, { contentType, upsert: false });
      if (error) throw new DataError('Não deu para enviar a foto. Use JPG, PNG ou WEBP de até 2 MB.');
      return client.storage.from('site-images').getPublicUrl(nome).data.publicUrl;
    },
  });
}

