-- Hayden Mecánica — Etapa 11: Finanzas (cobros, cajas, cierres de mes)
-- Ejecutar TODO el archivo de una sola vez, ANTES de publicar el código nuevo
-- (rama etapa11). Se puede correr más de una vez sin romper nada ni duplicar.
--
-- Qué hace:
-- A) cobros: lo que paga el cliente por su auto (en partes y con varias cajas).
-- B) movimientos_caja: saldo inicial, retiro de socio, transferencia, ajuste.
-- C) arqueos_caja: cada arqueo (cuánto se contó y cuánto decía la app).
-- D) saldo_caja(): saldo de una caja = saldo inicial + cobros − pagos de
--    gastos ± movimientos. Vista saldos_cajas con el saldo y el último arqueo.
-- E) hacer_arqueo(): registra el arqueo y, si no coincide, un ajuste con la
--    diferencia (todo junto o nada).
-- F) Vista saldos_autos: total a cobrar y cobrado de cada auto (para "Por
--    cobrar" sin una consulta por auto).
-- G) cierres_mensuales: la foto del reparto de cada mes cerrado.
-- H) RLS igual que el resto (cualquier usuario logueado lee y escribe).
--
-- No borra ni cambia nada de lo existente.

begin;

-- ════════════════════════════════════════════════════════════════════════
-- A) COBROS
-- ════════════════════════════════════════════════════════════════════════
-- auto_id "on delete set null": si se borra el auto, la plata cobrada sigue
-- figurando en la caja.
create table if not exists cobros (
  id uuid primary key default gen_random_uuid(),
  auto_id uuid references autos(id) on delete set null,
  fecha date not null default ((now() at time zone 'America/Argentina/Buenos_Aires')::date),
  caja_id uuid not null references cajas(id),
  monto numeric not null check (monto > 0),
  nota text,
  created_at timestamptz not null default now()
);
create index if not exists idx_cobros_auto on cobros(auto_id);
create index if not exists idx_cobros_caja on cobros(caja_id);
create index if not exists idx_cobros_fecha on cobros(fecha desc, created_at desc);

-- ════════════════════════════════════════════════════════════════════════
-- B) MOVIMIENTOS DE CAJA
-- ════════════════════════════════════════════════════════════════════════
-- Cómo mueve el saldo cada tipo (monto siempre en pesos):
--   saldo_inicial  +monto en caja_id
--   retiro_socio   −monto en caja_id (socio: 'hayden' o 'titus')
--   transferencia  −monto en caja_id y +monto en caja_destino_id
--   ajuste         +monto en caja_id (negativo si faltaba plata)
create table if not exists movimientos_caja (
  id uuid primary key default gen_random_uuid(),
  fecha date not null default ((now() at time zone 'America/Argentina/Buenos_Aires')::date),
  caja_id uuid not null references cajas(id),
  tipo text not null check (tipo in ('saldo_inicial', 'retiro_socio', 'transferencia', 'ajuste')),
  monto numeric not null,
  caja_destino_id uuid references cajas(id),
  socio text check (socio in ('hayden', 'titus')),
  nota text,
  created_at timestamptz not null default now(),
  constraint movimientos_caja_monto check (
    (tipo = 'ajuste' and monto <> 0) or (tipo <> 'ajuste' and monto > 0)
  ),
  constraint movimientos_caja_transferencia check (
    (tipo = 'transferencia' and caja_destino_id is not null and caja_destino_id <> caja_id)
    or (tipo <> 'transferencia' and caja_destino_id is null)
  ),
  constraint movimientos_caja_socio check (
    (tipo = 'retiro_socio' and socio is not null) or (tipo <> 'retiro_socio' and socio is null)
  )
);
create index if not exists idx_movimientos_caja_caja on movimientos_caja(caja_id);
create index if not exists idx_movimientos_caja_destino on movimientos_caja(caja_destino_id);

-- ════════════════════════════════════════════════════════════════════════
-- C) ARQUEOS
-- ════════════════════════════════════════════════════════════════════════
create table if not exists arqueos_caja (
  id uuid primary key default gen_random_uuid(),
  caja_id uuid not null references cajas(id),
  contado numeric not null,
  saldo_app numeric not null,
  diferencia numeric not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_arqueos_caja on arqueos_caja(caja_id, created_at desc);

-- ════════════════════════════════════════════════════════════════════════
-- D) SALDO DE CADA CAJA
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
    + coalesce((
        select sum(case when tipo in ('retiro_socio', 'transferencia') then -monto else monto end)
        from movimientos_caja where caja_id = p_caja_id
      ), 0)
    + coalesce((
        select sum(monto) from movimientos_caja
        where caja_destino_id = p_caja_id and tipo = 'transferencia'
      ), 0);
$$;

grant execute on function saldo_caja(uuid) to authenticated;

create or replace view saldos_cajas with (security_invoker = true) as
select
  c.id as caja_id,
  c.nombre,
  c.activa,
  c.created_at,
  saldo_caja(c.id) as saldo,
  a.created_at as ultimo_arqueo_at,
  a.diferencia as ultimo_arqueo_diferencia
from cajas c
left join lateral (
  select created_at, diferencia
  from arqueos_caja
  where caja_id = c.id
  order by created_at desc
  limit 1
) a on true;

grant select on saldos_cajas to authenticated;

-- ════════════════════════════════════════════════════════════════════════
-- E) ARQUEO (todo o nada)
-- ════════════════════════════════════════════════════════════════════════
-- Devuelve { saldo_app, contado, diferencia }.
create or replace function hacer_arqueo(p_caja_id uuid, p_contado numeric)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_saldo numeric := saldo_caja(p_caja_id);
  v_dif numeric := p_contado - v_saldo;
begin
  if p_contado is null or p_contado < 0 then
    raise exception 'Escribí cuánto contaste';
  end if;
  if v_dif <> 0 then
    insert into movimientos_caja (caja_id, tipo, monto, nota)
    values (p_caja_id, 'ajuste', v_dif, 'Arqueo');
  end if;
  insert into arqueos_caja (caja_id, contado, saldo_app, diferencia)
  values (p_caja_id, p_contado, v_saldo, v_dif);
  return jsonb_build_object('saldo_app', v_saldo, 'contado', p_contado, 'diferencia', v_dif);
end;
$$;

grant execute on function hacer_arqueo(uuid, numeric) to authenticated;

-- ════════════════════════════════════════════════════════════════════════
-- F) TOTAL Y COBRADO DE CADA AUTO
-- ════════════════════════════════════════════════════════════════════════
-- total = mano de obra de sus trabajos + gastos asignados que se le cobran
-- (misma cuenta que totalAuto() en src/lib/dinero.js).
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
      select sum(g.total) from gastos g
      where g.auto_id = a.id and g.tipo = 'asignado' and g.cobrar_al_cliente
    ), 0) as total,
  coalesce((select sum(c.monto) from cobros c where c.auto_id = a.id), 0) as cobrado
from autos a;

grant select on saldos_autos to authenticated;

create index if not exists idx_autos_fecha_egreso on autos(fecha_egreso);

-- ════════════════════════════════════════════════════════════════════════
-- G) CIERRES DE MES
-- ════════════════════════════════════════════════════════════════════════
create table if not exists cierres_mensuales (
  mes date primary key check (extract(day from mes) = 1),
  ganancia_neta numeric not null,
  parte numeric not null,
  retiro_hayden numeric not null,
  pago_deuda numeric not null default 0,
  deuda_anterior numeric not null default 0,
  deuda_final numeric not null default 0,
  titus_recibe numeric not null,
  detalle jsonb not null default '{}'::jsonb,
  cerrado_at timestamptz not null default now()
);

-- ════════════════════════════════════════════════════════════════════════
-- H) RLS
-- ════════════════════════════════════════════════════════════════════════
alter table cobros enable row level security;
drop policy if exists "cobros_authenticated_all" on cobros;
create policy "cobros_authenticated_all" on cobros
  for all to authenticated using (true) with check (true);

alter table movimientos_caja enable row level security;
drop policy if exists "movimientos_caja_authenticated_all" on movimientos_caja;
create policy "movimientos_caja_authenticated_all" on movimientos_caja
  for all to authenticated using (true) with check (true);

alter table arqueos_caja enable row level security;
drop policy if exists "arqueos_caja_authenticated_all" on arqueos_caja;
create policy "arqueos_caja_authenticated_all" on arqueos_caja
  for all to authenticated using (true) with check (true);

alter table cierres_mensuales enable row level security;
drop policy if exists "cierres_mensuales_authenticated_all" on cierres_mensuales;
create policy "cierres_mensuales_authenticated_all" on cierres_mensuales
  for all to authenticated using (true) with check (true);

commit;

-- Control (opcional), después de correrlo:
-- select nombre, saldo from saldos_cajas order by created_at;   -- todas las cajas (saldo negativo hasta cargar el saldo inicial)
-- select count(*) from saldos_autos;                            -- = cantidad de autos
-- select * from cierres_mensuales;                              -- vacío
