-- Hayden Mecánica — Etapa 16: marcar qué cajas son efectivo.
-- Ejecutar TODO el archivo de una sola vez, ANTES de publicar el código nuevo
-- (rama etapa16). Requiere etapa14.sql ya corrido.
-- Se puede correr más de una vez sin romper nada ni duplicar.
--
-- Qué hace:
-- A) cajas.es_efectivo (sí / no, arranca en no): los cobros en esa caja no
--    piden foto del comprobante. La caja "Efectivo" queda marcada. Solo se
--    marca la primera vez: si después se desmarca desde la app, volver a
--    correr el archivo no la pisa.
-- B) Vista saldos_cajas: suma es_efectivo (al final). Lo demás, igual.
--
-- No borra nada ni cambia otros datos.

begin;

-- ════════════════════════════════════════════════════════════════════════
-- A) CAJAS DE EFECTIVO
-- ════════════════════════════════════════════════════════════════════════
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'cajas' and column_name = 'es_efectivo'
  ) then
    alter table public.cajas add column es_efectivo boolean not null default false;
    update public.cajas set es_efectivo = true where lower(trim(nombre)) = 'efectivo';
  end if;
end $$;

-- ════════════════════════════════════════════════════════════════════════
-- B) SALDOS DE CAJAS (con es_efectivo)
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
  c.tipo,
  c.grupo_id,
  c.orden,
  c.es_efectivo
from cajas c
left join lateral (
  select created_at, diferencia
  from arqueos_caja
  where caja_id = c.id
  order by created_at desc
  limit 1
) a on true;

commit;

-- Que la API vea la columna nueva enseguida.
notify pgrst, 'reload schema';

-- Control (opcional), después de correrlo:
-- select nombre, tipo, es_efectivo from saldos_cajas order by orden;   -- Efectivo = true, las demás = false
