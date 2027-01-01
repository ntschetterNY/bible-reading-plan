-- Invite-only groups. Sign-up stays open; a new account is not added here.
-- The public repository cannot name an account, so the seeded group is owned
-- by the earliest profile, the account that set the project up.

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  invite_code text not null unique check (invite_code ~ '^[0-9a-f]{32}$'),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.groups enable row level security;

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
alter table public.group_members enable row level security;
create index group_members_user_idx on public.group_members (user_id);

revoke all on public.groups from public, anon;
revoke all on public.group_members from public, anon;
grant select on public.groups to authenticated;
grant select on public.group_members to authenticated;

-- Members can read their own groups, including the invite code, so they can share the link.
create policy "read own groups" on public.groups
  for select to authenticated
  using (
    owner_id = (select auth.uid())
    or exists (
      select 1 from public.group_members m
      where m.group_id = id and m.user_id = (select auth.uid())
    )
  );

create policy "read own membership" on public.group_members
  for select to authenticated
  using (user_id = (select auth.uid()));

-- One group for everyone who already has an account. Later accounts join by code.
insert into public.groups (name, invite_code, owner_id)
select 'Reading together', replace(gen_random_uuid()::text, '-', ''), id
from public.profiles
where not exists (select 1 from public.groups)
order by created_at, id
limit 1;

insert into public.group_members (group_id, user_id)
select g.id, p.id
from public.groups g
cross join public.profiles p
where not exists (
  select 1 from public.group_members existing where existing.group_id = g.id
);

-- Caller's own row always; other rows only for people who share a group and opted in.
create or replace function public.group_progress(p_year int)
returns table (is_me boolean, display_name text, day_keys text[])
language sql stable security definer set search_path = '' as $$
  select p.id = (select auth.uid()),
         p.display_name,
         coalesce(array_agg(r.day_key) filter (where r.day_key is not null), '{}')
  from public.profiles p
  left join public.reading_progress r on r.user_id = p.id and r.plan_year = p_year
  where (select auth.uid()) is not null
    and (
      p.id = (select auth.uid())
      or (
        p.share_progress
        and p.display_name is not null
        and exists (
          select 1
          from public.group_members mine
          join public.group_members theirs
            on theirs.group_id = mine.group_id
           and theirs.user_id = p.id
          where mine.user_id = (select auth.uid())
        )
      )
    )
  group by p.id, p.display_name
$$;

create function public.join_group(code text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  gid uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in before joining.' using errcode = 'P0001';
  end if;
  select id into gid from public.groups where invite_code = code;
  if gid is null then
    raise exception 'That invite link is not valid.' using errcode = 'P0001';
  end if;
  insert into public.group_members (group_id, user_id)
  values (gid, (select auth.uid()))
  on conflict do nothing;
  return gid;
end $$;

create function public.rotate_invite_code(p_group uuid)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  next_code text;
begin
  if not exists (
    select 1 from public.groups
    where id = p_group and owner_id = (select auth.uid())
  ) then
    raise exception 'Only the owner can make a new invite link.' using errcode = 'P0001';
  end if;
  next_code := replace(gen_random_uuid()::text, '-', '');
  update public.groups set invite_code = next_code where id = p_group;
  return next_code;
end $$;

revoke execute on function public.join_group(text) from public, anon;
revoke execute on function public.rotate_invite_code(uuid) from public, anon;
grant execute on function public.join_group(text) to authenticated;
grant execute on function public.rotate_invite_code(uuid) to authenticated;
