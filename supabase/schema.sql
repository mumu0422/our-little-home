-- ============================================================================
-- 我们的小屋 · Supabase 数据库初始化脚本
-- ----------------------------------------------------------------------------
-- 在哪里执行：Supabase Dashboard → SQL Editor → New query → 粘贴全文 → Run。
-- 做什么：创建 4 张表、两人白名单、行级权限（RLS）、排序函数与最小授权。
-- 不会做：不会创建登录账号，不会写入任何任务、留言、约定或你们的资料。
--
-- 上线前还必须完成两件事（见 docs/deployment.md）：
--   1. Authentication → Sign In / Providers → 关闭 “Allow new users to sign up”。
--   2. 在 Authentication → Users 创建两个账号后，把它们的 UUID 写入 couple_members。
--
-- 这个脚本可以重复执行，不会删除已有数据。
-- 前端只使用 Publishable key；service_role / secret key 绝不要放进前端或仓库。
-- ============================================================================


-- ════════════════════════════════════════════════════════════════════════════
-- 1. 两个人白名单
--    只有出现在这张表里的账号才是“屋里的人”。
--    读取 auth.users 的邮箱是管理员在 Dashboard 里做的事；前端永远读不到邮箱。
-- ════════════════════════════════════════════════════════════════════════════
create table if not exists public.couple_members (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  slot       smallint not null unique check (slot in (1, 2)),
  nickname   text not null check (char_length(btrim(nickname)) between 1 and 20)
);

comment on table public.couple_members is
  '两人访问白名单。只能由管理员在 SQL Editor 维护；成员本人只能改自己的昵称。';


-- ════════════════════════════════════════════════════════════════════════════
-- 2. 权限判定函数
--    SECURITY DEFINER + 空 search_path，避免 RLS 策略查询白名单时递归。
--    只回答“当前登录者是不是白名单成员”，不返回任何业务数据。
-- ════════════════════════════════════════════════════════════════════════════
create or replace function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.couple_members as member
    where member.user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_member() from public, anon;
grant execute on function public.is_member() to authenticated;


-- ════════════════════════════════════════════════════════════════════════════
-- 3. 业务表
--    id 全部使用 UUID，并允许客户端生成，重试不会产生重复记录。
--    时间全部使用 timestamptz（UTC 存储，页面按北京时间显示）。
-- ════════════════════════════════════════════════════════════════════════════

-- 3.1 共同任务
create table if not exists public.tasks (
  id            uuid primary key,
  title         text not null check (char_length(btrim(title)) between 1 and 100),
  completed     boolean not null default false,
  completed_at  timestamptz,
  position      integer not null default 0,
  created_by    uuid not null default auth.uid() references auth.users (id) on delete restrict,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists tasks_position_idx on public.tasks (position, created_at, id);

comment on table public.tasks is '两人的共同任务；position 越小越靠前，由 reorder_tasks 原子更新。';


-- 3.2 留言板（只增不改不删）
create table if not exists public.messages (
  id         uuid primary key,
  content    text not null check (char_length(btrim(content)) between 1 and 300),
  author_id  uuid not null default auth.uid() references auth.users (id) on delete restrict,
  created_at timestamptz not null default now()
);

create index if not exists messages_created_at_idx on public.messages (created_at desc, id desc);

comment on table public.messages is '留言只允许新增和读取，不授予 UPDATE / DELETE，写下的心意不能被悄悄改掉。';


-- 3.3 小约定
create table if not exists public.promises (
  id          uuid primary key,
  content     text not null check (char_length(btrim(content)) between 1 and 120),
  active      boolean not null default true,
  position    integer not null default 0,
  created_by  uuid not null default auth.uid() references auth.users (id) on delete restrict,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists promises_position_idx on public.promises (position, created_at, id);

comment on table public.promises is '两个人的小约定；可以改文字、启用或暂时关闭，第一版不提供删除。';


-- ════════════════════════════════════════════════════════════════════════════
-- 4. updated_at 自动维护
-- ════════════════════════════════════════════════════════════════════════════
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;

drop trigger if exists tasks_set_updated_at on public.tasks;
create trigger tasks_set_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

drop trigger if exists promises_set_updated_at on public.promises;
create trigger promises_set_updated_at
  before update on public.promises
  for each row execute function public.set_updated_at();


-- ════════════════════════════════════════════════════════════════════════════
-- 5. 行级权限（RLS）
--    原则：先全部关闭，再只给 authenticated 中“当前在白名单里”的人开必要的动作。
--    未登录的 anon、任何不在 couple_members 里的已登录账号都读不到任何一行。
--    postgres / service_role 仍保留后台管理能力（不要把它的密钥交给浏览器）。
-- ════════════════════════════════════════════════════════════════════════════
alter table public.couple_members enable row level security;
alter table public.tasks          enable row level security;
alter table public.messages       enable row level security;
alter table public.promises       enable row level security;

-- 5.1 白名单：成员可读两人的昵称；只能改自己的昵称（列级授权见第 6 节）。
drop policy if exists "couple_members_select_members" on public.couple_members;
create policy "couple_members_select_members"
  on public.couple_members
  for select
  to authenticated
  using (public.is_member());

drop policy if exists "couple_members_update_self" on public.couple_members;
create policy "couple_members_update_self"
  on public.couple_members
  for update
  to authenticated
  using ((select auth.uid()) = user_id and public.is_member())
  with check ((select auth.uid()) = user_id and public.is_member());

-- 5.2 共同任务：成员可读、新增、改完成状态/文字/顺序、删除。
drop policy if exists "tasks_select_members" on public.tasks;
create policy "tasks_select_members"
  on public.tasks
  for select
  to authenticated
  using (public.is_member());

drop policy if exists "tasks_insert_members" on public.tasks;
create policy "tasks_insert_members"
  on public.tasks
  for insert
  to authenticated
  with check (public.is_member() and created_by = (select auth.uid()));

drop policy if exists "tasks_update_members" on public.tasks;
create policy "tasks_update_members"
  on public.tasks
  for update
  to authenticated
  using (public.is_member())
  with check (public.is_member());

drop policy if exists "tasks_delete_members" on public.tasks;
create policy "tasks_delete_members"
  on public.tasks
  for delete
  to authenticated
  using (public.is_member());

-- 5.3 留言板：成员可读、可新增；作者由数据库默认取当前登录者，不能冒充。
--     故意不创建 UPDATE / DELETE 策略，也不授予对应权限。
drop policy if exists "messages_select_members" on public.messages;
create policy "messages_select_members"
  on public.messages
  for select
  to authenticated
  using (public.is_member());

drop policy if exists "messages_insert_members" on public.messages;
create policy "messages_insert_members"
  on public.messages
  for insert
  to authenticated
  with check (public.is_member() and author_id = (select auth.uid()));

-- 5.4 小约定：成员可读、新增、修改内容、启用/关闭；第一版没有删除入口。
drop policy if exists "promises_select_members" on public.promises;
create policy "promises_select_members"
  on public.promises
  for select
  to authenticated
  using (public.is_member());

drop policy if exists "promises_insert_members" on public.promises;
create policy "promises_insert_members"
  on public.promises
  for insert
  to authenticated
  with check (public.is_member() and created_by = (select auth.uid()));

drop policy if exists "promises_update_members" on public.promises;
create policy "promises_update_members"
  on public.promises
  for update
  to authenticated
  using (public.is_member())
  with check (public.is_member());


-- ════════════════════════════════════════════════════════════════════════════
-- 6. 最小权限授权
--    Supabase 默认可能把 public 下新表的全部权限授给 anon / authenticated；
--    这里先全部收回，再只补前端真正会用到的列和动作。
-- ════════════════════════════════════════════════════════════════════════════
revoke all on table public.couple_members from public, anon, authenticated;
revoke all on table public.tasks          from public, anon, authenticated;
revoke all on table public.messages       from public, anon, authenticated;
revoke all on table public.promises       from public, anon, authenticated;

-- 未登录访客：一样权限都不给。
-- （anon 没有表权限，即使 RLS 策略写错也读不到数据。）

-- 已登录账号：还要同时通过上面的白名单 RLS，才真正读得到。
grant select on table public.couple_members to authenticated;
grant update (nickname) on table public.couple_members to authenticated;

grant select, delete on table public.tasks to authenticated;
grant insert (id, title, position) on table public.tasks to authenticated;
-- id 也列入 UPDATE：Supabase 的 upsert（ON CONFLICT DO UPDATE）会改写请求里包含的全部列。
grant update (id, title, completed, completed_at, position, updated_at) on table public.tasks to authenticated;

grant select on table public.messages to authenticated;
grant insert (id, content) on table public.messages to authenticated;

grant select on table public.promises to authenticated;
grant insert (id, content, active, position) on table public.promises to authenticated;
grant update (id, content, active, position, updated_at) on table public.promises to authenticated;


-- ════════════════════════════════════════════════════════════════════════════
-- 7. 拖动排序函数
--    前端把“拖动后的完整任务 id 顺序”一次传进来，在同一个事务里更新 position。
--    如果另一台手机刚刚增删了任务导致顺序对不上，就拒绝这次旧排序，前端会重新拉取。
--    SECURITY INVOKER：仍然经过当前用户的 RLS 与列权限检查。
-- ════════════════════════════════════════════════════════════════════════════
create or replace function public.reorder_tasks(p_task_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_task_count bigint;
  v_input_count bigint;
begin
  select count(*) into v_task_count from public.tasks;
  select count(*) into v_input_count from unnest(p_task_ids) as input_ids(id);

  if v_input_count <> v_task_count
     or exists (
       select 1 from public.tasks as t
       where not (t.id = any (p_task_ids))
     )
     or exists (
       select 1 from unnest(p_task_ids) as input_ids(id)
       where input_ids.id is null
     )
  then
    raise exception 'TASK_LIST_OUT_OF_DATE';
  end if;

  update public.tasks as t
  -- 与前端一致：第 n 个任务（从 1 开始）的 position 为 n * 1000，留出插入空隙。
  set position = (ordered.ordinality * 1000)::integer
  from unnest(p_task_ids) with ordinality as ordered(id, ordinality)
  where t.id = ordered.id;
end;
$$;

revoke all on function public.reorder_tasks(uuid[]) from public, anon;
grant execute on function public.reorder_tasks(uuid[]) to authenticated;


-- ════════════════════════════════════════════════════════════════════════════
-- 8. 建好之后做什么
--    在 Authentication → Users 里创建你们两个的邮箱账号（勾选 Auto Confirm），
--    然后到 SQL Editor 执行 docs/deployment.md 里的“写入两人白名单”模板。
--
--    可选的初始小约定示例（先写入白名单再执行；不需要就跳过）：
--    insert into public.promises (id, content, active, position, created_by)
--    select gen_random_uuid(), item.content, true, item.position, member.user_id
--    from public.couple_members as member
--    cross join (values
--      ('吵架不过夜', 0),
--      ('每周至少打一次电话', 1),
--      ('见面的时候要拥抱很久', 2)
--    ) as item(content, position)
--    where member.slot = 1;
-- ============================================================================
