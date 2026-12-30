-- Hayden Mecánica — Etapa 19: gastos extras de un auto.
-- Ejecutar TODO el archivo de una sola vez. Se puede correr más de una vez.
--
-- Qué hace:
-- A) gastos.es_extra (sí / no, arranca en no): el gasto de un auto es un
--    "gasto extra" (nafta, lavado, pulido, trabajos de terceros...) y no un
--    repuesto. La plata se calcula igual que con los repuestos: se le cobra al
--    cliente, lo absorbe el taller o lo pagó el cliente directo.
-- B) guardar_gasto(): guarda también es_extra (solo en gastos de un auto).
--
-- No borra nada ni cambia otros datos: todo lo ya cargado queda como repuesto.

begin;

alter table public.gastos add column if not exists es_extra boolean not null default false;

-- p_gasto: { id?, fecha, tipo, concepto, auto_id, ot_id, proveedor_id,
--            cobrar_al_cliente, es_herramienta, es_extra, comprobante_url }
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
                      cobrar_al_cliente, es_herramienta, es_extra, total, comprobante_url)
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
    v_tipo = 'asignado' and coalesce((p_gasto->>'es_extra')::boolean, false),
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
    es_extra = excluded.es_extra,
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

commit;

notify pgrst, 'reload schema';

-- Control (opcional):
-- select concepto, total, es_extra from gastos where tipo = 'asignado' order by created_at desc limit 5;
