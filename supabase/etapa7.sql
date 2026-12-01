-- Hayden Mecánica — Etapa 7: SQL para correr en el SQL Editor de Supabase
-- Copiá TODO este archivo y ejecutalo de una sola vez (botón Run).
-- Se puede correr más de una vez sin romper nada.
-- Orden: A) patentes en mayúsculas  B) orígenes editables  C) presupuesto dividido
-- (Son los mismos scripts que están por separado en supabase/2026-12_*.sql)

-- ════════════════════════════════════════════════════════════════════════
-- A) PATENTES EN MAYÚSCULAS
-- ════════════════════════════════════════════════════════════════════════
update autos
set patente = upper(trim(patente))
where patente <> upper(trim(patente));

-- ════════════════════════════════════════════════════════════════════════
-- B) ORÍGENES EDITABLES
-- ════════════════════════════════════════════════════════════════════════
begin;

-- 1) Tabla de orígenes
create table if not exists origenes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

-- No permitir dos orígenes con el mismo nombre (sin importar mayúsculas)
create unique index if not exists origenes_nombre_unico on origenes (lower(trim(nombre)));

insert into origenes (nombre) values ('Particular'), ('Titus')
on conflict do nothing;

-- Mismo criterio de seguridad que el resto de las tablas (etapa 6)
alter table origenes enable row level security;
drop policy if exists "origenes_authenticated_all" on origenes;
create policy "origenes_authenticated_all" on origenes
  for all to authenticated using (true) with check (true);

-- 2) Referencia desde autos + migración de los datos existentes
alter table autos add column if not exists origen_id uuid references origenes(id);
create index if not exists idx_autos_origen_id on autos(origen_id);

update autos a
set origen_id = o.id
from origenes o
where a.origen_id is null
  and lower(trim(o.nombre)) = lower(trim(a.origen));

-- 3) Sacar el check constraint de autos.origen (sea cual sea su nombre)
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.autos'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%origen%'
  loop
    execute format('alter table autos drop constraint %I', c.conname);
  end loop;
end $$;

-- 4) La columna vieja deja de ser obligatoria y de tener valor por defecto
alter table autos alter column origen drop not null;
alter table autos alter column origen drop default;
comment on column autos.origen is 'OBSOLETA: se reemplazó por origen_id (tabla origenes). Se conserva como historial.';

commit;

-- Control (opcional): tiene que dar 0. Si da más, hay autos sin origen asignado.
-- select count(*) from autos where origen_id is null;

-- ════════════════════════════════════════════════════════════════════════
-- C) PRESUPUESTO DIVIDIDO (mano de obra + repuestos cobrados)
-- ════════════════════════════════════════════════════════════════════════
begin;

alter table ordenes_trabajo add column if not exists mano_obra numeric;
alter table ordenes_trabajo add column if not exists repuestos_cobrados numeric;

update ordenes_trabajo
set mano_obra = presupuesto,
    repuestos_cobrados = 0
where mano_obra is null
  and repuestos_cobrados is null;

comment on column ordenes_trabajo.presupuesto is 'OBSOLETA: se reemplazó por mano_obra + repuestos_cobrados. Se conserva como historial.';

commit;
