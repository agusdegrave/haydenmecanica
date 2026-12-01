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
- `src/components/` — piezas chicas reutilizables (`Header`, `EstadoOtBadge`).
- `src/screens/` — una pantalla por archivo (`Taller`, `NuevoAuto`, `DetalleAuto`).
- `src/App.jsx` — navegación por estado (`useState`), sin react-router.

## Diseño

- Fondo `#111111`, cards `#1d1d1d`, acento naranja `#F97316`, tipografía Plus Jakarta Sans.
- Mobile-first, botones grandes (manos sucias de taller).
- **Regla dura: ningún renglón de lista se parte en dos líneas.** Usar `whiteSpace: nowrap` + `overflow: hidden` + `textOverflow: ellipsis` (ya está en `S.rowTitle`, `S.rowSub`, `S.rowMeta`, `S.badge`).

## Modelo de datos (Supabase)

- `autos`: datos del vehículo y del cliente al ingresar.
- `ordenes_trabajo`: 1 auto puede tener varias OTs a lo largo del tiempo (hoy solo se crea una al ingresar el auto).
- `ot_eventos`: bitácora de eventos (`iniciar`, `pausar`, `reanudar`, `ir_repuestos`, `volver_repuestos`, `complicacion`, `terminar`) con timestamp. De ahí se calcula el tiempo trabajado neto.

- `origenes`: opciones del origen del auto (editable desde la app). `autos.origen_id` apunta acá; la columna de texto `autos.origen` es vieja y no se usa.
- En `ordenes_trabajo`, lo que se cobra es `mano_obra` + `repuestos_cobrados` (ver `totalOt` en `src/lib/dinero.js`). La columna `presupuesto` es vieja y no se usa.

## Dinero

- **Todo campo de plata usa `<MontoInput>`** (`src/components/MontoInput.jsx`), nunca `<input type="number">`: el punto de miles se interpretaba como decimal y se guardaban montos absurdos. MontoInput muestra "250.000" y entrega 250000 (o null si está vacío).

## Reglas de trabajo

1. Hacé SOLO lo que se pide. No refactorices de paso.
2. Cambios chicos, un commit + push por cambio verificable.
3. Las tareas de SQL en Supabase (nuevas tablas, políticas) las corre Agustín a mano en el SQL Editor con el script que le pases — Claude Code no tiene acceso directo a este proyecto de Supabase.
4. Al terminar, resumir en pocas líneas qué cambió y qué verificar.

## Idioma

Todo en español rioplatense: UI, commits, resúmenes.
