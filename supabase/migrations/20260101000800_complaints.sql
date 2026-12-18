-- =====================================================================
-- Signalements (réclamations) : un client ou un prestataire signale un mauvais service
-- ou un mauvais comportement sur une mission. Distinct du litige financier (disputes).
-- Version simple : catégorie + description, traitement manuel par un admin.
-- =====================================================================
create type public.complaint_category as enum
  ('service_quality', 'delay_absence', 'behavior', 'off_platform_payment', 'fraud', 'other');
create type public.complaint_status as enum ('new', 'in_review', 'resolved', 'dismissed');

create table public.complaints (
  id uuid primary key default gen_random_uuid(),
  mission_id uuid not null references public.missions (id) on delete cascade,
  reporter_id uuid references public.profiles (id) on delete set null,
  reported_id uuid references public.profiles (id) on delete set null,
  category public.complaint_category not null,
  description text not null check (char_length(description) between 10 and 3000),
  status public.complaint_status not null default 'new',
  admin_note text check (char_length(admin_note) <= 3000),
  resolved_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index on public.complaints (status, created_at);
create index on public.complaints (reported_id);
-- un seul signalement ouvert par mission et par auteur (anti-abus)
create unique index one_open_complaint_per_reporter on public.complaints (mission_id, reporter_id)
  where status in ('new', 'in_review');

-- RLS : l'auteur voit ses signalements, l'admin voit tout. La personne signalée n'y a PAS accès.
alter table public.complaints enable row level security;
revoke all on public.complaints from anon, authenticated;
grant select on public.complaints to authenticated;
create policy complaints_read on public.complaints for select to authenticated
  using (reporter_id = auth.uid() or private.is_admin());

-- Dépôt d'un signalement par un participant de la mission (vise automatiquement l'autre partie)
create or replace function public.submit_complaint(p_mission uuid, p_category public.complaint_category, p_description text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := private.require_active(); mi record; v_id uuid;
begin
  select * into mi from public.missions where id = p_mission;
  if mi.id is null or v_uid not in (mi.client_id, mi.provider_id) then
    raise exception 'not_participant' using errcode = '42501';
  end if;
  if coalesce(char_length(trim(p_description)), 0) < 10 then raise exception 'description_too_short'; end if;
  if exists (select 1 from public.complaints where mission_id = p_mission and reporter_id = v_uid and status in ('new', 'in_review')) then
    raise exception 'complaint_already_open';
  end if;
  insert into public.complaints (mission_id, reporter_id, reported_id, category, description)
  values (p_mission, v_uid, case when v_uid = mi.client_id then mi.provider_id else mi.client_id end, p_category, trim(p_description))
  returning id into v_id;
  return v_id;
end $$;

-- Traitement par l'admin : passage en examen, résolution ou classement, avec une note pour l'auteur
create or replace function public.admin_update_complaint(p_complaint uuid, p_status public.complaint_status, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_admin uuid := private.require_admin(); c record;
begin
  select * into c from public.complaints where id = p_complaint for update;
  if c.id is null then raise exception 'complaint_not_found'; end if;
  if c.status in ('resolved', 'dismissed') then raise exception 'complaint_closed'; end if;
  if p_status in ('resolved', 'dismissed') and coalesce(char_length(trim(p_note)), 0) = 0 then raise exception 'reason_required'; end if;
  update public.complaints set status = p_status, admin_note = coalesce(nullif(trim(p_note), ''), admin_note),
    resolved_by = case when p_status in ('resolved', 'dismissed') then v_admin else resolved_by end,
    resolved_at = case when p_status in ('resolved', 'dismissed') then now() else resolved_at end
  where id = p_complaint;
  perform private.notify(c.reporter_id, 'complaint_update',
    jsonb_build_object('mission_id', c.mission_id, 'complaint_id', p_complaint, 'status', p_status));
  perform private.audit('update_complaint', 'complaint', p_complaint::text, jsonb_build_object('status', p_status));
end $$;

revoke execute on function public.submit_complaint(uuid, public.complaint_category, text) from public, anon;
revoke execute on function public.admin_update_complaint(uuid, public.complaint_status, text) from public, anon;
grant execute on function public.submit_complaint(uuid, public.complaint_category, text) to authenticated;
grant execute on function public.admin_update_complaint(uuid, public.complaint_status, text) to authenticated;
