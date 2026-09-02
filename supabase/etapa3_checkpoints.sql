-- Hayden Mecánica — Etapa 3 (checkpoints con fotos y notas)
-- Ejecutar en el SQL Editor de Supabase, después del schema.sql de la Etapa 1.

create table if not exists checkpoints (
  id uuid primary key default gen_random_uuid(),
  ot_id uuid not null references ordenes_trabajo(id) on delete cascade,
  titulo text not null,
  nota text,
  completado boolean not null default false,
  completado_at timestamptz,
  orden integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists checkpoint_fotos (
  id uuid primary key default gen_random_uuid(),
  checkpoint_id uuid not null references checkpoints(id) on delete cascade,
  url text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_checkpoints_ot_id on checkpoints(ot_id);
create index if not exists idx_checkpoint_fotos_checkpoint_id on checkpoint_fotos(checkpoint_id);

alter table checkpoints disable row level security;
alter table checkpoint_fotos disable row level security;

-- Bucket público de Storage para las fotos (nunca base64 en la base, ver nota abajo).
insert into storage.buckets (id, name, public)
values ('checkpoint-fotos', 'checkpoint-fotos', true)
on conflict (id) do nothing;

-- Storage tiene RLS activado por default en storage.objects. Sin login todavía,
-- se habilita lectura/escritura en este bucket para poder subir y mostrar fotos
-- con la anon key (mismo criterio que el resto de las tablas de la app).
create policy "checkpoint_fotos_select" on storage.objects
  for select to public using (bucket_id = 'checkpoint-fotos');

create policy "checkpoint_fotos_insert" on storage.objects
  for insert to public with check (bucket_id = 'checkpoint-fotos');
