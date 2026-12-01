-- Hayden Mecánica — Presupuesto dividido en mano de obra + repuestos cobrados
-- Ejecutar en el SQL Editor de Supabase ANTES de publicar el código nuevo.
-- Se puede correr más de una vez sin romper nada.
--
-- La columna `presupuesto` QUEDA en la base (historial) pero la app ya no la usa.
-- Para las OTs existentes: mano_obra = presupuesto, repuestos_cobrados = 0.

begin;

alter table ordenes_trabajo add column if not exists mano_obra numeric;
alter table ordenes_trabajo add column if not exists repuestos_cobrados numeric;

update ordenes_trabajo
set mano_obra = presupuesto,
    repuestos_cobrados = 0
where mano_obra is null
  and repuestos_cobrados is null;

comment on column ordenes_trabajo.presupuesto is 'OBSOLETA: se reemplazó por mano_obra + repuestos_cobrados. Se conserva como historial.';

commit;
