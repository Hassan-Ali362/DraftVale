-- Ajaia Workspace — initial schema
-- Tables: profiles, documents, document_shares
-- Security model: every table has RLS enabled. Cross-table permission checks
-- go through SECURITY DEFINER helper functions so policies never query a table
-- whose own policies query back (which is what causes "infinite recursion
-- detected in policy" errors).

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.share_permission as enum ('viewer', 'editor');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  email        text not null unique,
  display_name text check (char_length(display_name) <= 80),
  created_at   timestamptz not null default now()
);

create table if not exists public.documents (
  id         uuid primary key default gen_random_uuid(),
  title      text not null default 'Untitled' check (char_length(title) between 1 and 200),
  content    jsonb not null default '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb,
  owner_id   uuid not null references public.profiles (id) on delete cascade,
  version    integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint documents_content_is_doc check (jsonb_typeof(content) = 'object' and content->>'type' = 'doc'),
  constraint documents_content_size check (pg_column_size(content) <= 1048576)
);

create table if not exists public.document_shares (
  id                  uuid primary key default gen_random_uuid(),
  document_id         uuid not null references public.documents (id) on delete cascade,
  shared_with_user_id uuid not null references public.profiles (id) on delete cascade,
  permission          public.share_permission not null default 'viewer',
  created_at          timestamptz not null default now(),
  constraint document_shares_unique unique (document_id, shared_with_user_id)
);

create index if not exists documents_owner_updated_idx on public.documents (owner_id, updated_at desc);
create index if not exists document_shares_user_idx on public.document_shares (shared_with_user_id);
-- (document_id, shared_with_user_id) is already covered by the unique constraint's index.

-- ---------------------------------------------------------------------------
-- Profile provisioning: one profile per auth user, created by trigger.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    lower(new.email),
    nullif(left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 80), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Permission helpers (SECURITY DEFINER => bypass RLS => no policy recursion).
-- They only ever answer about the *calling* user (auth.uid()).
-- ---------------------------------------------------------------------------
create or replace function public.is_document_owner(doc_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.documents d
    where d.id = doc_id and d.owner_id = auth.uid()
  );
$$;

create or replace function public.document_share_permission(doc_id uuid)
returns public.share_permission
language sql
stable
security definer
set search_path = ''
as $$
  select s.permission from public.document_shares s
  where s.document_id = doc_id and s.shared_with_user_id = auth.uid();
$$;

-- Can the caller see this profile? Yes for yourself, and for anyone you are
-- connected to through a document (owner <-> collaborator).
create or replace function public.can_view_profile(profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select profile_id = auth.uid()
    or exists (
      select 1
      from public.document_shares s
      join public.documents d on d.id = s.document_id
      where (d.owner_id = auth.uid() and s.shared_with_user_id = profile_id)
         or (s.shared_with_user_id = auth.uid() and d.owner_id = profile_id)
    );
$$;

-- Exact-match lookup used by the share dialog. Prevents enumerating the
-- profiles table: you must already know the full email address.
create or replace function public.find_profile_by_email(lookup_email text)
returns table (id uuid, email text, display_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.email, p.display_name
  from public.profiles p
  where auth.uid() is not null
    and p.email = lower(trim(lookup_email))
  limit 1;
$$;

revoke all on function public.find_profile_by_email(text) from public, anon;
grant execute on function public.find_profile_by_email(text) to authenticated;
revoke all on function public.is_document_owner(uuid) from public, anon;
grant execute on function public.is_document_owner(uuid) to authenticated;
revoke all on function public.document_share_permission(uuid) from public, anon;
grant execute on function public.document_share_permission(uuid) to authenticated;
revoke all on function public.can_view_profile(uuid) from public, anon;
grant execute on function public.can_view_profile(uuid) to authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Document write guard: ownership is immutable, timestamps/version are
-- server-controlled. Editors may change title and content only.
-- ---------------------------------------------------------------------------
create or replace function public.documents_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.owner_id is distinct from old.owner_id then
    raise exception 'Document ownership cannot be changed' using errcode = '42501';
  end if;
  new.id := old.id;
  new.created_at := old.created_at;
  new.updated_at := now();
  new.version := old.version + 1;
  return new;
end;
$$;

drop trigger if exists documents_before_update on public.documents;
create trigger documents_before_update
  before update on public.documents
  for each row execute function public.documents_before_update();

create or replace function public.documents_before_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.created_at := now();
  new.updated_at := now();
  new.version := 1;
  return new;
end;
$$;

drop trigger if exists documents_before_insert on public.documents;
create trigger documents_before_insert
  before insert on public.documents
  for each row execute function public.documents_before_insert();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.documents enable row level security;
alter table public.document_shares enable row level security;

-- profiles
drop policy if exists "profiles_select_connected" on public.profiles;
create policy "profiles_select_connected" on public.profiles
  for select to authenticated
  using (public.can_view_profile(id));

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());
-- No insert/delete policies: rows are created by trigger and removed by cascade.

-- Only display_name is user-editable.
revoke update on public.profiles from authenticated;
grant update (display_name) on public.profiles to authenticated;

-- documents
drop policy if exists "documents_select_owner_or_shared" on public.documents;
create policy "documents_select_owner_or_shared" on public.documents
  for select to authenticated
  using (owner_id = auth.uid() or public.document_share_permission(id) is not null);

drop policy if exists "documents_insert_owner" on public.documents;
create policy "documents_insert_owner" on public.documents
  for insert to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "documents_update_owner_or_editor" on public.documents;
create policy "documents_update_owner_or_editor" on public.documents
  for update to authenticated
  using (owner_id = auth.uid() or public.document_share_permission(id) = 'editor')
  with check (owner_id = auth.uid() or public.document_share_permission(id) = 'editor');

drop policy if exists "documents_delete_owner" on public.documents;
create policy "documents_delete_owner" on public.documents
  for delete to authenticated
  using (owner_id = auth.uid());

-- Column-level privileges: clients may only write title and content.
revoke insert, update on public.documents from authenticated;
grant insert (title, content, owner_id) on public.documents to authenticated;
grant update (title, content) on public.documents to authenticated;

-- document_shares
drop policy if exists "shares_select_owner_or_recipient" on public.document_shares;
create policy "shares_select_owner_or_recipient" on public.document_shares
  for select to authenticated
  using (shared_with_user_id = auth.uid() or public.is_document_owner(document_id));

drop policy if exists "shares_insert_owner" on public.document_shares;
create policy "shares_insert_owner" on public.document_shares
  for insert to authenticated
  with check (public.is_document_owner(document_id) and shared_with_user_id <> auth.uid());

drop policy if exists "shares_update_owner" on public.document_shares;
create policy "shares_update_owner" on public.document_shares
  for update to authenticated
  using (public.is_document_owner(document_id))
  with check (public.is_document_owner(document_id) and shared_with_user_id <> auth.uid());

drop policy if exists "shares_delete_owner" on public.document_shares;
create policy "shares_delete_owner" on public.document_shares
  for delete to authenticated
  using (public.is_document_owner(document_id));

revoke update on public.document_shares from authenticated;
grant update (permission) on public.document_shares to authenticated;

-- anon gets nothing.
revoke all on public.profiles, public.documents, public.document_shares from anon;
