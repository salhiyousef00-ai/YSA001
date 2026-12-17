-- Litige : le prestataire peut renvoyer un rapport corrigé sur une étape contestée.
-- Le renvoi clôt le litige ouvert (resolved_resubmit) et l'étape repasse en « rapport envoyé » :
-- le client garde le dernier mot (valider ou contester à nouveau). L'admin peut toujours trancher avant.

create or replace function private.assert_milestone_transition(p_from public.milestone_status, p_to public.milestone_status)
returns void language plpgsql immutable as $$
begin
  if not (
    (p_from = 'pending'   and p_to = 'funded') or
    (p_from = 'funded'    and p_to in ('submitted','refunded')) or
    (p_from = 'submitted' and p_to in ('approved','disputed','submitted')) or
    (p_from = 'approved'  and p_to = 'released') or
    (p_from = 'disputed'  and p_to in ('released','refunded','funded','submitted'))
  ) then
    raise exception 'invalid_milestone_transition: % -> %', p_from, p_to using errcode = 'P0001';
  end if;
end $$;

-- Rapport d'étape : p_media = [{ "storage_path", "kind", "captured_at", "latitude", "longitude", "accuracy_m" }]
create or replace function public.submit_report(p_milestone uuid, p_body text, p_media jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := private.require_active(); ms record; v_report uuid; m jsonb; v_cap timestamptz;
begin
  select m.*, mi.client_id, mi.provider_id, mi.status as mission_status into ms
  from public.milestones m join public.missions mi on mi.id = m.mission_id where m.id = p_milestone for update of m;
  if ms.provider_id is distinct from v_uid then raise exception 'not_provider' using errcode = '42501'; end if;
  if ms.mission_status not in ('in_progress', 'disputed') then raise exception 'mission_not_active'; end if;
  if jsonb_typeof(p_media) <> 'array' or jsonb_array_length(p_media) = 0 then raise exception 'media_required'; end if;
  perform private.set_milestone_status(p_milestone, 'submitted');

  insert into public.reports (milestone_id, author_id, body) values (p_milestone, v_uid, p_body) returning id into v_report;
  for m in select * from jsonb_array_elements(p_media) loop
    if split_part(m ->> 'storage_path', '/', 1) <> ms.mission_id::text
       or split_part(m ->> 'storage_path', '/', 2) <> p_milestone::text then
      raise exception 'invalid_media_path';
    end if;
    v_cap := (m ->> 'captured_at')::timestamptz;
    -- preuve fraîche : capturée dans les 48 h et pas dans le futur
    if v_cap > now() + interval '5 minutes' or v_cap < now() - interval '48 hours' then
      raise exception 'stale_media';
    end if;
    insert into public.report_media (report_id, storage_path, kind, captured_at, latitude, longitude, accuracy_m)
    values (v_report, m ->> 'storage_path', (m ->> 'kind')::public.media_kind, v_cap,
            (m ->> 'latitude')::float8, (m ->> 'longitude')::float8, nullif(m ->> 'accuracy_m', '')::real);
  end loop;

  -- Rapport corrigé sur une étape contestée : clôt le litige et rouvre la mission
  if ms.status = 'disputed' then
    update public.disputes set status = 'resolved_resubmit', resolved_by = v_uid, resolved_at = now(),
      resolution_note = 'Rapport corrigé envoyé par le prestataire'
    where milestone_id = p_milestone and status = 'open';
    perform private.maybe_complete_mission(ms.mission_id);
  end if;

  perform private.notify(ms.client_id, 'new_report', jsonb_build_object('mission_id', ms.mission_id, 'milestone_id', p_milestone, 'report_id', v_report));
  return v_report;
end $$;

revoke execute on function public.submit_report(uuid, text, jsonb) from public, anon;
grant execute on function public.submit_report(uuid, text, jsonb) to authenticated;
