-- Codevaible Supabase Schema for Project: xvupjdemgqwyvkaecvhw (ap-northeast-1)
-- Non-destructive migration-safe SQL: Run in Supabase Dashboard -> SQL Editor

-- 1. User Profiles Table (includes standard profile columns + learning telemetry)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  full_name text,
  avatar_url text,
  name text not null default 'Learner',
  email text not null default '',
  avatar text,
  level integer not null default 1 check (level >= 1),
  xp integer not null default 50 check (xp >= 0),
  streak integer not null default 1 check (streak >= 0),
  last_active_date text not null default to_char(now() at time zone 'utc', 'YYYY-MM-DD'),
  joined_date text not null default to_char(now() at time zone 'utc', 'YYYY-MM-DD'),
  settings jsonb not null default '{"theme":"dark","editorFontSize":14,"editorTheme":"dark","autoRun":true}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Additive upgrades if an earlier version of public.profiles already exists (never drops tables)
alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists full_name text;
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists name text not null default 'Learner';
alter table public.profiles add column if not exists email text not null default '';
alter table public.profiles add column if not exists avatar text;
alter table public.profiles add column if not exists level integer not null default 1;
alter table public.profiles add column if not exists xp integer not null default 50;
alter table public.profiles add column if not exists streak integer not null default 1;
alter table public.profiles add column if not exists last_active_date text not null default to_char(now() at time zone 'utc', 'YYYY-MM-DD');
alter table public.profiles add column if not exists joined_date text not null default to_char(now() at time zone 'utc', 'YYYY-MM-DD');
alter table public.profiles add column if not exists settings jsonb not null default '{"theme":"dark","editorFontSize":14,"editorTheme":"dark","autoRun":true}'::jsonb;
alter table public.profiles add column if not exists created_at timestamptz not null default now();
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

-- Case-insensitive unique username index (ignores null usernames)
create unique index if not exists profiles_username_lower_unique_idx
  on public.profiles (lower(username))
  where username is not null;

-- 2. Code Lab Projects Table
create table if not exists public.projects (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  language text not null default 'html',
  files jsonb not null default '[]'::jsonb,
  created_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint
);

create index if not exists projects_user_id_idx on public.projects(user_id);

-- 3. Enable Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.projects enable row level security;

-- Profiles RLS Policies (strictly owner-scoped; anonymous users have zero access)
drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Projects RLS Policies (strictly owner-scoped)
drop policy if exists "Users can view their own projects" on public.projects;
create policy "Users can view their own projects"
  on public.projects for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own projects" on public.projects;
create policy "Users can insert their own projects"
  on public.projects for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own projects" on public.projects;
create policy "Users can update their own projects"
  on public.projects for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own projects" on public.projects;
create policy "Users can delete their own projects"
  on public.projects for delete
  to authenticated
  using (auth.uid() = user_id);

-- 4. Auto-create Profile on New Auth User Signup (populating full_name & unique username)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_full_name text;
  v_username text;
  v_avatar text;
begin
  v_full_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    split_part(coalesce(new.email, 'learner'), '@', 1)
  );

  v_username := nullif(lower(trim(coalesce(new.raw_user_meta_data ->> 'username', ''))), '');
  v_avatar := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'picture'), '')
  );

  insert into public.profiles (
    id,
    username,
    full_name,
    avatar_url,
    name,
    email,
    avatar,
    created_at,
    updated_at
  )
  values (
    new.id,
    v_username,
    v_full_name,
    v_avatar,
    v_full_name,
    coalesce(new.email, ''),
    v_avatar,
    now(),
    now()
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 5. Safe Username Uniqueness Check RPC (returns boolean only; never exposes profile rows to anon)
create or replace function public.is_username_available(
  candidate_username text,
  exclude_user_id uuid default null
)
returns boolean
language sql
security definer
set search_path = public
as $$
  select not exists (
    select 1
    from public.profiles p
    where lower(p.username) = lower(trim(candidate_username))
      and (exclude_user_id is null or p.id <> exclude_user_id)
  );
$$;

revoke all on function public.is_username_available(text, uuid) from public;
grant execute on function public.is_username_available(text, uuid) to anon, authenticated;

-- 6. Enable Supabase Realtime for profiles and projects
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'profiles'
  ) then
    alter publication supabase_realtime add table public.profiles;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'projects'
  ) then
    alter publication supabase_realtime add table public.projects;
  end if;
end $$;
