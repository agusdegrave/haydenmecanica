-- Hayden Mecánica — Etapa 9: peritaje de entrada firmado por el dueño
-- Ejecutar TODO el archivo de una sola vez, ANTES de publicar el código nuevo
-- (rama etapa9). Se puede correr más de una vez sin romper nada.
--
-- Qué hace:
-- A) Tabla peritajes: uno por auto (cómo entró + revisión técnica + firma).
-- B) Tabla peritaje_items: cada ítem del checklist (la lista de ítems está
--    en el código, src/lib/checklistPeritaje.js, no en la base).
-- C) Tabla peritaje_fotos: fotos generales (frente, atrás, izquierda,
--    derecha, tablero) y fotos de daños de carrocería.
-- D) recomendaciones.peritaje_item_id: de qué ítem salió la recomendación
--    (así, si se corrige el ítem, se actualiza la misma y no se duplica).
-- E) RLS igual que el resto: cualquier usuario logueado lee y escribe.
--    Extra: un peritaje FIRMADO ya no se puede cambiar (ni sus ítems ni sus
--    fotos); solo se le puede cargar el PDF si faltaba.
-- F) Bucket `peritajes` (fotos, firma y PDF): ver es público (el PDF y las
--    fotos se muestran en el link del cliente), subir requiere estar logueado.
--
-- No borra ni cambia nada de lo existente.

begin;

-- ════════════════════════════════════════════════════════════════════════
-- A) PERITAJES
-- ════════════════════════════════════════════════════════════════════════
create table if not exists peritajes (
  id uuid primary key default gen_random_uuid(),
  auto_id uuid not null unique references autos(id) on delete cascade,
  km integer,
  nivel_nafta text check (nivel_nafta in ('reserva', '1/4', '1/2', '3/4', 'lleno')),
  testigos_tablero text,
  puntaje integer check (puntaje between 0 and 100),
  proximo_service_km integer,
  observaciones text,
  estado text not null default 'borrador' check (estado in ('borrador', 'firmado')),
  firmante_nombre text,
  firma_url text,
  firmado_at timestamptz,
  pdf_url text,
  created_at timestamptz not null default now()
);

-- ════════════════════════════════════════════════════════════════════════
-- B) PERITAJE_ITEMS
-- ════════════════════════════════════════════════════════════════════════
create table if not exists peritaje_items (
  id uuid primary key default gen_random_uuid(),
  peritaje_id uuid not null references peritajes(id) on delete cascade,
  seccion text not null,
  item text not null,
  valor text check (valor in ('bien', 'regular', 'mal', 'no_aplica', 'si', 'no')),
  porcentaje integer check (porcentaje between 0 and 100),
  numero numeric,
  nota text,
  foto_url text,
  created_at timestamptz not null default now(),
  -- Un renglón por ítem: el guardado automático pisa el mismo renglón.
  unique (peritaje_id, seccion, item)
);

-- ════════════════════════════════════════════════════════════════════════
-- C) PERITAJE_FOTOS
-- ════════════════════════════════════════════════════════════════════════
create table if not exists peritaje_fotos (
  id uuid primary key default gen_random_uuid(),
  peritaje_id uuid not null references peritajes(id) on delete cascade,
  tipo text not null check (tipo in ('frente', 'atras', 'izquierda', 'derecha', 'tablero', 'danio')),
  zona text,
  nota text,
  url text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_peritaje_fotos_peritaje_id on peritaje_fotos(peritaje_id);

-- ════════════════════════════════════════════════════════════════════════
-- D) RECOMENDACIONES.PERITAJE_ITEM_ID
-- ════════════════════════════════════════════════════════════════════════
alter table recomendaciones
  add column if not exists peritaje_item_id uuid references peritaje_items(id) on delete set null;

-- Una sola recomendación por ítem (varias recomendaciones manuales sin ítem
-- siguen permitidas: los vacíos no chocan entre sí).
create unique index if not exists uq_recomendaciones_peritaje_item
  on recomendaciones(peritaje_item_id);

-- ════════════════════════════════════════════════════════════════════════
-- E) RLS
-- ════════════════════════════════════════════════════════════════════════
alter table peritajes enable row level security;
drop policy if exists "peritajes_authenticated_all" on peritajes;
create policy "peritajes_authenticated_all" on peritajes
  for all to authenticated using (true) with check (true);

-- ¿El peritaje sigue en borrador? (para ítems y fotos)
create or replace function peritaje_en_borrador(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from peritajes where id = p_id and estado = 'borrador');
$$;

alter table peritaje_items enable row level security;
drop policy if exists "peritaje_items_select" on peritaje_items;
create policy "peritaje_items_select" on peritaje_items
  for select to authenticated using (true);
drop policy if exists "peritaje_items_insert" on peritaje_items;
create policy "peritaje_items_insert" on peritaje_items
  for insert to authenticated with check (peritaje_en_borrador(peritaje_id));
drop policy if exists "peritaje_items_update" on peritaje_items;
create policy "peritaje_items_update" on peritaje_items
  for update to authenticated
  using (peritaje_en_borrador(peritaje_id)) with check (peritaje_en_borrador(peritaje_id));
drop policy if exists "peritaje_items_delete" on peritaje_items;
create policy "peritaje_items_delete" on peritaje_items
  for delete to authenticated using (peritaje_en_borrador(peritaje_id));

alter table peritaje_fotos enable row level security;
drop policy if exists "peritaje_fotos_select" on peritaje_fotos;
create policy "peritaje_fotos_select" on peritaje_fotos
  for select to authenticated using (true);
drop policy if exists "peritaje_fotos_insert" on peritaje_fotos;
create policy "peritaje_fotos_insert" on peritaje_fotos
  for insert to authenticated with check (peritaje_en_borrador(peritaje_id));
drop policy if exists "peritaje_fotos_update" on peritaje_fotos;
create policy "peritaje_fotos_update" on peritaje_fotos
  for update to authenticated
  using (peritaje_en_borrador(peritaje_id)) with check (peritaje_en_borrador(peritaje_id));
drop policy if exists "peritaje_fotos_delete" on peritaje_fotos;
create policy "peritaje_fotos_delete" on peritaje_fotos
  for delete to authenticated using (peritaje_en_borrador(peritaje_id));

-- Un peritaje firmado queda congelado: lo único que se le puede cargar
-- después es el PDF (por si falló al generarlo en el momento de la firma).
create or replace function peritaje_firmado_congelado()
returns trigger
language plpgsql
as $$
begin
  if old.estado = 'firmado' then
    if (to_jsonb(new) - 'pdf_url') is distinct from (to_jsonb(old) - 'pdf_url') then
      raise exception 'El peritaje ya está firmado y no se puede modificar';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_peritaje_firmado_congelado on peritajes;
create trigger trg_peritaje_firmado_congelado
  before update on peritajes
  for each row execute function peritaje_firmado_congelado();

commit;

-- ════════════════════════════════════════════════════════════════════════
-- F) BUCKET peritajes
-- ════════════════════════════════════════════════════════════════════════
insert into storage.buckets (id, name, public)
values ('peritajes', 'peritajes', true)
on conflict (id) do nothing;

drop policy if exists "peritajes_select" on storage.objects;
create policy "peritajes_select" on storage.objects
  for select to public using (bucket_id = 'peritajes');

drop policy if exists "peritajes_insert_authenticated" on storage.objects;
create policy "peritajes_insert_authenticated" on storage.objects
  for insert to authenticated with check (bucket_id = 'peritajes');

-- Control (opcional), después de correrlo:
-- select count(*) from peritajes;                     -- 0 (tabla nueva, vacía)
-- select public from storage.buckets where id = 'peritajes';   -- true
