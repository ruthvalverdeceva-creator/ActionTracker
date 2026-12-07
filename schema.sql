-- Ejecuta TODO este archivo en Supabase > SQL Editor > New query > Run

-- 1) Tablas
create table if not exists profiles(id uuid primary key references auth.users on delete cascade, name text not null, email text, created_at timestamptz default now());
alter table profiles add column if not exists role text not null default 'user';
create table if not exists tasks(id text primary key, data jsonb not null, updated_at timestamptz default now());

-- 2) No hay registro libre: las cuentas las crea el administrador en el panel de Supabase
drop trigger if exists solo_dominio on auth.users;

-- 3) Perfil automático al crear cuenta: la PRIMERA cuenta creada es administradora
create or replace function public.crear_perfil() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into profiles(id,name,email,role) values(new.id,coalesce(new.raw_user_meta_data->>'name',split_part(new.email,'@',1)),new.email,case when exists(select 1 from profiles) then 'user' else 'admin' end); return new; end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.crear_perfil();

create or replace function public.es_admin() returns boolean language sql security definer stable set search_path=public as $$
select exists(select 1 from profiles where id=auth.uid() and role='admin') $$;

-- 4) Permisos y seguridad por filas (solo usuarios con sesión)
grant usage on schema public to authenticated;
grant select,insert,update,delete on public.tasks to authenticated;
grant select,update on public.profiles to authenticated;
grant execute on function public.es_admin() to authenticated;
alter table profiles enable row level security;
alter table tasks enable row level security;
drop policy if exists "ver perfiles" on profiles;
create policy "ver perfiles" on profiles for select to authenticated using (true);
drop policy if exists "editar mi perfil" on profiles;
drop policy if exists "admin edita perfiles" on profiles;
create policy "admin edita perfiles" on profiles for update to authenticated using (es_admin()) with check (es_admin());
drop policy if exists "ver tareas" on tasks;
create policy "ver tareas" on tasks for select to authenticated using (true);
drop policy if exists "crear tareas" on tasks;
create policy "crear tareas" on tasks for insert to authenticated with check (true);
drop policy if exists "editar tareas" on tasks;
create policy "editar tareas" on tasks for update to authenticated using (true) with check (true);
drop policy if exists "borrar tareas" on tasks;
create policy "borrar tareas" on tasks for delete to authenticated using (data->>'assigner'=auth.uid()::text or data->>'assigner' is null or es_admin());

-- 5) Tiempo real y fotos
do $$ begin alter publication supabase_realtime add table tasks; exception when duplicate_object then null; end $$;
insert into storage.buckets(id,name,public) values('evidencias','evidencias',true) on conflict(id) do nothing;
drop policy if exists "subir evidencias" on storage.objects;
create policy "subir evidencias" on storage.objects for insert to authenticated with check (bucket_id='evidencias');

-- 6) Vista con las MISMAS columnas del Excel (para sincronizar con SharePoint)
create or replace view v_excel as
select coalesce(data->>'tipo','PLAN') as tipo,
 row_number() over (partition by coalesce(data->>'tipo','PLAN') order by data->>'created',id) as "ITEM",
 data->>'proceso' as "Proceso",
 data->>'accion' as "ACCIÓN",
 case when coalesce((data->>'todos')::boolean,false) then 'TODOS'
  when jsonb_array_length(coalesce(data->'ids','[]'::jsonb))>0 then (select string_agg(p.name,' / ') from profiles p where p.id::text in (select jsonb_array_elements_text(data->'ids')))
  else data->>'respTxt' end as "RESPONSABLE",
 (data->>'origen')::date as "F. ORIGEN",
 (data->>'fin')::date as "F.FIN",
 (((data->'reprog')->(-1))->>'date')::date as "F.REPROGRAMADO",
 (data->>'reqDate')::date as "F.REPROGRAMAR",
 case when coalesce((data->>'cancel')::boolean,false) then 'Cancelled'
  when data->>'status'='Done' then 'Done'
  when coalesce((data->>'issue')::boolean,false) then 'Issue'
  when coalesce((data->>'hold')::boolean,false) then 'On_hold'
  when coalesce((((data->'reprog')->(-1))->>'date'),data->>'fin')::date<current_date then 'Delay'
  else coalesce(data->>'status','To start') end as "STATUS",
 coalesce((data->>'pct')::numeric,0)/100 as "% PROG.",
 concat_ws(' | ',nullif(data->>'nota',''),(select string_agg(u->>'txt',' | ') from jsonb_array_elements(coalesce(data->'ups','[]'::jsonb)) u where coalesce(u->>'txt','')<>'')) as "COMENTARIOS",
 ((data->'reprog')->0->>'date')::date as "REPROGRAMACIÓN 1",
 ((data->'reprog')->1->>'date')::date as "REPROGRAMACIÓN 2",
 ((data->'reprog')->2->>'date')::date as "REPROGRAMACIÓN 3"
from tasks;
revoke all on v_excel from anon, authenticated;   -- solo la clave service_role puede leerla
