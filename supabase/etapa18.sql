-- Hayden Mecánica — Etapa 18: arqueos en todas las cajas.
-- Ejecutar TODO el archivo de una sola vez. Se puede correr más de una vez.
--
-- Qué hace:
-- A) arqueos_caja: el arqueo ya no necesita una caja (para "Nos deben", que
--    no es una caja sino una cuenta calculada): columna `cuenta` ('nos_deben')
--    y `sin_ajuste` (arqueo de control: se anota la diferencia y no se ajusta
--    nada).
-- B) hacer_arqueo(): en la caja Titus lo contado puede ser negativo (cuando
--    hay que compensarle a Titus). Lo demás, igual.
-- C) registrar_arqueo_control(): anota un arqueo de control (Nos deben y
--    A pagar): lo que da la cuenta real, lo que decía la app y la diferencia.
--    No mueve plata ni ajusta saldos.
--
-- No borra nada ni cambia otros datos.

begin;

-- ════════════════════════════════════════════════════════════════════════
-- A) ARQUEOS SIN CAJA / DE CONTROL
-- ════════════════════════════════════════════════════════════════════════
alter table arqueos_caja alter column caja_id drop not null;
alter table arqueos_caja add column if not exists cuenta text;
alter table arqueos_caja add column if not exists sin_ajuste boolean not null default false;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'arqueos_caja_de_algo') then
    alter table arqueos_caja add constraint arqueos_caja_de_algo
      check (caja_id is not null or cuenta is not null);
  end if;
end $$;

-- ════════════════════════════════════════════════════════════════════════
-- B) ARQUEO CON AJUSTE (cajas reales y Titus)
-- ════════════════════════════════════════════════════════════════════════
create or replace function hacer_arqueo(p_caja_id uuid, p_contado numeric)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_saldo numeric := saldo_caja(p_caja_id);
  v_dif numeric := p_contado - v_saldo;
  v_tipo text := (select tipo from cajas where id = p_caja_id);
begin
  if p_contado is null or (p_contado < 0 and v_tipo is distinct from 'titus') then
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
-- C) ARQUEO DE CONTROL (Nos deben / A pagar): sin ajuste
-- ════════════════════════════════════════════════════════════════════════
create or replace function registrar_arqueo_control(p_caja_id uuid, p_cuenta text, p_contado numeric, p_saldo_app numeric)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
begin
  if p_contado is null or p_contado < 0 or p_saldo_app is null then
    raise exception 'Escribí el monto';
  end if;
  if p_caja_id is null and p_cuenta is null then
    raise exception 'Falta de qué es el arqueo';
  end if;
  insert into arqueos_caja (caja_id, cuenta, contado, saldo_app, diferencia, sin_ajuste)
  values (p_caja_id, p_cuenta, p_contado, p_saldo_app, p_contado - p_saldo_app, true);
  return jsonb_build_object('saldo_app', p_saldo_app, 'contado', p_contado, 'diferencia', p_contado - p_saldo_app);
end;
$$;

grant execute on function registrar_arqueo_control(uuid, text, numeric, numeric) to authenticated;

commit;

notify pgrst, 'reload schema';

-- Control (opcional):
-- select created_at, coalesce(cuenta, caja_id::text), contado, saldo_app, diferencia, sin_ajuste from arqueos_caja order by created_at desc limit 5;
