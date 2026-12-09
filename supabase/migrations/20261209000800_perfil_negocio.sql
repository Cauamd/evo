-- F3 T4: perfil do negócio (tipo, jeitos de vender, tamanho do time, dores e como chamar o cliente).
-- companies.segment ganha os tipos que faltavam (oficina, produção e outro).

alter table public.companies drop constraint companies_segment_check;
alter table public.companies add constraint companies_segment_check
  check (segment in ('commerce', 'food', 'beauty', 'services', 'autonomous', 'resale', 'repair', 'production', 'other'));

alter table public.companies
  add column segment_other text check (segment_other is null or length(segment_other) <= 60),
  add column sales_channels text[] not null default '{}' check (sales_channels <@ array['counter', 'social', 'online', 'order']),
  add column pains text[] not null default '{}' check (pains <@ array['stock', 'profit', 'collect', 'contacts', 'team']),
  add column team_size text check (team_size is null or team_size in ('solo', '1-3', '4-plus')),
  add column customer_term text not null default 'auto' check (customer_term in ('auto', 'cliente', 'paciente', 'aluno')),
  add column profile_done_at timestamptz;

grant update (segment_other, sales_channels, pains, team_size, customer_term, profile_done_at) on public.companies to authenticated;
