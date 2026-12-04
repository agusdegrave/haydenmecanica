# CLAUDE.md — Hayden Mecánica

Contexto para Claude Code. Leer antes de tocar código.

## Qué es este proyecto

App de gestión para un taller mecánico (Hayden Mecánica). Proyecto **nuevo e independiente** — no tiene relación con peritajestitus ni gestiontitus, pero reutiliza su estética (colores, tipografía, patrón de estilos inline).

El dueño (Agustín) **no es programador**. Instrucciones en lenguaje natural, cambios chicos y verificables, commit + push por cada uno.

## Stack

- React 18 + Vite, JavaScript (sin TypeScript).
- Supabase (`@supabase/supabase-js`), cliente en `src/lib/supabaseClient.js`, variables en `.env.local` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
- Login con Supabase Auth (email + contraseña, sin registro público — los usuarios se crean a mano desde el panel de Supabase). Sesión persistente en el navegador. Ver `src/screens/Login.jsx`, `src/lib/useSession.js`.
- RLS activado en las 7 tablas: cualquier usuario autenticado puede leer y escribir todo (sin roles diferenciados todavía). Ver `supabase/etapa6_login_rls.sql`. La vista pública `/c/:token` no depende de esto: lee los datos a través de la función serverless con la service_role key (ver más abajo).
- Deploy en Vercel, automático al hacer push a `main`.
- PWA (manifest + íconos en `public/`), pensada para usarse desde el celular (iPhone) durante el trabajo en el taller.

## Estructura

- `src/styles.js` — objeto `S` con todos los estilos inline (mismo patrón que Peritajes Titus) + `COLORS`.
- `src/lib/supabaseClient.js` — cliente Supabase.
- `src/lib/tiempo.js` — cálculo de tiempos a partir de eventos (`tiempoTrabajadoNeto`, `tiempoDesde`, `formatDuracion`). **Los tiempos nunca se guardan como contador**, siempre se recalculan de los timestamps de `ot_eventos` para que no se desincronicen.
- `src/lib/useNow.js` — hook que fuerza re-render periódico para que los contadores en vivo avancen.
- `src/lib/estadoAuto.js` — estado general del auto a partir de sus OTs (`estadoAuto`), resumen de trabajos ("Enfriador de aceite + 4 más"), tiempo en el taller (`msEnTaller`), etiquetas de estado de cada OT (`ESTADO_OT`).
- `src/lib/formAuto.js` — valores del formulario del auto y armado de la fila (`camposAuto`, `limpiarPatente`). `src/lib/fotoAuto.js` sube la foto principal al bucket `autos-fotos`.
- `src/lib/cacheTaller.js` — última lista de autos (se borra al entregar o eliminar un auto).
- `src/components/` — piezas chicas reutilizables (`Header`, `AutoCard`, `FormAuto`, `OtFormModal`, ...).
- `src/screens/` — una pantalla por archivo:
  - `Taller` — lista de autos con pestañas **En el taller** / **Entregados** (card visual con foto, datos, titular, trabajos, estado general y tiempo en el taller).
  - `FichaAuto` — ficha del auto: foto, datos, fechas, lista de sus OTs, resumen total de plata, recomendaciones, compartir, entregar y eliminar.
  - `DetalleOt` — una OT: cronómetro, botonera, checkpoints, repuestos, editar/eliminar la OT.
  - `NuevoAuto` (ingreso con varias OTs desde el arranque), `EditarAuto`, `VistaCliente`, `Login`.
- `src/App.jsx` — navegación por estado (`useState`), sin react-router: Taller → FichaAuto → DetalleOt (y EditarAuto desde la ficha).

## Diseño

- Fondo `#111111`, cards `#1d1d1d`, acento naranja `#F97316`, tipografía Plus Jakarta Sans.
- Mobile-first, botones grandes (manos sucias de taller).
- **Regla dura: ningún renglón de lista se parte en dos líneas.** Usar `whiteSpace: nowrap` + `overflow: hidden` + `textOverflow: ellipsis` (ya está en `S.rowTitle`, `S.rowSub`, `S.rowMeta`, `S.badge`).

## Modelo de datos (Supabase)

**El AUTO es el centro; cada OT es un trabajo dentro del auto.** Un auto entra con varios trabajos (ej.: enfriador de aceite, óptica, service, taco de motor, diálisis de la caja), cada uno con su presupuesto, y cada uno se trabaja por separado (su propio cronómetro, checkpoints y repuestos).

- `autos`: datos del vehículo y del titular. `fecha_ingreso` (cuándo entró; default now()), `fecha_egreso` (cuándo se lo llevó el cliente; vacía mientras está en el taller), `color`, `foto_url` (foto principal, bucket `autos-fotos`). Con `fecha_egreso` el auto pasa a "Entregados"; solo se puede entregar con todas sus OTs terminadas.
- Estado general del auto (no se guarda, se calcula de sus OTs en `estadoAuto`): En espera / En trabajo / Pausado / Comprando repuestos / Listo para entregar / Entregado. Con varios trabajos abiertos se muestra el más "activo": En trabajo > Comprando repuestos > Pausado > En espera.
- `ordenes_trabajo`: varias por auto (`auto_id`). Se pueden cargar varias al ingresar y agregar más en cualquier momento. Se editan título, descripción y montos; se puede eliminar una OT solo si nunca arrancó (en espera y sin eventos). Borrar un auto borra en cascada sus OTs, eventos, checkpoints, fotos, repuestos y recomendaciones.
- `ot_eventos`: bitácora de eventos (`iniciar`, `pausar`, `reanudar`, `ir_repuestos`, `volver_repuestos`, `complicacion`, `terminar`) con timestamp. De ahí se calcula el tiempo trabajado neto.

- `origenes`: opciones del origen del auto (editable desde la app). `autos.origen_id` apunta acá; la columna de texto `autos.origen` es vieja y no se usa.
- En `ordenes_trabajo`, lo que se cobra es `mano_obra` + `repuestos_cobrados` (ver `totalOt` en `src/lib/dinero.js`). La columna `presupuesto` es vieja y no se usa.

## Link del cliente (`/c/:token`)

- El token es de una OT (`ordenes_trabajo.token_publico`), pero el link muestra el **auto entero con todas sus OTs** (estado, checkpoints y fotos de cada una) y el total a cobrar. Desde la ficha se comparte el token de la primera OT del auto.
- `api/c/[token].js` arma la respuesta con **lista blanca**, campo por campo. Nunca mandar: costo real de repuestos, tickets, tiempos/eventos, complicaciones, descripción interna, datos del cliente, ids ni tokens.

## Dinero

- **Todo campo de plata usa `<MontoInput>`** (`src/components/MontoInput.jsx`), nunca `<input type="number">`: el punto de miles se interpretaba como decimal y se guardaban montos absurdos. MontoInput muestra "250.000" y entrega 250000 (o null si está vacío).

## Reglas de trabajo

1. Hacé SOLO lo que se pide. No refactorices de paso.
2. Cambios chicos, un commit + push por cambio verificable.
3. Las tareas de SQL en Supabase (nuevas tablas, políticas) se guardan en `supabase/*.sql` y NO se corren desde Claude Code: las corre Agustín (o otro chat con el conector). El código que depende de ese SQL va en una rama aparte y se pasa a `main` (que publica) recién cuando Agustín confirma que el SQL corrió.
4. Al terminar, resumir en pocas líneas qué cambió y qué verificar.

## Idioma

Todo en español rioplatense: UI, commits, resúmenes.
