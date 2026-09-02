-- Hayden Mecánica — Etapa 4 (repuestos, rentabilidad, recomendaciones)
-- Ejecutar en el SQL Editor de Supabase, después de las etapas anteriores.

create table if not exists repuestos (
  id uuid primary key default gen_random_uuid(),
  ot_id uuid not null references ordenes_trabajo(id) on delete cascade,
  descripcion text not null,
  costo numeric not null,
  donde_comprado text,
  ticket_url text,
  created_at timestamptz not null default now()
);

create index if not exists idx_repuestos_ot_id on repuestos(ot_id);
alter table repuestos disable row level security;

-- Bucket público para las fotos de tickets (mismo criterio que checkpoint-fotos).
insert into storage.buckets (id, name, public)
values ('tickets', 'tickets', true)
on conflict (id) do nothing;

create policy "tickets_select" on storage.objects
  for select to public using (bucket_id = 'tickets');

create policy "tickets_insert" on storage.objects
  for insert to public with check (bucket_id = 'tickets');

-- Las recomendaciones cuelgan del AUTO (no de la OT): sobreviven al trabajo
-- y aparecen la próxima vez que el auto entra al taller.
create table if not exists recomendaciones (
  id uuid primary key default gen_random_uuid(),
  auto_id uuid not null references autos(id) on delete cascade,
  texto text not null,
  urgencia text not null default 'sugerido' check (urgencia in ('urgente', 'pronto', 'sugerido')),
  resuelta boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_recomendaciones_auto_id on recomendaciones(auto_id);
alter table recomendaciones disable row level security;
