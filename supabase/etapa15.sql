-- Hayden Mecánica — Etapa 15: foto del comprobante en los cobros.
-- Ejecutar TODO el archivo de una sola vez, ANTES de publicar el código nuevo
-- (rama etapa15). Requiere etapa10.sql (bucket comprobantes) y etapa11.sql
-- (tabla cobros) ya corridos.
-- Se puede correr más de una vez sin romper nada ni duplicar.
--
-- Qué hace:
-- A) cobros.comprobante_url: link a la foto (bucket `comprobantes`, el mismo
--    de los gastos). Vacía en los cobros que ya existen.
--
-- No borra ni cambia ningún dato. El bucket, sus políticas y la RLS de cobros
-- ya existen: no hace falta nada más.

alter table cobros add column if not exists comprobante_url text;

-- Que la API vea la columna nueva enseguida.
notify pgrst, 'reload schema';

-- Control (opcional), después de correrlo:
-- select column_name, data_type from information_schema.columns
-- where table_name = 'cobros' and column_name = 'comprobante_url';   -- 1 fila, text
