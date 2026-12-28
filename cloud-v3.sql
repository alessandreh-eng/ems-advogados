-- EMS 3.0 candidate: one shared office; only the project administrator bootstraps membership.
-- Apply in EMS project only, after reviewing and testing. No user data or email in this file.
begin;
create schema if not exists ems_cloud_private;
revoke all on schema ems_cloud_private from public, anon, authenticated;
grant usage on schema ems_cloud_private to authenticated;
create table ems_cloud_private.members (
 user_id uuid primary key references auth.users(id) on delete cascade,
 role text not null check(role in ('admin','editor','viewer','disabled')),
 created_at timestamptz not null default now()
);
alter table ems_cloud_private.members enable row level security;
revoke all on ems_cloud_private.members from public,anon,authenticated;
create policy ems_private_members_deny_client on ems_cloud_private.members for all to anon,authenticated using (false) with check (false);
create table public.ems_cloud_state (
 id boolean primary key default true check(id),
 revision bigint not null default 0 check(revision>=0),
 payload jsonb not null default '{}'::jsonb,
 updated_at timestamptz not null default now(),
 updated_by uuid,
 last_op uuid
);
alter table public.ems_cloud_state enable row level security;
revoke all on public.ems_cloud_state from public,anon,authenticated;
grant select (id,revision,payload,updated_at) on public.ems_cloud_state to authenticated;
create table public.ems_cloud_signal (
 id boolean primary key default true check(id),
 revision bigint not null default 0,
 updated_at timestamptz not null default now()
);
alter table public.ems_cloud_signal enable row level security;
revoke all on public.ems_cloud_signal from public,anon,authenticated;
grant select on public.ems_cloud_signal to authenticated;
create table ems_cloud_private.history (
 slot smallint primary key check(slot between 0 and 4),
 revision bigint not null unique,
 payload jsonb not null,
 saved_at timestamptz not null,
 saved_by uuid
);
alter table ems_cloud_private.history enable row level security;
revoke all on ems_cloud_private.history from public,anon,authenticated;
create policy ems_private_history_deny_client on ems_cloud_private.history for all to anon,authenticated using (false) with check (false);
create function ems_cloud_private.my_role() returns text
language sql stable security definer set search_path = ''
as $$ select m.role from ems_cloud_private.members m join auth.users u on u.id=m.user_id where m.user_id=auth.uid() and u.email_confirmed_at is not null and m.role<>'disabled' $$;
revoke all on function ems_cloud_private.my_role() from public,anon,authenticated;
grant execute on function ems_cloud_private.my_role() to authenticated;
create policy ems_cloud_read_state on public.ems_cloud_state for select to authenticated using ((select ems_cloud_private.my_role()) in ('admin','editor','viewer'));
create policy ems_cloud_read_signal on public.ems_cloud_signal for select to authenticated using ((select ems_cloud_private.my_role()) in ('admin','editor','viewer'));
insert into public.ems_cloud_state(id) values(true);
insert into public.ems_cloud_signal(id) values(true);
-- No public RPC can bootstrap admin access. The project owner assigns the first verified account via SQL.
create function ems_cloud_private.save_state(p_expected bigint,p_payload jsonb,p_op uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare r public.ems_cloud_state%rowtype; c text; k text; who uuid:=auth.uid();
begin
 c:=ems_cloud_private.my_role();
 if c is null or c not in ('admin','editor') then raise exception 'EMS_ACCESS' using errcode='42501'; end if;
 if p_op is null or p_expected is null or p_expected<0 or p_payload is null or jsonb_typeof(p_payload)<>'object' or octet_length(p_payload::text)>8388608 then raise exception 'EMS_INVALID_PAYLOAD'; end if;
 foreach k in array array['clientes','casos','prazos','financeiro','modelos','contratos','documentos','lixeira','auditoria'] loop
  if jsonb_typeof(p_payload->k) is distinct from 'array' then raise exception 'EMS_INVALID_PAYLOAD'; end if;
 end loop;
 if jsonb_typeof(p_payload->'configuracoes') is distinct from 'object' then raise exception 'EMS_INVALID_PAYLOAD'; end if;
 select * into r from public.ems_cloud_state where id for update;
 if r.last_op=p_op and r.updated_by=who then return jsonb_build_object('status','ok','revision',r.revision,'updated_at',r.updated_at); end if;
 if r.revision<>p_expected then return jsonb_build_object('status','conflict','revision',r.revision); end if;
 if r.revision=0 and c<>'admin' then raise exception 'EMS_ADMIN_INIT' using errcode='42501'; end if;
 if r.revision>0 then
  insert into ems_cloud_private.history(slot,revision,payload,saved_at,saved_by) values((r.revision%5)::smallint,r.revision,r.payload,r.updated_at,r.updated_by) on conflict(slot) do update set revision=excluded.revision,payload=excluded.payload,saved_at=excluded.saved_at,saved_by=excluded.saved_by;
 end if;
 update public.ems_cloud_state set revision=r.revision+1,payload=p_payload,updated_at=clock_timestamp(),updated_by=who,last_op=p_op where id returning * into r;
 update public.ems_cloud_signal set revision=r.revision,updated_at=r.updated_at where id;
 return jsonb_build_object('status','ok','revision',r.revision,'updated_at',r.updated_at);
end;
$$;
revoke all on function ems_cloud_private.save_state(bigint,jsonb,uuid) from public,anon,authenticated;
grant execute on function ems_cloud_private.save_state(bigint,jsonb,uuid) to authenticated;
create function public.ems_cloud_save(p_expected bigint,p_payload jsonb,p_op uuid) returns jsonb
language sql security invoker set search_path = ''
as $$ select ems_cloud_private.save_state(p_expected,p_payload,p_op) $$;
revoke all on function public.ems_cloud_save(bigint,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.ems_cloud_save(bigint,jsonb,uuid) to authenticated;
create function public.ems_cloud_access() returns jsonb
language sql stable security invoker set search_path=''
as $$ select jsonb_build_object('role',ems_cloud_private.my_role()) $$;
revoke all on function public.ems_cloud_access() from public,anon,authenticated;
grant execute on function public.ems_cloud_access() to authenticated;
create function ems_cloud_private.team() returns jsonb
language plpgsql stable security definer set search_path=''
as $$ begin
 if ems_cloud_private.my_role() is distinct from 'admin' then raise exception 'EMS_ACCESS' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('email',u.email,'role',m.role,'is_self',m.user_id=auth.uid()) order by u.email) from ems_cloud_private.members m join auth.users u on u.id=m.user_id),'[]'::jsonb);
end; $$;
revoke all on function ems_cloud_private.team() from public,anon,authenticated;
grant execute on function ems_cloud_private.team() to authenticated;
create function public.ems_cloud_team() returns jsonb language sql stable security invoker set search_path='' as $$ select ems_cloud_private.team() $$;
revoke all on function public.ems_cloud_team() from public,anon,authenticated;
grant execute on function public.ems_cloud_team() to authenticated;
create function ems_cloud_private.set_member(p_email text,p_role text) returns jsonb
language plpgsql security definer set search_path=''
as $$ declare target uuid; begin
 if ems_cloud_private.my_role() is distinct from 'admin' then raise exception 'EMS_ACCESS' using errcode='42501'; end if;
 if p_role is null or p_role not in ('editor','viewer','disabled') then raise exception 'EMS_INVALID_ROLE'; end if;
 select id into target from auth.users where lower(email)=lower(trim(p_email)) and email_confirmed_at is not null;
 if target is null then raise exception 'EMS_ACCOUNT_NOT_CONFIRMED'; end if;
 if target=auth.uid() or exists(select 1 from ems_cloud_private.members where user_id=target and role='admin') then raise exception 'EMS_ADMIN_PROTECTED'; end if;
 insert into ems_cloud_private.members(user_id,role) values(target,p_role) on conflict(user_id) do update set role=excluded.role;
 return jsonb_build_object('status','ok');
end; $$;
revoke all on function ems_cloud_private.set_member(text,text) from public,anon,authenticated;
grant execute on function ems_cloud_private.set_member(text,text) to authenticated;
create function public.ems_cloud_set_member(p_email text,p_role text) returns jsonb language sql security invoker set search_path='' as $$ select ems_cloud_private.set_member(p_email,p_role) $$;
revoke all on function public.ems_cloud_set_member(text,text) from public,anon,authenticated;
grant execute on function public.ems_cloud_set_member(text,text) to authenticated;
create function ems_cloud_private.get_history(p_revision bigint default null) returns jsonb
language plpgsql stable security definer set search_path=''
as $$ begin
 if ems_cloud_private.my_role() is distinct from 'admin' then raise exception 'EMS_ACCESS' using errcode='42501'; end if;
 if p_revision is null then return coalesce((select jsonb_agg(jsonb_build_object('revision',revision,'saved_at',saved_at) order by revision desc) from ems_cloud_private.history),'[]'::jsonb); end if;
 return (select payload from ems_cloud_private.history where revision=p_revision);
end; $$;
revoke all on function ems_cloud_private.get_history(bigint) from public,anon,authenticated;
grant execute on function ems_cloud_private.get_history(bigint) to authenticated;
create function public.ems_cloud_history(p_revision bigint default null) returns jsonb language sql stable security invoker set search_path='' as $$ select ems_cloud_private.get_history(p_revision) $$;
revoke all on function public.ems_cloud_history(bigint) from public,anon,authenticated;
grant execute on function public.ems_cloud_history(bigint) to authenticated;
alter publication supabase_realtime add table public.ems_cloud_signal;
commit;
