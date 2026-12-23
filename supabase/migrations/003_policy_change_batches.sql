-- ============================================================================
-- 003: Hospital Policy Bulk Revision Batches & Rollback Audit Log
-- 院内規定変更に伴う全レジメン一括改訂の監査ログ・ワンクリック一括ロールバック基盤
-- ============================================================================

create table if not exists public.policy_change_batches (
  id uuid primary key default gen_random_uuid(),
  rule_type text not null check (rule_type in ('text_replace', 'callout_sync', 'theme_sync')),
  summary text not null,
  rule_payload jsonb not null default '{}'::jsonb,
  affected_count integer not null default 0,
  affected_regimen_ids uuid[] not null default '{}',
  rollback_snapshots jsonb not null default '[]'::jsonb,
  rolled_back_at timestamptz,
  executed_by uuid references auth.users(id) on delete set null,
  executed_at timestamptz not null default now()
);

create index if not exists idx_policy_change_batches_executed_at
  on public.policy_change_batches (executed_at desc);
create index if not exists idx_policy_change_batches_executed_by
  on public.policy_change_batches (executed_by);

revoke all on public.policy_change_batches from anon;
grant select, insert, update on public.policy_change_batches to authenticated;

alter table public.policy_change_batches enable row level security;

drop policy if exists "Admins and editors can view policy batches" on public.policy_change_batches;
create policy "Admins and editors can view policy batches"
  on public.policy_change_batches for select
  to authenticated
  using ((select private.current_user_role()) in ('admin', 'editor'));

drop policy if exists "Only admins can insert policy batches" on public.policy_change_batches;
create policy "Only admins can insert policy batches"
  on public.policy_change_batches for insert
  to authenticated
  with check ((select private.current_user_role()) = 'admin');

drop policy if exists "Only admins can update policy batches" on public.policy_change_batches;
create policy "Only admins can update policy batches"
  on public.policy_change_batches for update
  to authenticated
  using ((select private.current_user_role()) = 'admin')
  with check ((select private.current_user_role()) = 'admin');
