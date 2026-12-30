-- Hayden Mecánica — Etapa 17: perfiles (qué ve cada usuario).
-- Ejecutar TODO el archivo de una sola vez. Se puede correr más de una vez.
--
-- Qué hace:
-- Tabla `perfiles`: una fila por usuario con su rol.
--   'completo' = ve todo (también vale para quien NO tiene fila).
--   'limitado' = no ve Caja ni Finanzas, ni la ganancia en Entregados.
-- Cada usuario solo puede LEER su propia fila. Nadie puede crear ni cambiar
-- perfiles desde la app: se cargan desde Supabase (o el chat con el conector).
--
-- El alta de cada perfil limitado NO va en este archivo (el repo es público y
-- llevaría el mail). Se corre aparte, así:
--   insert into public.perfiles (user_id, nombre, rol)
--   select id, 'Nombre', 'limitado' from auth.users where lower(email) = 'mail@ejemplo.com'
--   on conflict (user_id) do update set rol = excluded.rol, nombre = excluded.nombre;
--
-- No borra nada ni cambia otros datos.

begin;

create table if not exists public.perfiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nombre text,
  rol text not null default 'completo' check (rol in ('completo', 'limitado')),
  created_at timestamptz not null default now()
);

alter table public.perfiles enable row level security;

drop policy if exists perfiles_leer_propio on public.perfiles;
create policy perfiles_leer_propio on public.perfiles
  for select to authenticated
  using (user_id = auth.uid());

commit;

-- Que la API vea la tabla nueva enseguida.
notify pgrst, 'reload schema';

-- Control (opcional):
-- select p.nombre, p.rol, u.email from perfiles p join auth.users u on u.id = p.user_id;
