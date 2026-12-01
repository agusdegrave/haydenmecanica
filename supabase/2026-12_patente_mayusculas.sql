-- Hayden Mecánica — Patentes en mayúsculas
-- Ejecutar en el SQL Editor de Supabase. Se puede correr más de una vez.
-- Pasa a mayúsculas (y sin espacios a los costados) las patentes ya cargadas.
-- Solo toca las que no estaban así.

update autos
set patente = upper(trim(patente))
where patente <> upper(trim(patente));
