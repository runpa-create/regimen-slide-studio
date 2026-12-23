-- ============================================================================
-- Regimen Slide Studio — Supabase Database Schema & Row Level Security (RLS)
-- 抗がん剤レジメン管理者向け マルチレジメン管理・承認・改訂履歴スキーマ
-- ============================================================================

-- 1. Staff Profiles & Role Management
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null default '',
  department text not null default '薬剤部',
  role text not null default 'editor' check (role in ('admin', 'editor', 'viewer')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Helper function (SECURITY DEFINER avoids recursive RLS lookup on profiles)
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select role from public.profiles where id = auth.uid()),
    'viewer'
  );
$$;

-- Auto-create profile when a new user registers via Supabase Auth
-- The very first registered account automatically receives 'admin' role.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_first_user boolean;
begin
  select not exists (select 1 from public.profiles) into is_first_user;
  insert into public.profiles (id, email, display_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(coalesce(new.email, 'user'), '@', 1)),
    case when is_first_user then 'admin' else 'editor' end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Regimens Master Table
create table if not exists public.regimens (
  id uuid primary key default gen_random_uuid(),
  protocol_number text not null,
  regimen_name text not null,
  cancer_type text not null default '',
  category text not null default '消化器'
    check (category in ('消化器', '泌尿器', '呼吸器', '血液', '乳腺', '婦人科', '頭頸部', 'その他')),
  status text not null default 'draft'
    check (status in ('draft', 'review', 'approved', 'archived')),
  version integer not null default 1,
  deck_json jsonb not null,
  source_document text not null default '',
  change_note text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_regimens_protocol_number on public.regimens (protocol_number);
create index if not exists idx_regimens_status on public.regimens (status);
create index if not exists idx_regimens_category on public.regimens (category);
create index if not exists idx_regimens_updated_at on public.regimens (updated_at desc);

-- 3. Immutable Revision History (Audit Trail)
create table if not exists public.regimen_versions (
  id uuid primary key default gen_random_uuid(),
  regimen_id uuid not null references public.regimens(id) on delete cascade,
  version integer not null,
  status text not null,
  change_note text not null default '',
  deck_json jsonb not null,
  saved_by uuid references auth.users(id) on delete set null,
  saved_at timestamptz not null default now()
);

create index if not exists idx_regimen_versions_regimen_id
  on public.regimen_versions (regimen_id, version desc);

-- Auto-update timestamps & record audit snapshot on every insert/update
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_regimens_updated_at on public.regimens;
create trigger trg_regimens_updated_at
  before update on public.regimens
  for each row execute function public.touch_updated_at();

create or replace function public.record_regimen_version()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (tg_op = 'INSERT') or
     (new.deck_json is distinct from old.deck_json) or
     (new.status is distinct from old.status) or
     (new.version is distinct from old.version) then
    insert into public.regimen_versions (
      regimen_id, version, status, change_note, deck_json, saved_by
    ) values (
      new.id, new.version, new.status, coalesce(new.change_note, ''), new.deck_json, auth.uid()
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_regimens_version_snapshot on public.regimens;
create trigger trg_regimens_version_snapshot
  after insert or update on public.regimens
  for each row execute function public.record_regimen_version();

-- 4. Enable Row Level Security (Zero-Trust: anon has ZERO access)
alter table public.profiles enable row level security;
alter table public.regimens enable row level security;
alter table public.regimen_versions enable row level security;

-- Profiles policies
drop policy if exists "Authenticated users can view profiles" on public.profiles;
create policy "Authenticated users can view profiles"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "Users can update own profile name/department" on public.profiles;
create policy "Users can update own profile name/department"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id and role = public.current_user_role());

drop policy if exists "Admins can update any profile" on public.profiles;
create policy "Admins can update any profile"
  on public.profiles for update
  to authenticated
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

-- Regimens policies
drop policy if exists "Admins and editors can view all regimens" on public.regimens;
create policy "Admins and editors can view all regimens"
  on public.regimens for select
  to authenticated
  using (
    public.current_user_role() in ('admin', 'editor')
    or status = 'approved'
  );

drop policy if exists "Admins and editors can insert regimens" on public.regimens;
create policy "Admins and editors can insert regimens"
  on public.regimens for insert
  to authenticated
  with check (
    public.current_user_role() in ('admin', 'editor')
    and (public.current_user_role() = 'admin' or status in ('draft', 'review'))
  );

drop policy if exists "Admins and editors can update regimens" on public.regimens;
create policy "Admins and editors can update regimens"
  on public.regimens for update
  to authenticated
  using (
    public.current_user_role() = 'admin'
    or (public.current_user_role() = 'editor' and status in ('draft', 'review'))
  )
  with check (
    public.current_user_role() = 'admin'
    or (public.current_user_role() = 'editor' and status in ('draft', 'review'))
  );

drop policy if exists "Only admins can delete regimens" on public.regimens;
create policy "Only admins can delete regimens"
  on public.regimens for delete
  to authenticated
  using (public.current_user_role() = 'admin');

-- Regimen Versions policies
drop policy if exists "Authenticated users can view permitted version history" on public.regimen_versions;
create policy "Authenticated users can view permitted version history"
  on public.regimen_versions for select
  to authenticated
  using (
    public.current_user_role() in ('admin', 'editor')
    or exists (
      select 1 from public.regimens r
      where r.id = regimen_id and r.status = 'approved'
    )
  );

-- 5. Optional Private Storage Bucket for slide diagram images (Slide 6 etc.)
insert into storage.buckets (id, name, public)
values ('regimen-assets', 'regimen-assets', false)
on conflict (id) do nothing;

drop policy if exists "Authenticated users can read regimen assets" on storage.objects;
create policy "Authenticated users can read regimen assets"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'regimen-assets');

drop policy if exists "Admins and editors can upload regimen assets" on storage.objects;
create policy "Admins and editors can upload regimen assets"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'regimen-assets'
    and public.current_user_role() in ('admin', 'editor')
  );
