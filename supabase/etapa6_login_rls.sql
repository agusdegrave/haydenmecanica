-- Hayden Mecánica — Etapa 6, parte B (RLS)
-- Ejecutar en el SQL Editor de Supabase DESPUÉS de haber verificado que el
-- login (parte A, ya en producción) funciona bien con un usuario real.
--
-- Qué hace:
-- 1) Activa RLS en las 7 tablas y agrega una política única por tabla:
--    cualquier usuario autenticado puede leer y escribir todo (no hay
--    todavía roles diferenciados entre el dueño y el mecánico).
-- 2) Cambia las políticas de Storage de los buckets checkpoint-fotos y
--    tickets: la LECTURA sigue siendo pública (las fotos se ven en el link
--    del cliente, /c/:token, que no tiene login), pero SUBIR fotos ahora
--    requiere estar autenticado.
--
-- La función serverless /api/c/[token].js usa la service_role key, que
-- ignora RLS por completo, así que el link del cliente sigue funcionando
-- exactamente igual después de este script.

-- ── 1) Tablas ────────────────────────────────────────────────────────────

alter table autos enable row level security;
create policy "autos_authenticated_all" on autos
  for all to authenticated using (true) with check (true);

alter table ordenes_trabajo enable row level security;
create policy "ordenes_trabajo_authenticated_all" on ordenes_trabajo
  for all to authenticated using (true) with check (true);

alter table ot_eventos enable row level security;
create policy "ot_eventos_authenticated_all" on ot_eventos
  for all to authenticated using (true) with check (true);

alter table checkpoints enable row level security;
create policy "checkpoints_authenticated_all" on checkpoints
  for all to authenticated using (true) with check (true);

alter table checkpoint_fotos enable row level security;
create policy "checkpoint_fotos_authenticated_all" on checkpoint_fotos
  for all to authenticated using (true) with check (true);

alter table repuestos enable row level security;
create policy "repuestos_authenticated_all" on repuestos
  for all to authenticated using (true) with check (true);

alter table recomendaciones enable row level security;
create policy "recomendaciones_authenticated_all" on recomendaciones
  for all to authenticated using (true) with check (true);

-- ── 2) Storage: subir fotos/tickets requiere login, verlas sigue público ──

drop policy if exists "checkpoint_fotos_insert" on storage.objects;
create policy "checkpoint_fotos_insert_authenticated" on storage.objects
  for insert to authenticated with check (bucket_id = 'checkpoint-fotos');

drop policy if exists "tickets_insert" on storage.objects;
create policy "tickets_insert_authenticated" on storage.objects
  for insert to authenticated with check (bucket_id = 'tickets');

-- Las políticas de SELECT (checkpoint_fotos_select, tickets_select) no se
-- tocan: siguen "to public" para que /c/:token pueda mostrar las fotos.
