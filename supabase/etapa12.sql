-- Hayden Mecánica — Etapa 12: Turnos y horas estimadas
-- Ejecutar TODO el archivo de una sola vez, ANTES de publicar el código nuevo
-- (rama etapa12, que sale de etapa11: correr antes etapa11.sql).
-- Se puede correr más de una vez sin romper nada ni duplicar.
--
-- Qué hace:
-- A) ordenes_trabajo.horas_estimadas (los trabajos viejos quedan vacíos).
-- B) config_taller: UNA sola fila con el horario del taller (lunes a viernes
--    de 9 a 19). Se edita desde Ajustes en la app.
-- C) turnos: los autos que tienen que venir (pendiente / ingresado /
--    cancelado), con sus horas estimadas y si es sobreturno.
-- D) RLS igual que el resto (cualquier usuario logueado lee y escribe).
--
-- No borra ni cambia nada de lo existente.

begin;

-- ════════════════════════════════════════════════════════════════════════
-- A) HORAS ESTIMADAS POR TRABAJO
-- ════════════════════════════════════════════════════════════════════════
alter table ordenes_trabajo add column if not exists horas_estimadas numeric;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'ordenes_trabajo_horas_estimadas_positivas') then
    alter table ordenes_trabajo
      add constraint ordenes_trabajo_horas_estimadas_positivas
      check (horas_estimadas is null or horas_estimadas > 0);
  end if;
end $$;

-- ════════════════════════════════════════════════════════════════════════
-- B) HORARIO DEL TALLER (una sola fila)
-- ════════════════════════════════════════════════════════════════════════
-- dias_laborables: 1 = lunes ... 7 = domingo.
create table if not exists config_taller (
  id boolean primary key default true check (id),
  dias_laborables smallint[] not null default '{1,2,3,4,5}',
  hora_inicio numeric not null default 9 check (hora_inicio >= 0 and hora_inicio < 24),
  hora_fin numeric not null default 19 check (hora_fin > 0 and hora_fin <= 24),
  updated_at timestamptz not null default now(),
  constraint config_taller_horario check (hora_fin > hora_inicio),
  constraint config_taller_dias check (
    cardinality(dias_laborables) > 0 and dias_laborables <@ '{1,2,3,4,5,6,7}'::smallint[]
  )
);

insert into config_taller (id) values (true) on conflict (id) do nothing;

-- ════════════════════════════════════════════════════════════════════════
-- C) TURNOS
-- ════════════════════════════════════════════════════════════════════════
create table if not exists turnos (
  id uuid primary key default gen_random_uuid(),
  fecha_hora timestamptz not null,
  cliente_nombre text,
  cliente_telefono text,
  patente text,
  marca text,
  modelo text,
  descripcion text,
  horas_estimadas numeric check (horas_estimadas is null or horas_estimadas > 0),
  sobreturno boolean not null default false,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'ingresado', 'cancelado')),
  auto_id uuid references autos(id) on delete set null,
  nota text,
  created_at timestamptz not null default now()
);
create index if not exists idx_turnos_estado_fecha on turnos(estado, fecha_hora);
create index if not exists idx_turnos_auto on turnos(auto_id);

-- ════════════════════════════════════════════════════════════════════════
-- D) RLS
-- ════════════════════════════════════════════════════════════════════════
alter table config_taller enable row level security;
drop policy if exists "config_taller_authenticated_all" on config_taller;
create policy "config_taller_authenticated_all" on config_taller
  for all to authenticated using (true) with check (true);

alter table turnos enable row level security;
drop policy if exists "turnos_authenticated_all" on turnos;
create policy "turnos_authenticated_all" on turnos
  for all to authenticated using (true) with check (true);

commit;

-- Control (opcional), después de correrlo:
-- select * from config_taller;                                       -- 1 fila: {1,2,3,4,5}, 9, 19
-- select count(*) from ordenes_trabajo where horas_estimadas is null; -- todos los trabajos viejos
-- select count(*) from turnos;                                        -- 0
