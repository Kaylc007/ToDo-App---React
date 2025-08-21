-- ============================================================
--  Extensions
--  - pgcrypto for gen_random_uuid()
--  - pg_cron is optional (for auto-purge)
-- ============================================================
create extension if not exists pgcrypto;
-- create extension if not exists pg_cron; -- optional; see Auto-purge section


-- ============================================================
--  TABLES (Lists, Todos) + columns we rely on
--    * UUID PKs
--    * Soft-delete via deleted_at
--    * created_at / updated_at stamps
-- ============================================================

-- Lists
create table if not exists public.lists (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  name       text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Todos
create table if not exists public.todos (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  list_id    uuid not null references public.lists (id) on delete cascade,
  text       text not null,
  due_date   date,
  position   integer not null default 0,
  completed  boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- If tables already existed, ensure required columns exist
alter table public.lists
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists deleted_at timestamptz;

alter table public.todos
  add column if not exists completed boolean not null default false,
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists deleted_at timestamptz;


-- ============================================================
--  Helpful Indexes
-- ============================================================
create index if not exists idx_lists_user_deleted
  on public.lists (user_id, deleted_at);

create index if not exists idx_todos_user_list_deleted
  on public.todos (user_id, list_id, deleted_at);

create index if not exists idx_todos_list_position
  on public.todos (list_id, position);

-- Speeds up trash lookups
create index if not exists idx_lists_deleted_notnull
  on public.lists (deleted_at) where deleted_at is not null;

create index if not exists idx_todos_deleted_notnull
  on public.todos (deleted_at) where deleted_at is not null;


-- ============================================================
--  updated_at trigger (auto-touch on write)
-- ============================================================
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end
$$;

drop trigger if exists trg_touch_lists on public.lists;
create trigger trg_touch_lists
before update on public.lists
for each row execute function public.touch_updated_at();

drop trigger if exists trg_touch_todos on public.todos;
create trigger trg_touch_todos
before update on public.todos
for each row execute function public.touch_updated_at();


-- ============================================================
--  RLS (Row Level Security) + Policies
--    Allow users to access only their own rows.
-- ============================================================
alter table public.lists enable row level security;
alter table public.todos enable row level security;

-- SELECT
drop policy if exists lists_select_own on public.lists;
create policy lists_select_own
  on public.lists for select
  using (auth.uid() = user_id);

drop policy if exists todos_select_own on public.todos;
create policy todos_select_own
  on public.todos for select
  using (auth.uid() = user_id);

-- INSERT
drop policy if exists lists_insert_own on public.lists;
create policy lists_insert_own
  on public.lists for insert
  with check (auth.uid() = user_id);

drop policy if exists todos_insert_own on public.todos;
create policy todos_insert_own
  on public.todos for insert
  with check (auth.uid() = user_id);

-- UPDATE
drop policy if exists lists_update_own on public.lists;
create policy lists_update_own
  on public.lists for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists todos_update_own on public.todos;
create policy todos_update_own
  on public.todos for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- DELETE (only needed for “Purge” hard-deletes)
drop policy if exists lists_delete_own on public.lists;
create policy lists_delete_own
  on public.lists for delete
  using (auth.uid() = user_id);

drop policy if exists todos_delete_own on public.todos;
create policy todos_delete_own
  on public.todos for delete
  using (auth.uid() = user_id);


-- ============================================================
--  OPTIONAL: Cascade soft-delete from List -> Todos
--  If a list gets soft-deleted (deleted_at set), mark its todos too.
--  (Your app already does this; keep this as a safety net.)
-- ============================================================
create or replace function public.soft_delete_list_cascade()
returns trigger
language plpgsql
as $$
begin
  if new.deleted_at is not null and old.deleted_at is null then
    update public.todos
       set deleted_at = new.deleted_at
     where list_id = new.id
       and deleted_at is null;
  end if;
  return new;
end
$$;

drop trigger if exists trg_soft_delete_list_cascade on public.lists;
create trigger trg_soft_delete_list_cascade
after update of deleted_at on public.lists
for each row execute function public.soft_delete_list_cascade();


-- ============================================================
--  OPTIONAL RPCs for Trash (“Restore All / Purge All”)
--  Used by your TrashPanel for fast, single-call operations.
-- ============================================================
create or replace function public.trash_restore_all(p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lists int := 0;
  v_todos int := 0;
begin
  update public.lists
     set deleted_at = null
   where user_id = p_user
     and deleted_at is not null;
  get diagnostics v_lists = row_count;

  update public.todos
     set deleted_at = null
   where user_id = p_user
     and deleted_at is not null;
  get diagnostics v_todos = row_count;

  return jsonb_build_object('restoredLists', v_lists, 'restoredTodos', v_todos);
end
$$;

create or replace function public.trash_purge_all(p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lists int := 0;
  v_todos int := 0;
begin
  delete from public.todos
   where user_id = p_user
     and deleted_at is not null;
  get diagnostics v_todos = row_count;

  delete from public.lists
   where user_id = p_user
     and deleted_at is not null;
  get diagnostics v_lists = row_count;

  return jsonb_build_object('purgedLists', v_lists, 'purgedTodos', v_todos);
end
$$;


-- ============================================================
--  OPTIONAL RPC: Move a todo to another list (same user)
-- ============================================================
create or replace function public.todo_move_to_list(
  p_user uuid,
  p_todo uuid,
  p_target_list uuid
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  _ok boolean;
begin
  -- ensure both the todo and target list belong to the same user
  select exists (
    select 1 from public.todos t
    join public.lists L on L.id = p_target_list
   where t.id = p_todo
     and t.user_id = p_user
     and L.user_id = p_user
  ) into _ok;

  if not _ok then
    raise exception 'Not allowed';
  end if;

  update public.todos
     set list_id = p_target_list
   where id = p_todo
     and user_id = p_user;
end
$$;


-- ============================================================
--  OPTIONAL: Auto-purge job (delete trashed rows older than N days)
--  Requires pg_cron extension enabled at the top.
-- ============================================================
create or replace procedure public.purge_trash(p_days int default 30)
language sql
as $$
  delete from public.todos
   where deleted_at is not null
     and deleted_at < now() - (p_days || ' days')::interval;

  delete from public.lists
   where deleted_at is not null
     and deleted_at < now() - (p_days || ' days')::interval;
$$;

-- Uncomment to schedule daily auto-purge at 03:10 UTC
-- select cron.schedule('purge_trash_daily','10 3 * * *', $$ call public.purge_trash(30); $$);


-- ============================================================
--  (Optional) Views for convenience
-- ============================================================
create or replace view public.v_active_lists as
  select * from public.lists where deleted_at is null;

create or replace view public.v_active_todos as
  select * from public.todos where deleted_at is null;


-- ============================================================
--  Tiny Seed (Replace the uuids with your test user)
--  Tip: You can grab your user id from Supabase Auth → Users.
-- ============================================================
do $$
declare
  v_user uuid := null;  -- << set this to your test user id to seed locally >>
  v_list uuid;
begin
  if v_user is null then
    raise notice 'Seed skipped (no v_user set)';
    return;
  end if;

  -- make a list if none exists for this user
  insert into public.lists (user_id, name)
  values (v_user, 'My First List')
  returning id into v_list;

  -- add a few todos
  insert into public.todos (user_id, list_id, text, position)
  values
    (v_user, v_list, 'Buy groceries', 0),
    (v_user, v_list, 'Walk the dog', 1),
    (v_user, v_list, 'Water plants', 2);
end
$$;
