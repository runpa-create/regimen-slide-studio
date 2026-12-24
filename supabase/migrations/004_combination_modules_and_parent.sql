-- ============================================================================
-- 004: Combination Regimen Parent Lineage & Custom Combination Drug Modules
-- 既存レジメンからの併用療法派生紐づけ（親子関係）＆院内カスタム併用モジュール管理
-- ============================================================================

-- 1. Parent-child lineage columns on public.regimens
alter table public.regimens
  add column if not exists parent_regimen_id uuid references public.regimens(id) on delete set null;

alter table public.regimens
  add column if not exists parent_protocol_number text;

create index if not exists idx_regimens_parent_regimen_id
  on public.regimens (parent_regimen_id);

-- 2. Admin-managed custom combination drug modules
create table if not exists public.combination_drug_modules (
  id uuid primary key default gen_random_uuid(),
  module_key text not null unique,
  name text not null,
  drug_name text not null,
  category text not null default 'other'
    check (category in ('anti_vegf', 'ici', 'anti_egfr', 'oral_tki', 'oral_chemo', 'her2_adc', 'cytotoxic', 'other')),
  config_json jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_combination_drug_modules_category
  on public.combination_drug_modules (category);
create index if not exists idx_combination_drug_modules_updated_at
  on public.combination_drug_modules (updated_at desc);

revoke all on public.combination_drug_modules from anon;
grant select, insert, update, delete on public.combination_drug_modules to authenticated;

alter table public.combination_drug_modules enable row level security;

drop policy if exists "Authenticated users can view combination modules" on public.combination_drug_modules;
create policy "Authenticated users can view combination modules"
  on public.combination_drug_modules for select
  to authenticated
  using (true);

drop policy if exists "Admins and editors can insert combination modules" on public.combination_drug_modules;
create policy "Admins and editors can insert combination modules"
  on public.combination_drug_modules for insert
  to authenticated
  with check ((select private.current_user_role()) in ('admin', 'editor'));

drop policy if exists "Admins and editors can update combination modules" on public.combination_drug_modules;
create policy "Admins and editors can update combination modules"
  on public.combination_drug_modules for update
  to authenticated
  using ((select private.current_user_role()) in ('admin', 'editor'))
  with check ((select private.current_user_role()) in ('admin', 'editor'));

drop policy if exists "Only admins can delete combination modules" on public.combination_drug_modules;
create policy "Only admins can delete combination modules"
  on public.combination_drug_modules for delete
  to authenticated
  using ((select private.current_user_role()) = 'admin');
