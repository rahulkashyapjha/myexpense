-- Run once in a fresh Supabase project's SQL editor.
-- No service-role credential belongs in the browser. All mutations use the user's JWT.
begin;
create schema myexpense_private;
revoke all on schema myexpense_private from public, anon, authenticated;
grant usage on schema myexpense_private to authenticated;


create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  email text not null,
  role text not null default 'user' check (role in ('user','admin')),
  status text not null default 'active' check (status in ('active','blocked')),
  created_at timestamptz not null default now()
);
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  date date not null,
  item text not null check (char_length(btrim(item)) between 1 and 100),
  category text not null check (char_length(btrim(category)) between 1 and 40),
  amount numeric(12,2) not null check (amount > 0 and amount <= 99999999),
  payment text check (payment in ('UPI','Cash','Card','Bank transfer','Other')),
  note text check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);
create index expenses_user_date on public.expenses(user_id,date);
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40)
);
create unique index categories_unique on public.categories(user_id,lower(btrim(name)));
create table public.budgets (
  user_id uuid not null references public.profiles(id) on delete cascade,
  month date not null check (extract(day from month)=1),
  amount numeric(12,2) not null check (amount >= 0 and amount <= 99999999),
  primary key(user_id,month)
);
create table public.login_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  session_id text not null unique,
  logged_at timestamptz not null default now()
);
create index login_events_time on public.login_events(logged_at);
create index login_events_user on public.login_events(user_id);

create function myexpense_private.create_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into public.profiles(id,name,email) values(new.id,left(coalesce(nullif(btrim(new.raw_user_meta_data->>'name'),''),'User'),80),coalesce(new.email,''));
  return new;
end $$;
create trigger myexpense_create_profile after insert on auth.users for each row execute function myexpense_private.create_profile();

create function myexpense_private.is_active() returns boolean language sql security definer stable set search_path='' as $$
  select exists(select 1 from public.profiles where id=auth.uid() and status='active')
$$;
create function myexpense_private.is_admin() returns boolean language sql security definer stable set search_path='' as $$
  select exists(select 1 from public.profiles where id=auth.uid() and status='active' and role='admin')
$$;

alter table public.profiles enable row level security;
alter table public.expenses enable row level security;
alter table public.budgets enable row level security;
alter table public.categories enable row level security;
alter table public.login_events enable row level security;

revoke all on public.profiles,public.expenses,public.categories,public.budgets,public.login_events from public,anon,authenticated;
grant select on public.profiles to authenticated;
grant select,insert,update,delete on public.expenses,public.categories,public.budgets to authenticated;
create policy profile_self on public.profiles for select to authenticated using (id=(select auth.uid()));
create policy expenses_self on public.expenses for all to authenticated using (user_id=(select auth.uid()) and (select myexpense_private.is_active())) with check (user_id=(select auth.uid()) and (select myexpense_private.is_active()));
create policy categories_self on public.categories for all to authenticated using (user_id=(select auth.uid()) and (select myexpense_private.is_active())) with check (user_id=(select auth.uid()) and (select myexpense_private.is_active()));
create policy budget_self on public.budgets for all to authenticated using (user_id=(select auth.uid()) and (select myexpense_private.is_active())) with check (user_id=(select auth.uid()) and (select myexpense_private.is_active()));

create function myexpense_private.record_login() returns void language plpgsql security definer set search_path='' as $$
declare sid text := auth.jwt()->>'session_id';
begin
  if auth.uid() is null or not myexpense_private.is_active() or sid is null then raise exception 'Unauthorized'; end if;
  insert into public.login_events(user_id,session_id) values(auth.uid(),sid) on conflict(session_id) do nothing;
end $$;

create function myexpense_private.admin_dashboard(p_start date,p_end date) returns jsonb language plpgsql security definer set search_path='' as $$
declare t date := (now() at time zone 'Asia/Kolkata')::date; w date := date_trunc('week',t::timestamp)::date; m date := date_trunc('month',t::timestamp)::date; output jsonb;
begin
  if not myexpense_private.is_admin() then raise exception 'Administrator access required'; end if;
  if p_start is null or p_end is null or p_start>p_end or p_end-p_start>3660 then raise exception 'Invalid date range'; end if;
  select jsonb_build_object('metrics',jsonb_build_object(
    'total',(select count(*) from public.profiles),
    'range_signups',(select count(*) from public.profiles where (created_at at time zone 'Asia/Kolkata')::date between p_start and p_end),
    'range_logins',(select count(*) from public.login_events where (logged_at at time zone 'Asia/Kolkata')::date between p_start and p_end),
    'active',(select count(distinct user_id) from public.login_events where (logged_at at time zone 'Asia/Kolkata')::date between p_start and p_end),
    'today_signups',(select count(*) from public.profiles where (created_at at time zone 'Asia/Kolkata')::date=t),
    'week_signups',(select count(*) from public.profiles where (created_at at time zone 'Asia/Kolkata')::date between w and w+6),
    'month_signups',(select count(*) from public.profiles where (created_at at time zone 'Asia/Kolkata')::date between m and (m+interval '1 month' - interval '1 day')::date),
    'today_logins',(select count(*) from public.login_events where (logged_at at time zone 'Asia/Kolkata')::date=t),
    'week_logins',(select count(*) from public.login_events where (logged_at at time zone 'Asia/Kolkata')::date between w and w+6),
    'month_logins',(select count(*) from public.login_events where (logged_at at time zone 'Asia/Kolkata')::date between m and (m+interval '1 month' - interval '1 day')::date)
  ),'trend',coalesce((select jsonb_agg(jsonb_build_object('day',d::date,'signups',(select count(*) from public.profiles where (created_at at time zone 'Asia/Kolkata')::date=d::date),'logins',(select count(*) from public.login_events where (logged_at at time zone 'Asia/Kolkata')::date=d::date)) order by d) from generate_series(greatest(p_start,p_end-30)::timestamp,p_end::timestamp,interval '1 day') d),'[]'::jsonb),
  'users',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'email',p.email,'role',p.role,'status',p.status,'created_at',p.created_at,'last_login',(select max(logged_at) from public.login_events where user_id=p.id)) order by p.created_at desc) from public.profiles p),'[]'::jsonb)) into output;
  return output;
end $$;
create function myexpense_private.admin_set_status(p_user uuid,p_status text) returns void language plpgsql security definer set search_path='' as $$
begin
  if not myexpense_private.is_admin() then raise exception 'Administrator access required'; end if;
  if p_status not in ('active','blocked') then raise exception 'Invalid status'; end if;
  update public.profiles set status=p_status where id=p_user and role='user';
  if not found then raise exception 'User not found or cannot modify administrator'; end if;
end $$;
create function myexpense_private.delete_my_account() returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'Unauthorized'; end if;
  delete from auth.users where id=auth.uid();
end $$;

revoke all on function myexpense_private.create_profile(),myexpense_private.is_active(),myexpense_private.is_admin(),myexpense_private.record_login(),myexpense_private.admin_dashboard(date,date),myexpense_private.admin_set_status(uuid,text),myexpense_private.delete_my_account() from public,anon,authenticated;
grant execute on function myexpense_private.is_active(),myexpense_private.is_admin(),myexpense_private.record_login(),myexpense_private.admin_dashboard(date,date),myexpense_private.admin_set_status(uuid,text),myexpense_private.delete_my_account() to authenticated;
-- Public RPCs are SECURITY INVOKER; privileged implementation stays in a non-exposed schema.
create function public.record_login() returns void language sql security invoker set search_path='' as $$ select myexpense_private.record_login() $$;
create function public.admin_dashboard(p_start date,p_end date) returns jsonb language sql security invoker set search_path='' as $$ select myexpense_private.admin_dashboard(p_start,p_end) $$;
create function public.admin_set_status(p_user uuid,p_status text) returns void language sql security invoker set search_path='' as $$ select myexpense_private.admin_set_status(p_user,p_status) $$;
create function public.delete_my_account() returns void language sql security invoker set search_path='' as $$ select myexpense_private.delete_my_account() $$;
revoke all on function public.record_login(),public.admin_dashboard(date,date),public.admin_set_status(uuid,text),public.delete_my_account() from public,anon,authenticated;
grant execute on function public.record_login(),public.admin_dashboard(date,date),public.admin_set_status(uuid,text),public.delete_my_account() to authenticated;
revoke all on sequence public.login_events_id_seq from public,anon,authenticated;
commit;

-- Promote your verified account as admin ONLY from trusted SQL editor.
-- update public.profiles set role='admin' where email='your-verified-admin@email.com';
