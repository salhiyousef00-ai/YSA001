begin;
\ir _fixtures.psql
select plan(14);

insert into public.missions (id, client_id, provider_id, service_id, title, status, commission_rate, total_cents) values
  ('aaaaaaaa-0000-0000-0000-0000000000a1', :C1, :PV, :SVC, 'Mission test', 'in_progress', 0.15, 1000);

-- Dépôt
:as_c2
select throws_ok($$ select public.submit_complaint('aaaaaaaa-0000-0000-0000-0000000000a1', 'behavior', 'Je ne suis pas sur cette mission') $$,
  '42501', 'not_participant', 'un non-participant ne peut pas signaler');
:as_c1
select throws_ok($$ select public.submit_complaint('aaaaaaaa-0000-0000-0000-0000000000a1', 'behavior', 'court') $$,
  'P0001', 'description_too_short', 'description trop courte refusée');
select lives_ok($$ select public.submit_complaint('aaaaaaaa-0000-0000-0000-0000000000a1', 'delay_absence', 'Le prestataire ne répond plus depuis une semaine.') $$,
  'le client signale le prestataire');
select throws_ok($$ select public.submit_complaint('aaaaaaaa-0000-0000-0000-0000000000a1', 'behavior', 'Deuxième signalement identique') $$,
  'P0001', 'complaint_already_open', 'un seul signalement ouvert par mission et par auteur');
select is((select reported_id from public.complaints), :PV::uuid, 'la personne signalée est l’autre partie');
select throws_ok($$ insert into public.complaints (mission_id, reporter_id, category, description) values ('aaaaaaaa-0000-0000-0000-0000000000a1', auth.uid(), 'other', 'insertion directe interdite') $$,
  '42501', null, 'pas d’insertion directe');
:as_pv
select is((select count(*)::int from public.complaints), 0, 'la personne signalée ne voit pas le signalement');
select lives_ok($$ select public.submit_complaint('aaaaaaaa-0000-0000-0000-0000000000a1', 'behavior', 'Le client m’insulte dans la messagerie.') $$,
  'le prestataire peut aussi signaler le client');
select is((select count(*)::int from public.complaints), 1, 'le prestataire ne voit que son propre signalement');
:as_c1
select throws_ok(format($$ select public.admin_update_complaint(%L, 'dismissed', 'x') $$, (select id from public.complaints limit 1)),
  '42501', 'admin_only', 'seul l’admin traite un signalement');
:as_root

-- Traitement admin
create temp table t_c on commit drop as select id from public.complaints where reporter_id = :C1;
grant select on t_c to authenticated;
:as_admin
select is((select count(*)::int from public.complaints), 2, 'l’admin voit tous les signalements');
select throws_ok(format($$ select public.admin_update_complaint(%L, 'resolved', '') $$, (select id from t_c)),
  'P0001', 'reason_required', 'une note est requise pour clore');
select lives_ok(format($$ select public.admin_update_complaint(%L, 'resolved', 'Avertissement envoyé au prestataire.') $$, (select id from t_c)),
  'l’admin résout le signalement');
:as_root
select is((select count(*)::int from public.notifications where user_id = :C1 and type = 'complaint_update'), 1, 'l’auteur est notifié de la décision');

select * from finish();
rollback;
