-- Hayden Mecánica — Etapa 5 (link público para el cliente)
-- Ejecutar en el SQL Editor de Supabase, después de las etapas anteriores.

-- Token aleatorio para compartir el estado de la OT sin login. Se genera solo
-- para las OTs nuevas (default) y acá lo generamos también para las que ya existen.
alter table ordenes_trabajo
  add column if not exists token_publico text unique
  default replace(gen_random_uuid()::text, '-', '');

update ordenes_trabajo
set token_publico = replace(gen_random_uuid()::text, '-', '')
where token_publico is null;

-- Nota de seguridad: esta migración NO toca RLS en las 7 tablas existentes
-- (quedan como están, disable, igual que en las etapas 1-4). La vista pública
-- del cliente no usa la anon key ni depende de RLS: lee los datos a través de
-- una función serverless de Vercel que usa la service_role key (que ignora
-- RLS) y devuelve solo los campos permitidos. Ver CLAUDE.md para el detalle.
