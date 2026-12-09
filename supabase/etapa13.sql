-- Hayden Mecánica — Etapa 13: cajas especiales, cuenta corriente con
-- proveedores y monto estimado de los turnos.
-- Ejecutar TODO el archivo de una sola vez, ANTES de publicar el código nuevo
-- (rama etapa13). Requiere etapa11.sql y etapa12.sql ya corridos.
-- Se puede correr más de una vez sin romper nada ni duplicar.
--
-- Qué hace:
-- A) cajas.tipo: 'normal' | 'titus' | 'cliente' | 'a_pagar'. La caja Titus
--    pasa a tipo 'titus' (única fila existente que se modifica, pedido
--    explícito). Se agregan dos cajas especiales:
--      "Pagó el cliente" (tipo cliente): el cliente pagó el repuesto; no mueve
--        plata del taller ni suma al total a cobrar del auto.
--      "A pagar (cuenta corriente)" (tipo a_pagar): la compra queda como deuda
--        con su proveedor.
-- B) pagos_proveedor: lo que se le paga a un proveedor desde una caja real
--    (total o parcial) para saldar compras "A pagar".
-- C) saldo_caja(): ahora también resta los pagos a proveedores.
-- D) Vista deudas_proveedores: comprado a cuenta, pagado y deuda por proveedor.
-- E) Vista saldos_autos: el total a cobrar ya no cuenta lo que pagó el cliente.
-- F) Vista saldos_cajas: suma la columna tipo (al final).
-- G) turnos.monto_estimado (mano de obra estimada, opcional).
-- H) RLS de pagos_proveedor igual que el resto.

begin;

-- ════════════════════════════════════════════════════════════════════════
-- A) TIPO DE CAJA Y CAJAS ESPECIALES
-- ════════════════════════════════════════════════════════════════════════
alter table cajas add column if not exists tipo text not null default 'normal';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'cajas_tipo_valido') then
    alter table cajas add constraint cajas_tipo_valido
      check (tipo in ('normal', 'titus', 'cliente', 'a_pagar'));
  end if;
end $$;

update cajas set tipo = 'titus' where lower(trim(nombre)) = 'titus' and tipo = 'normal';

insert into cajas (nombre, tipo) values ('Pagó el cliente', 'cliente') on conflict do nothing;
insert into cajas (nombre, tipo) values ('A pagar (cuenta corriente)', 'a_pagar') on conflict do nothing;
-- Por si ya existían con ese nombre (tipo normal), se marcan como especiales.
update cajas set tipo = 'cliente' where lower(trim(nombre)) = 'pagó el cliente' and tipo = 'normal';
update cajas set tipo = 'a_pagar' where lower(trim(nombre)) = 'a pagar (cuenta corriente)' and tipo = 'normal';

-- ════════════════════════════════════════════════════════════════════════
-- B) PAGOS A PROVEEDORES
-- ════════════════════════════════════════════════════════════════════════
-- proveedor_id null = compras a pagar sin proveedor cargado.
create table if not exists pagos_proveedor (
  id uuid primary key default gen_random_uuid(),
  fecha date not null default ((now() at time zone 'America/Argentina/Buenos_Aires')::date),
  proveedor_id uuid references proveedores(id) on delete set null,
  caja_id uuid not null references cajas(id),
  monto numeric not null check (monto > 0),
  nota text,
  created_at timestamptz not null default now()
);
create index if not exists idx_pagos_proveedor_proveedor on pagos_proveedor(proveedor_id);
create index if not exists idx_pagos_proveedor_caja on pagos_proveedor(caja_id);

-- ════════════════════════════════════════════════════════════════════════
-- C) SALDO DE CADA CAJA (ahora con pagos a proveedores)
-- ════════════════════════════════════════════════════════════════════════
create or replace function saldo_caja(p_caja_id uuid)
returns numeric
language sql
stable
security invoker
set search_path = public
as $$
  select
    coalesce((select sum(monto) from cobros where caja_id = p_caja_id), 0)
    - coalesce((select sum(monto) from gasto_pagos where caja_id = p_caja_id), 0)
    - coalesce((select sum(monto) from pagos_proveedor where caja_id = p_caja_id), 0)
    + coalesce((
        select sum(case when tipo in ('retiro_socio', 'transferencia') then -monto else monto end)
        from movimientos_caja where caja_id = p_caja_id
      ), 0)
    + coalesce((
        select sum(monto) from movimientos_caja
        where caja_destino_id = p_caja_id and tipo = 'transferencia'
      ), 0);
$$;

-- ════════════════════════════════════════════════════════════════════════
-- D) DEUDA CON CADA PROVEEDOR
-- ════════════════════════════════════════════════════════════════════════
-- Las compras "sin proveedor" se agrupan con una clave fija (uuid en ceros).
create or replace view deudas_proveedores with (security_invoker = true) as
with compras as (
  select coalesce(g.proveedor_id, '00000000-0000-0000-0000-000000000000'::uuid) as clave,
         sum(gp.monto) as monto,
         count(distinct g.id) as cantidad,
         min(g.fecha) as desde
  from gasto_pagos gp
  join gastos g on g.id = gp.gasto_id
  join cajas c on c.id = gp.caja_id
  where c.tipo = 'a_pagar'
  group by 1
),
pagos as (
  select coalesce(proveedor_id, '00000000-0000-0000-0000-000000000000'::uuid) as clave,
         sum(monto) as monto
  from pagos_proveedor
  group by 1
)
select
  nullif(coalesce(c.clave, p.clave), '00000000-0000-0000-0000-000000000000'::uuid) as proveedor_id,
  pr.nombre,
  coalesce(c.monto, 0) as comprado,
  coalesce(p.monto, 0) as pagado,
  coalesce(c.monto, 0) - coalesce(p.monto, 0) as deuda,
  coalesce(c.cantidad, 0) as compras,
  c.desde
from compras c
full join pagos p on p.clave = c.clave
left join proveedores pr on pr.id = coalesce(c.clave, p.clave);

grant select on deudas_proveedores to authenticated;

-- ════════════════════════════════════════════════════════════════════════
-- E) TOTAL Y COBRADO DE CADA AUTO (sin lo que pagó el cliente)
-- ════════════════════════════════════════════════════════════════════════
create or replace view saldos_autos with (security_invoker = true) as
select
  a.id as auto_id,
  a.patente,
  a.marca,
  a.modelo,
  a.cliente_nombre,
  a.fecha_egreso,
  coalesce((select sum(o.mano_obra) from ordenes_trabajo o where o.auto_id = a.id), 0)
  + coalesce((
      select sum(gp.monto)
      from gastos g
      join gasto_pagos gp on gp.gasto_id = g.id
      join cajas c on c.id = gp.caja_id
      where g.auto_id = a.id and g.tipo = 'asignado' and g.cobrar_al_cliente and c.tipo <> 'cliente'
    ), 0) as total,
  coalesce((select sum(c.monto) from cobros c where c.auto_id = a.id), 0) as cobrado
from autos a;

-- ════════════════════════════════════════════════════════════════════════
-- F) SALDOS DE CAJAS (con el tipo)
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
  c.tipo
from cajas c
left join lateral (
  select created_at, diferencia
  from arqueos_caja
  where caja_id = c.id
  order by created_at desc
  limit 1
) a on true;

-- ════════════════════════════════════════════════════════════════════════
-- G) MONTO ESTIMADO DE LOS TURNOS
-- ════════════════════════════════════════════════════════════════════════
alter table turnos add column if not exists monto_estimado numeric;

-- ════════════════════════════════════════════════════════════════════════
-- H) RLS
-- ════════════════════════════════════════════════════════════════════════
alter table pagos_proveedor enable row level security;
drop policy if exists "pagos_proveedor_authenticated_all" on pagos_proveedor;
create policy "pagos_proveedor_authenticated_all" on pagos_proveedor
  for all to authenticated using (true) with check (true);

commit;

-- Control (opcional), después de correrlo:
-- select nombre, tipo from cajas order by created_at;   -- Titus = titus, "Pagó el cliente" = cliente, "A pagar (cuenta corriente)" = a_pagar
-- select * from deudas_proveedores;                     -- vacío hasta cargar compras "A pagar"
-- select count(*) from saldos_autos;                    -- = cantidad de autos
