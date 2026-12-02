-- Hayden Mecánica — Etapa 8: el AUTO pasa a ser el centro (varias OTs por auto)
-- Ejecutar TODO el archivo de una sola vez, ANTES de publicar el código nuevo.
-- Se puede correr más de una vez sin romper nada.
--
-- Qué hace:
-- A) autos.fecha_ingreso: cuándo entró el auto al taller. A los autos ya
--    cargados se les copia su created_at. Para los nuevos, por defecto now().
-- B) autos.fecha_egreso: cuándo el cliente retiró el auto (vacía hasta entonces).
-- C) autos.color y autos.foto_url (foto principal del auto).
-- D) Bucket de Storage `autos-fotos`: ver es público (la foto se muestra en el
--    link del cliente), subir requiere estar logueado. Igual que checkpoint-fotos.
--
-- No borra ni cambia nada de lo existente, salvo completar fecha_ingreso.

-- ════════════════════════════════════════════════════════════════════════
-- A, B, C) COLUMNAS NUEVAS EN AUTOS
-- ════════════════════════════════════════════════════════════════════════
begin;

-- Primero sin default, para que los autos viejos NO queden con la fecha de hoy.
alter table autos add column if not exists fecha_ingreso timestamptz;

update autos
set fecha_ingreso = created_at
where fecha_ingreso is null;

alter table autos alter column fecha_ingreso set default now();
alter table autos alter column fecha_ingreso set not null;

alter table autos add column if not exists fecha_egreso timestamptz;
alter table autos add column if not exists color text;
alter table autos add column if not exists foto_url text;

create index if not exists idx_autos_fecha_egreso on autos(fecha_egreso);

commit;

-- ════════════════════════════════════════════════════════════════════════
-- D) BUCKET autos-fotos
-- ════════════════════════════════════════════════════════════════════════
insert into storage.buckets (id, name, public)
values ('autos-fotos', 'autos-fotos', true)
on conflict (id) do nothing;

drop policy if exists "autos_fotos_select" on storage.objects;
create policy "autos_fotos_select" on storage.objects
  for select to public using (bucket_id = 'autos-fotos');

drop policy if exists "autos_fotos_insert_authenticated" on storage.objects;
create policy "autos_fotos_insert_authenticated" on storage.objects
  for insert to authenticated with check (bucket_id = 'autos-fotos');

-- Control (opcional): las dos tienen que dar 0.
-- select count(*) from autos where fecha_ingreso is null;
-- select count(*) from storage.buckets where id = 'autos-fotos' and public = false;
