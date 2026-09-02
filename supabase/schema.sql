-- Hayden Mecánica — Etapa 1
-- Ejecutar en el SQL Editor de Supabase (proyecto bshwcnypbwqruedfnjdt).

create table if not exists autos (
  id uuid primary key default gen_random_uuid(),
  patente text not null,
  marca text,
  modelo text,
  anio integer,
  km_ingreso integer,
  cliente_nombre text,
  cliente_telefono text,
  origen text not null default 'particular' check (origen in ('particular', 'titus')),
  notas_ingreso text,
  created_at timestamptz not null default now()
);

create table if not exists ordenes_trabajo (
  id uuid primary key default gen_random_uuid(),
  auto_id uuid not null references autos(id) on delete cascade,
  titulo text not null,
  descripcion text,
  presupuesto numeric,
  estado text not null default 'en_espera'
    check (estado in ('en_espera', 'en_trabajo', 'pausada', 'comprando_repuestos', 'terminada')),
  created_at timestamptz not null default now()
);

create table if not exists ot_eventos (
  id uuid primary key default gen_random_uuid(),
  ot_id uuid not null references ordenes_trabajo(id) on delete cascade,
  tipo text not null
    check (tipo in ('iniciar', 'pausar', 'reanudar', 'ir_repuestos', 'volver_repuestos', 'complicacion', 'terminar')),
  nota text,
  created_at timestamptz not null default now()
);

create index if not exists idx_ordenes_trabajo_auto_id on ordenes_trabajo(auto_id);
create index if not exists idx_ot_eventos_ot_id on ot_eventos(ot_id);

-- Sin login todavía (etapa 1): se accede con la anon key, igual que Peritajes Titus
-- en sus tablas internas. Cuando se agregue autenticación, revisar y activar RLS.
alter table autos disable row level security;
alter table ordenes_trabajo disable row level security;
alter table ot_eventos disable row level security;
