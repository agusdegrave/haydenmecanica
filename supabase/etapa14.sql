-- Hayden Mecánica — Etapa 14: grupos de cajas (pestaña Caja como la de Titus).
-- Ejecutar TODO el archivo de una sola vez, ANTES de publicar el código nuevo
-- (rama etapa14). Requiere etapa11.sql y etapa13.sql ya corridos.
-- Se puede correr más de una vez sin romper nada ni duplicar.
--
-- Qué hace:
-- A) grupos_caja (nombre, orden), precargada con "Disponible" y "Diferidos".
-- B) cajas.grupo_id y cajas.orden. Las cajas que ya existen y todavía no
--    tienen grupo se ubican solas: las comunes (tipo normal) en Disponible;
--    Titus y "A pagar (cuenta corriente)" en Diferidos. "Pagó el cliente" queda
--    sin grupo (no es plata del taller y no se muestra). Solo se completan
--    columnas nuevas: no cambia ningún dato que ya estuviera cargado.
-- C) Vista saldos_cajas: suma grupo_id y orden (al final).
-- D) RLS de grupos_caja igual que el resto.
--
-- Los movimientos manuales (ingreso / egreso suelto) usan movimientos_caja
-- tipo 'ajuste' (con signo), que ya existe: no hace falta nada nuevo.

begin;

-- ════════════════════════════════════════════════════════════════════════
-- A) GRUPOS
-- ════════════════════════════════════════════════════════════════════════
create table if not exists grupos_caja (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  orden integer not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists grupos_caja_nombre_unico on grupos_caja (lower(trim(nombre)));

insert into grupos_caja (nombre, orden) values ('Disponible', 1) on conflict do nothing;
insert into grupos_caja (nombre, orden) values ('Diferidos', 2) on conflict do nothing;

-- ════════════════════════════════════════════════════════════════════════
-- B) GRUPO Y ORDEN DE CADA CAJA
-- ════════════════════════════════════════════════════════════════════════
-- "on delete restrict": un grupo con cajas no se puede borrar (solo vacíos).
alter table cajas add column if not exists grupo_id uuid references grupos_caja(id) on delete restrict;
alter table cajas add column if not exists orden integer not null default 0;
create index if not exists idx_cajas_grupo on cajas(grupo_id);

update cajas set grupo_id = (select id from grupos_caja where lower(trim(nombre)) = 'disponible')
where grupo_id is null and tipo = 'normal';

update cajas set grupo_id = (select id from grupos_caja where lower(trim(nombre)) = 'diferidos')
where grupo_id is null and tipo in ('titus', 'a_pagar');

-- Orden inicial dentro de cada grupo: por fecha de creación (solo las que
-- siguen en 0, o sea, las que nunca se ordenaron).
update cajas c set orden = x.n
from (
  select id, row_number() over (partition by grupo_id order by created_at, nombre) as n
  from cajas
  where grupo_id is not null
) x
where c.id = x.id and c.orden = 0;

-- ════════════════════════════════════════════════════════════════════════
-- C) SALDOS DE CAJAS (con grupo y orden)
-- ════════════════════════════════════════════════════════════════════════
create or replace view saldos_cajas with (security_invoker = true) as
select
  c.id as caja_id,
  c.nombre,
  c.activa,
  c.created_at,
  saldo_caja(c.id) as saldo,
  a.created_at as ultimo_arqueo_at,
  a.diferencia as ultimo_arqueo_diferencia,
  c.tipo,
  c.grupo_id,
  c.orden
from cajas c
left join lateral (
  select created_at, diferencia
  from arqueos_caja
  where caja_id = c.id
  order by created_at desc
  limit 1
) a on true;

-- ════════════════════════════════════════════════════════════════════════
-- D) RLS
-- ════════════════════════════════════════════════════════════════════════
alter table grupos_caja enable row level security;
drop policy if exists "grupos_caja_authenticated_all" on grupos_caja;
create policy "grupos_caja_authenticated_all" on grupos_caja
  for all to authenticated using (true) with check (true);

commit;

-- Control (opcional), después de correrlo:
-- select g.nombre as grupo, c.nombre, c.tipo, c.orden
-- from cajas c left join grupos_caja g on g.id = c.grupo_id
-- order by g.orden nulls last, c.orden;
