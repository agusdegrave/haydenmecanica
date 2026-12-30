-- Hayden Mecánica — Etapa 20: arqueos con responsable, motivo y aprobación.
-- Ejecutar TODO el archivo de una sola vez. Se puede correr más de una vez.
--
-- Qué hace:
-- A) perfiles.aprueba_arqueos: quién puede aprobar o rechazar arqueos (se
--    marca aparte, por SQL, igual que el alta de los perfiles).
-- B) arqueos_caja: quién lo hizo (hecho_por / hecho_por_nombre), el motivo de
--    la diferencia, el estado (pendiente / aprobado / rechazado) y quién lo
--    resolvió y cuándo. Los arqueos ya hechos quedan "aprobado" (ya habían
--    ajustado el saldo).
-- C) hacer_arqueo(): ya NO ajusta el saldo al guardar. Si no coincide pide el
--    motivo y el arqueo queda PENDIENTE. Si coincide queda aprobado solo.
-- D) registrar_arqueo_control() (Nos deben / A pagar): igual, con motivo y
--    pendiente si hay diferencia.
-- E) resolver_arqueo(): aprobar (recién ahí se ajusta el saldo de la caja por
--    la diferencia) o rechazar (no cambia nada). Solo quien tiene
--    aprueba_arqueos.
--
-- No borra nada ni cambia saldos.

begin;

-- ════════════════════════════════════════════════════════════════════════
-- A) QUIÉN APRUEBA
-- ════════════════════════════════════════════════════════════════════════
alter table public.perfiles add column if not exists aprueba_arqueos boolean not null default false;

-- ════════════════════════════════════════════════════════════════════════
-- B) DATOS NUEVOS DEL ARQUEO
-- ════════════════════════════════════════════════════════════════════════
alter table arqueos_caja add column if not exists hecho_por uuid;
alter table arqueos_caja add column if not exists hecho_por_nombre text;
alter table arqueos_caja add column if not exists motivo text;
alter table arqueos_caja add column if not exists estado text not null default 'aprobado';
alter table arqueos_caja add column if not exists resuelto_por uuid;
alter table arqueos_caja add column if not exists resuelto_por_nombre text;
alter table arqueos_caja add column if not exists resuelto_at timestamptz;
alter table arqueos_caja add column if not exists nota_resolucion text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'arqueos_caja_estado_valido') then
    alter table arqueos_caja add constraint arqueos_caja_estado_valido
      check (estado in ('pendiente', 'aprobado', 'rechazado'));
  end if;
end $$;

-- Nombre de quien está usando la app: el de su perfil o, si no tiene, la
-- primera parte de su mail.
create or replace function nombre_usuario_actual()
returns text
language sql
stable
security invoker
set search_path = public
as $$
  select coalesce(
    (select nullif(trim(nombre), '') from perfiles where user_id = auth.uid()),
    nullif(split_part(coalesce(auth.jwt() ->> 'email', ''), '@', 1), ''),
    'Sin nombre'
  );
$$;

grant execute on function nombre_usuario_actual() to authenticated;

-- ════════════════════════════════════════════════════════════════════════
-- C) ARQUEO DE UNA CAJA (real o Titus): queda pendiente si no coincide
-- ════════════════════════════════════════════════════════════════════════
-- La versión anterior (2 parámetros) se saca para que no queden dos con el
-- mismo nombre; la nueva la reemplaza (el motivo es opcional si coincide).
drop function if exists hacer_arqueo(uuid, numeric);

create or replace function hacer_arqueo(p_caja_id uuid, p_contado numeric, p_motivo text default null)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_saldo numeric := saldo_caja(p_caja_id);
  v_dif numeric := p_contado - v_saldo;
  v_tipo text := (select tipo from cajas where id = p_caja_id);
  v_estado text;
begin
  if p_contado is null or (p_contado < 0 and v_tipo is distinct from 'titus') then
    raise exception 'Escribí cuánto contaste';
  end if;
  if v_dif <> 0 and coalesce(trim(p_motivo), '') = '' then
    raise exception 'Explicá por qué hay diferencia';
  end if;
  v_estado := case when v_dif = 0 then 'aprobado' else 'pendiente' end;
  insert into arqueos_caja (caja_id, contado, saldo_app, diferencia, motivo, estado, hecho_por, hecho_por_nombre)
  values (p_caja_id, p_contado, v_saldo, v_dif, nullif(trim(p_motivo), ''), v_estado, auth.uid(), nombre_usuario_actual());
  return jsonb_build_object('saldo_app', v_saldo, 'contado', p_contado, 'diferencia', v_dif, 'estado', v_estado);
end;
$$;

grant execute on function hacer_arqueo(uuid, numeric, text) to authenticated;

-- ════════════════════════════════════════════════════════════════════════
-- D) ARQUEO DE CONTROL (Nos deben / A pagar)
-- ════════════════════════════════════════════════════════════════════════
drop function if exists registrar_arqueo_control(uuid, text, numeric, numeric);

create or replace function registrar_arqueo_control(
  p_caja_id uuid, p_cuenta text, p_contado numeric, p_saldo_app numeric, p_motivo text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_dif numeric := p_contado - p_saldo_app;
  v_estado text;
begin
  if p_contado is null or p_contado < 0 or p_saldo_app is null then
    raise exception 'Escribí el monto';
  end if;
  if p_caja_id is null and p_cuenta is null then
    raise exception 'Falta de qué es el arqueo';
  end if;
  if v_dif <> 0 and coalesce(trim(p_motivo), '') = '' then
    raise exception 'Explicá por qué hay diferencia';
  end if;
  v_estado := case when v_dif = 0 then 'aprobado' else 'pendiente' end;
  insert into arqueos_caja (caja_id, cuenta, contado, saldo_app, diferencia, sin_ajuste, motivo, estado, hecho_por, hecho_por_nombre)
  values (p_caja_id, p_cuenta, p_contado, p_saldo_app, v_dif, true, nullif(trim(p_motivo), ''), v_estado, auth.uid(), nombre_usuario_actual());
  return jsonb_build_object('saldo_app', p_saldo_app, 'contado', p_contado, 'diferencia', v_dif, 'estado', v_estado);
end;
$$;

grant execute on function registrar_arqueo_control(uuid, text, numeric, numeric, text) to authenticated;

-- ════════════════════════════════════════════════════════════════════════
-- E) APROBAR O RECHAZAR
-- ════════════════════════════════════════════════════════════════════════
-- Aprobar: si es de una caja real o Titus, recién ahora se ajusta el saldo
-- por la diferencia (movimiento "ajuste" con nota "Arqueo"). Los de control
-- no ajustan nada. Rechazar: no cambia nada.
create or replace function resolver_arqueo(p_arqueo_id uuid, p_aprobar boolean, p_nota text default null)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v record;
begin
  if not exists (select 1 from perfiles where user_id = auth.uid() and aprueba_arqueos) then
    raise exception 'No tenés permiso para aprobar arqueos';
  end if;
  select * into v from arqueos_caja where id = p_arqueo_id for update;
  if not found then
    raise exception 'No encontramos ese arqueo';
  end if;
  if v.estado <> 'pendiente' then
    raise exception 'Ese arqueo ya fue resuelto';
  end if;
  if p_aprobar and not v.sin_ajuste and v.caja_id is not null and v.diferencia <> 0 then
    insert into movimientos_caja (caja_id, tipo, monto, nota)
    values (v.caja_id, 'ajuste', v.diferencia, 'Arqueo');
  end if;
  update arqueos_caja set
    estado = case when p_aprobar then 'aprobado' else 'rechazado' end,
    resuelto_por = auth.uid(),
    resuelto_por_nombre = nombre_usuario_actual(),
    resuelto_at = now(),
    nota_resolucion = nullif(trim(p_nota), '')
  where id = p_arqueo_id;
  return jsonb_build_object('estado', case when p_aprobar then 'aprobado' else 'rechazado' end);
end;
$$;

grant execute on function resolver_arqueo(uuid, boolean, text) to authenticated;

commit;

notify pgrst, 'reload schema';

-- Control (opcional):
-- select created_at, hecho_por_nombre, diferencia, motivo, estado, resuelto_por_nombre from arqueos_caja order by created_at desc limit 5;
