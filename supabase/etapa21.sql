-- Hayden Mecánica — Etapa 21: Datacar (datos del auto por patente)
--
-- Cada consulta a Datacar gasta un crédito. Lo que ya se consultó queda
-- guardado acá: la misma patente no se paga dos veces.
-- Lee cualquier usuario con sesión; escribe SOLO el servidor (la función
-- api/datacar, con la service_role key), por eso no hay políticas de alta.

create table if not exists consultas_datacar (
  patente text primary key,
  marca text,
  modelo text,
  anio integer,
  tipo text,
  consultado_at timestamptz not null default now(),
  consultado_por uuid
);

alter table consultas_datacar enable row level security;

drop policy if exists "consultas_datacar_select" on consultas_datacar;
create policy "consultas_datacar_select" on consultas_datacar
  for select to authenticated using (true);
