-- Hayden Mecánica — Etapa 10: tipos de trabajo, cajas, proveedores, gastos
-- y repuestos unificados (+ búsqueda rápida por patente para autos que vuelven)
-- Ejecutar TODO el archivo de una sola vez, ANTES de publicar el código nuevo
-- (rama etapa10). Se puede correr más de una vez sin romper nada ni duplicar.
--
-- Qué hace:
-- A) tipos_trabajo (precargada) + ordenes_trabajo.tipo_trabajo_id.
-- B) cajas (precargada: Efectivo, Transferencia, Titus) y proveedores.
-- C) gastos + gasto_pagos (un gasto se paga con una o más cajas).
-- D) guardar_gasto(): guarda un gasto con sus pagos de una sola vez (o nada).
-- E) Migra cada fila de `repuestos` a un gasto asignado al auto/trabajo, que
--    se le cobra al cliente, pagado en Efectivo. "Dónde se compró" pasa a ser
--    un proveedor. La tabla `repuestos` y la columna
--    ordenes_trabajo.repuestos_cobrados QUEDAN como historial, sin usarse.
-- F) RLS igual que el resto (cualquier usuario logueado lee y escribe).
-- G) Bucket `comprobantes`: ver es público, subir requiere estar logueado.
-- H) Índice en autos(patente) para encontrar rápido las visitas anteriores.
--
-- No borra ni cambia nada de lo existente.

begin;

-- ════════════════════════════════════════════════════════════════════════
-- A) TIPOS DE TRABAJO
-- ════════════════════════════════════════════════════════════════════════
create table if not exists tipos_trabajo (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  activo boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists tipos_trabajo_nombre_unico on tipos_trabajo (lower(trim(nombre)));

insert into tipos_trabajo (nombre, created_at)
select v.nombre, now() + (v.orden * interval '1 millisecond')
from (values
  (1, 'Service'), (2, 'Embrague'), (3, 'Distribución'), (4, 'Tapa de cilindros'),
  (5, 'Motor completo'), (6, 'Frenos'), (7, 'Tren delantero'), (8, 'Suspensión'),
  (9, 'Electricidad'), (10, 'Diagnóstico'), (11, 'Otros')
) as v(orden, nombre)
on conflict do nothing;

alter table ordenes_trabajo
  add column if not exists tipo_trabajo_id uuid references tipos_trabajo(id) on delete set null;
create index if not exists idx_ordenes_trabajo_tipo on ordenes_trabajo(tipo_trabajo_id);

-- ════════════════════════════════════════════════════════════════════════
-- B) CAJAS Y PROVEEDORES
-- ════════════════════════════════════════════════════════════════════════
create table if not exists cajas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  activa boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists cajas_nombre_unico on cajas (lower(trim(nombre)));

insert into cajas (nombre, created_at)
select v.nombre, now() + (v.orden * interval '1 millisecond')
from (values (1, 'Efectivo'), (2, 'Transferencia'), (3, 'Titus')) as v(orden, nombre)
on conflict do nothing;

create table if not exists proveedores (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  activo boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index if not exists proveedores_nombre_unico on proveedores (lower(trim(nombre)));

-- ════════════════════════════════════════════════════════════════════════
-- C) GASTOS
-- ════════════════════════════════════════════════════════════════════════
-- auto_id / ot_id: "on delete set null" a propósito: si se borra un auto o un
-- trabajo, la plata que se gastó sigue figurando (para las finanzas).
create table if not exists gastos (
  id uuid primary key default gen_random_uuid(),
  fecha date not null default ((now() at time zone 'America/Argentina/Buenos_Aires')::date),
  tipo text not null check (tipo in ('general', 'asignado')),
  concepto text not null,
  auto_id uuid references autos(id) on delete set null,
  ot_id uuid references ordenes_trabajo(id) on delete set null,
  proveedor_id uuid references proveedores(id) on delete set null,
  cobrar_al_cliente boolean not null default false,
  es_herramienta boolean not null default false,
  total numeric not null default 0,
  comprobante_url text,
  -- Solo para la migración: de qué fila de `repuestos` salió (evita duplicar
  -- si este archivo se corre dos veces).
  repuesto_id uuid unique,
  created_at timestamptz not null default now()
);
create index if not exists idx_gastos_fecha on gastos(fecha desc, created_at desc);
create index if not exists idx_gastos_auto on gastos(auto_id);
create index if not exists idx_gastos_ot on gastos(ot_id);

create table if not exists gasto_pagos (
  id uuid primary key default gen_random_uuid(),
  gasto_id uuid not null references gastos(id) on delete cascade,
  caja_id uuid not null references cajas(id),
  monto numeric not null check (monto > 0)
);
create index if not exists idx_gasto_pagos_gasto on gasto_pagos(gasto_id);
create index if not exists idx_gasto_pagos_caja on gasto_pagos(caja_id);

-- ════════════════════════════════════════════════════════════════════════
-- D) GUARDAR UN GASTO CON SUS PAGOS (alta o edición, todo o nada)
-- ════════════════════════════════════════════════════════════════════════
-- p_gasto: { id?, fecha, tipo, concepto, auto_id, ot_id, proveedor_id,
--            cobrar_al_cliente, es_herramienta, comprobante_url }
-- p_pagos: [ { caja_id, monto }, ... ]   (al menos uno)
-- El total se calcula acá (suma de los pagos). Devuelve el id del gasto.
create or replace function guardar_gasto(p_gasto jsonb, p_pagos jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_id uuid := coalesce(nullif(p_gasto->>'id', '')::uuid, gen_random_uuid());
  v_tipo text := p_gasto->>'tipo';
  v_total numeric;
begin
  if coalesce(jsonb_array_length(p_pagos), 0) = 0 then
    raise exception 'El gasto necesita al menos un pago';
  end if;
  if coalesce(trim(p_gasto->>'concepto'), '') = '' then
    raise exception 'Falta el concepto';
  end if;
  if v_tipo = 'asignado' and nullif(p_gasto->>'auto_id', '') is null then
    raise exception 'Falta el auto';
  end if;

  select sum((x->>'monto')::numeric) into v_total from jsonb_array_elements(p_pagos) x;

  insert into gastos (id, fecha, tipo, concepto, auto_id, ot_id, proveedor_id,
                      cobrar_al_cliente, es_herramienta, total, comprobante_url)
  values (
    v_id,
    coalesce(nullif(p_gasto->>'fecha', '')::date, (now() at time zone 'America/Argentina/Buenos_Aires')::date),
    v_tipo,
    trim(p_gasto->>'concepto'),
    case when v_tipo = 'asignado' then nullif(p_gasto->>'auto_id', '')::uuid end,
    case when v_tipo = 'asignado' then nullif(p_gasto->>'ot_id', '')::uuid end,
    nullif(p_gasto->>'proveedor_id', '')::uuid,
    v_tipo = 'asignado' and coalesce((p_gasto->>'cobrar_al_cliente')::boolean, true),
    v_tipo = 'general' and coalesce((p_gasto->>'es_herramienta')::boolean, false),
    v_total,
    nullif(p_gasto->>'comprobante_url', '')
  )
  on conflict (id) do update set
    fecha = excluded.fecha,
    tipo = excluded.tipo,
    concepto = excluded.concepto,
    auto_id = excluded.auto_id,
    ot_id = excluded.ot_id,
    proveedor_id = excluded.proveedor_id,
    cobrar_al_cliente = excluded.cobrar_al_cliente,
    es_herramienta = excluded.es_herramienta,
    total = excluded.total,
    comprobante_url = excluded.comprobante_url;

  delete from gasto_pagos where gasto_id = v_id;
  insert into gasto_pagos (gasto_id, caja_id, monto)
  select v_id, (x->>'caja_id')::uuid, (x->>'monto')::numeric
  from jsonb_array_elements(p_pagos) x;

  return v_id;
end;
$$;

grant execute on function guardar_gasto(jsonb, jsonb) to authenticated;

-- ════════════════════════════════════════════════════════════════════════
-- E) MIGRAR `repuestos` → `gastos`
-- ════════════════════════════════════════════════════════════════════════
-- "Dónde se compró" → proveedor (uno por nombre, sin importar mayúsculas)
insert into proveedores (nombre)
select distinct on (lower(trim(donde_comprado))) trim(donde_comprado)
from repuestos
where coalesce(trim(donde_comprado), '') <> ''
order by lower(trim(donde_comprado)), created_at
on conflict do nothing;

insert into gastos (fecha, tipo, concepto, auto_id, ot_id, proveedor_id, cobrar_al_cliente,
                    es_herramienta, total, comprobante_url, repuesto_id, created_at)
select
  (r.created_at at time zone 'America/Argentina/Buenos_Aires')::date,
  'asignado',
  r.descripcion,
  o.auto_id,
  r.ot_id,
  p.id,
  true,
  false,
  r.costo,
  r.ticket_url,
  r.id,
  r.created_at
from repuestos r
join ordenes_trabajo o on o.id = r.ot_id
left join proveedores p on lower(trim(p.nombre)) = lower(trim(r.donde_comprado))
where not exists (select 1 from gastos g where g.repuesto_id = r.id);

-- Cada repuesto migrado, pagado en Efectivo por su costo.
insert into gasto_pagos (gasto_id, caja_id, monto)
select g.id, c.id, g.total
from gastos g
join cajas c on lower(trim(c.nombre)) = 'efectivo'
where g.repuesto_id is not null
  and g.total > 0
  and not exists (select 1 from gasto_pagos gp where gp.gasto_id = g.id);

comment on table repuestos is 'OBSOLETA: los repuestos ahora son gastos asignados (tabla gastos). Se conserva como historial.';
comment on column ordenes_trabajo.repuestos_cobrados is 'OBSOLETA: los repuestos cobrados salen de los gastos asignados que se le cobran al cliente. Se conserva como historial.';

-- ════════════════════════════════════════════════════════════════════════
-- F) RLS
-- ════════════════════════════════════════════════════════════════════════
alter table tipos_trabajo enable row level security;
drop policy if exists "tipos_trabajo_authenticated_all" on tipos_trabajo;
create policy "tipos_trabajo_authenticated_all" on tipos_trabajo
  for all to authenticated using (true) with check (true);

alter table cajas enable row level security;
drop policy if exists "cajas_authenticated_all" on cajas;
create policy "cajas_authenticated_all" on cajas
  for all to authenticated using (true) with check (true);

alter table proveedores enable row level security;
drop policy if exists "proveedores_authenticated_all" on proveedores;
create policy "proveedores_authenticated_all" on proveedores
  for all to authenticated using (true) with check (true);

alter table gastos enable row level security;
drop policy if exists "gastos_authenticated_all" on gastos;
create policy "gastos_authenticated_all" on gastos
  for all to authenticated using (true) with check (true);

alter table gasto_pagos enable row level security;
drop policy if exists "gasto_pagos_authenticated_all" on gasto_pagos;
create policy "gasto_pagos_authenticated_all" on gasto_pagos
  for all to authenticated using (true) with check (true);

-- ════════════════════════════════════════════════════════════════════════
-- H) AUTOS QUE VUELVEN: búsqueda por patente
-- ════════════════════════════════════════════════════════════════════════
create index if not exists idx_autos_patente on autos(patente);

commit;

-- ════════════════════════════════════════════════════════════════════════
-- G) BUCKET comprobantes
-- ════════════════════════════════════════════════════════════════════════
insert into storage.buckets (id, name, public)
values ('comprobantes', 'comprobantes', true)
on conflict (id) do nothing;

drop policy if exists "comprobantes_select" on storage.objects;
create policy "comprobantes_select" on storage.objects
  for select to public using (bucket_id = 'comprobantes');

drop policy if exists "comprobantes_insert_authenticated" on storage.objects;
create policy "comprobantes_insert_authenticated" on storage.objects
  for insert to authenticated with check (bucket_id = 'comprobantes');

-- Control (opcional), después de correrlo:
-- select count(*) from repuestos;                                   -- N
-- select count(*) from gastos where repuesto_id is not null;        -- el mismo N
-- select count(*) from gastos g where repuesto_id is not null
--   and not exists (select 1 from gasto_pagos p where p.gasto_id = g.id);  -- 0 (salvo repuestos de costo 0)
-- select nombre from tipos_trabajo order by created_at;             -- los 11 tipos
-- select nombre from cajas order by created_at;                     -- Efectivo, Transferencia, Titus
