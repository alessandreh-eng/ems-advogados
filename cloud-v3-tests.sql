-- Nonpersistent tests: all fictional accounts, membership and payload changes roll back.
begin;
insert into auth.users(id,email,email_confirmed_at,aud,role,created_at,updated_at) values
('81110000-0000-4000-8000-000000000001','ems-lab-admin@example.invalid',now(),'authenticated','authenticated',now(),now()),
('81110000-0000-4000-8000-000000000002','ems-lab-editor@example.invalid',now(),'authenticated','authenticated',now(),now()),
('81110000-0000-4000-8000-000000000003','ems-lab-viewer@example.invalid',now(),'authenticated','authenticated',now(),now()),
('81110000-0000-4000-8000-000000000004','ems-lab-stranger@example.invalid',now(),'authenticated','authenticated',now(),now());
insert into ems_cloud_private.members(user_id,role) values
('81110000-0000-4000-8000-000000000001','admin');
set local role authenticated;
do $$
declare payload jsonb:='{"clientes":[],"casos":[],"prazos":[],"financeiro":[],"modelos":[],"contratos":[],"documentos":[],"lixeira":[],"auditoria":[],"configuracoes":{}}'; r jsonb; n int;
begin
 perform set_config('request.jwt.claim.sub','81110000-0000-4000-8000-000000000004',true);
 if (public.ems_cloud_access()->>'role') is not null then raise exception 'FAIL stranger role'; end if;
 select count(*) into n from public.ems_cloud_state; if n<>0 then raise exception 'FAIL stranger read'; end if;
 select count(*) into n from public.ems_cloud_signal; if n<>0 then raise exception 'FAIL stranger realtime'; end if;
 begin perform public.ems_cloud_save(0,payload,'81110000-0000-4000-8000-000000000011'); raise exception 'FAIL stranger write'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub','81110000-0000-4000-8000-000000000001',true);
 perform public.ems_cloud_set_member('ems-lab-editor@example.invalid','editor');
 perform public.ems_cloud_set_member('ems-lab-viewer@example.invalid','viewer');
 if jsonb_array_length(public.ems_cloud_team())<3 then raise exception 'FAIL team'; end if;
 begin perform public.ems_cloud_set_member('ems-lab-admin@example.invalid','disabled'); raise exception 'FAIL admin self removal'; exception when others then if sqlerrm<>'EMS_ADMIN_PROTECTED' then raise; end if; end;
 r:=public.ems_cloud_save(0,payload,'81110000-0000-4000-8000-000000000012');if r->>'status'<>'ok' or (r->>'revision')::int<>1 then raise exception 'FAIL init'; end if;
 r:=public.ems_cloud_save(0,payload,'81110000-0000-4000-8000-000000000012');if r->>'status'<>'ok' or (r->>'revision')::int<>1 then raise exception 'FAIL idempotence'; end if;
 perform set_config('request.jwt.claim.sub','81110000-0000-4000-8000-000000000003',true);
 select count(*) into n from public.ems_cloud_state; if n<>1 then raise exception 'FAIL viewer read'; end if;
 begin perform public.ems_cloud_save(1,payload,'81110000-0000-4000-8000-000000000013'); raise exception 'FAIL viewer write'; exception when insufficient_privilege then null; end;
 begin perform public.ems_cloud_team(); raise exception 'FAIL viewer list'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub','81110000-0000-4000-8000-000000000002',true);
 r:=public.ems_cloud_save(1,payload,'81110000-0000-4000-8000-000000000014');if (r->>'revision')::int<>2 then raise exception 'FAIL editor write';end if;
 r:=public.ems_cloud_save(1,payload,'81110000-0000-4000-8000-000000000015');if r->>'status'<>'conflict' then raise exception 'FAIL stale';end if;
 begin update public.ems_cloud_state set revision=99; raise exception 'FAIL direct write'; exception when insufficient_privilege then null; end;
 begin perform public.ems_cloud_set_member('ems-lab-stranger@example.invalid','editor'); raise exception 'FAIL escalation'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub','81110000-0000-4000-8000-000000000001',true);
 if jsonb_array_length(public.ems_cloud_history())<>1 then raise exception 'FAIL history'; end if;
 perform public.ems_cloud_set_member('ems-lab-editor@example.invalid','disabled');
 perform set_config('request.jwt.claim.sub','81110000-0000-4000-8000-000000000002',true);
 select count(*) into n from public.ems_cloud_state; if n<>0 then raise exception 'FAIL revocation'; end if;
end $$;
reset role;
select 'PASS' as result, revision as test_revision from public.ems_cloud_state;
rollback;
