-- Consolidate the two UPDATE policies on public.profiles into one permissive policy
drop policy if exists "Users can update own profile name/department" on public.profiles;
drop policy if exists "Admins can update any profile" on public.profiles;

create policy "Users update own profile or admins update any"
  on public.profiles for update
  to authenticated
  using (
    (select auth.uid()) = id
    or (select private.current_user_role()) = 'admin'
  )
  with check (
    (select private.current_user_role()) = 'admin'
    or ((select auth.uid()) = id and role = (select private.current_user_role()))
  );

-- Add covering indexes for user reference foreign keys
create index if not exists idx_regimens_created_by on public.regimens (created_by);
create index if not exists idx_regimens_updated_by on public.regimens (updated_by);
create index if not exists idx_regimens_approved_by on public.regimens (approved_by);
create index if not exists idx_regimen_versions_saved_by on public.regimen_versions (saved_by);
