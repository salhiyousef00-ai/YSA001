-- Rapports : le prestataire peut aussi importer des photos, vidéos et PDF depuis son appareil.
-- Les preuves prises avec la caméra de l'app restent horodatées + géolocalisées et contrôlées (fraîcheur).
-- Les fichiers importés sont marqués source = 'import' : ni GPS ni date de prise garantis, et l'app l'affiche.

alter type public.media_kind add value if not exists 'document';

alter table public.report_media
  add column if not exists source text not null default 'camera' check (source in ('camera', 'import')),
  alter column captured_at drop not null,
  alter column latitude drop not null,
  alter column longitude drop not null;
alter table public.report_media drop constraint if exists report_media_camera_proof;
alter table public.report_media add constraint report_media_camera_proof
  check (source = 'import' or (captured_at is not null and latitude is not null and longitude is not null));

update storage.buckets
  set allowed_mime_types = array['image/jpeg','image/png','image/webp','image/heic','video/mp4','video/quicktime','application/pdf']
  where id = 'reports';

-- Rapport d'étape : p_media = [{ "storage_path", "kind", "source", "captured_at", "latitude", "longitude", "accuracy_m" }]
create or replace function public.submit_report(p_milestone uuid, p_body text, p_media jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := private.require_active(); ms record; v_report uuid; m jsonb; v_cap timestamptz; v_source text;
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
    v_source := coalesce(m ->> 'source', 'camera');
    if v_source = 'camera' then
      v_cap := (m ->> 'captured_at')::timestamptz;
      -- preuve fraîche : capturée dans les 48 h et pas dans le futur
      if v_cap is null or v_cap > now() + interval '5 minutes' or v_cap < now() - interval '48 hours' then
        raise exception 'stale_media';
      end if;
      if (m ->> 'kind') = 'document' then raise exception 'invalid_media'; end if;
      insert into public.report_media (report_id, storage_path, kind, source, captured_at, latitude, longitude, accuracy_m)
      values (v_report, m ->> 'storage_path', (m ->> 'kind')::public.media_kind, 'camera', v_cap,
              (m ->> 'latitude')::float8, (m ->> 'longitude')::float8, nullif(m ->> 'accuracy_m', '')::real);
    elsif v_source = 'import' then
      insert into public.report_media (report_id, storage_path, kind, source)
      values (v_report, m ->> 'storage_path', (m ->> 'kind')::public.media_kind, 'import');
    else
      raise exception 'invalid_media';
    end if;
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
