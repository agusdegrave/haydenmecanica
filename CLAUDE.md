# CLAUDE.md — Hayden Mecánica

Contexto para Claude Code. Leer antes de tocar código.

## Qué es este proyecto

App de gestión para un taller mecánico (Hayden Mecánica). Proyecto **nuevo e independiente** — no tiene relación con peritajestitus ni gestiontitus, pero reutiliza su estética (colores, tipografía, patrón de estilos inline).

El dueño (Agustín) **no es programador**. Instrucciones en lenguaje natural, cambios chicos y verificables, commit + push por cada uno.

## Stack

- React 18 + Vite, JavaScript (sin TypeScript).
- Supabase (`@supabase/supabase-js`), cliente en `src/lib/supabaseClient.js`, variables en `.env.local` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
- Login con Supabase Auth (email + contraseña, sin registro público — los usuarios se crean a mano desde el panel de Supabase). Sesión persistente en el navegador. Ver `src/screens/Login.jsx`, `src/lib/useSession.js`.
- RLS activado en todas las tablas: cualquier usuario autenticado puede leer y escribir todo (sin roles diferenciados todavía). Ver `supabase/etapa6_login_rls.sql`. Excepción (etapa 9): los ítems y fotos de un peritaje **firmado** no se pueden tocar, y un trigger congela el peritaje firmado (solo se le puede cargar `pdf_url`). Ver `supabase/etapa9.sql`. La vista pública `/c/:token` no depende de esto: lee los datos a través de la función serverless con la service_role key (ver más abajo).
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
- Peritaje (ver sección propia más abajo): `src/lib/checklistPeritaje.js` (lista fija de ítems, puntaje, textos), `peritaje.js` (crear/traer, subir archivos, recomendaciones automáticas, PDF), `useAutoguardado.js`, `validarPeritaje.js`, `opcionesPeritaje.js`, `pdfPeritaje.js`, `compartirPeritaje.js`; componentes en `src/components/peritaje/`.
- `src/components/` — piezas chicas reutilizables (`Header`, `AutoCard`, `FormAuto`, `OtFormModal`, ...).
- `src/screens/` — una pantalla por archivo:
  - `Taller` — lista de autos con pestañas **En el taller** / **Entregados** (card visual con foto, datos, titular, trabajos, estado general y tiempo en el taller).
  - `FichaAuto` — ficha del auto: foto, datos, fechas, lista de sus OTs, resumen total de plata, recomendaciones, compartir, entregar y eliminar.
  - `DetalleOt` — una OT: cronómetro, botonera, checkpoints, repuestos, editar/eliminar la OT.
  - `NuevoAuto` (ingreso en este orden: 1) cliente, 2) trabajos con sus montos, 3) auto + **foto del frente obligatoria**; sin foto no deja guardar), `EditarAuto`, `VistaCliente`, `Login`.
  - `Peritaje` — peritaje de entrada en 3 pantallas (se carga aparte, con `lazy`, porque trae el generador de PDF).
- `src/App.jsx` — navegación por estado (`useState`), sin react-router: Taller → FichaAuto → DetalleOt (y EditarAuto desde la ficha). Peritaje se abre desde la card o la ficha; cada pantalla del peritaje (`paso` 1, 2, 3) va al historial.

## Versión nueva (botón Actualizar)

- Cada build lleva su versión adentro (`__APP_VERSION__`, el commit de Vercel) y la publica en `/version.json` (ver `vite.config.js`; `vercel.json` le saca la caché). `src/lib/useVersionNueva.js` compara las dos al abrir la app, al volver a ella y cada 5 minutos.
- Si hay versión nueva, el `Header` muestra un renglón "Hay una versión nueva de la app" + "Actualizar" (recarga con la nueva). Lo decide `App.jsx`: solo en listas y fichas (nunca en ingreso, edición ni peritaje) y nunca con algo a medio cargar.
- "A medio cargar" = `src/lib/sinGuardar.js`. Todo `Modal` abierto cuenta solo. **Un formulario nuevo que no sea modal ni pantalla aparte tiene que marcarse con `useSinGuardar(hayDatosSinGuardar)`.**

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

## Peritaje de entrada (etapa 9)

Para qué: (A) dejar registrado cómo entró el auto, **firmado por el dueño**, para no tener reclamos por detalles que ya tenía; (B) revisar todo lo revisable y sugerir trabajos.

- Tablas: `peritajes` (uno por auto, `auto_id` único; km, nafta, testigos, puntaje, próximo service, observaciones, estado `borrador`/`firmado`, firma, PDF), `peritaje_items` (un renglón por ítem: `seccion` + `item` únicos por peritaje, `valor`, `porcentaje`, `numero`, `nota`, `foto_url`), `peritaje_fotos` (`frente`/`atras`/`izquierda`/`derecha`/`tablero`/`danio`; en los daños, `zona` y el tipo de daño en `nota`). Archivos en el bucket público `peritajes`.
- **La lista de ítems vive en el código** (`src/lib/checklistPeritaje.js`), no en la base. En la base solo van los ids de sección/ítem: cambiar un label no rompe nada; cambiar un id deja huérfanos los peritajes viejos.
- La foto del frente es `autos.foto_url` (la del ingreso); al crear el peritaje se copia como foto `frente`.
- Pendiente = el auto en el taller no tiene peritaje firmado → etiqueta "Peritaje pendiente" + botón "Hacer peritaje" en la card y en la ficha. El peritaje se crea (borrador) al tocar ese botón.
- Pantallas: 1) estado de entrada (fotos obligatorias, km, nafta, testigos, daños, cristales, interior, radio, pertenencias); 2) revisión técnica (Bien/Regular/Mal/No aplica; Regular y Mal piden foto; barra "32 de 65"); 3) resumen + firma con el dedo + PDF.
- **Guardado automático** (`useAutoguardado`): cada toque va a una cola que se copia al localStorage del celular y se manda a la base agrupada; sin señal se reintenta solo. Para pasar de pantalla o firmar, primero `guardarYa()` tiene que dejar todo en la base.
- **Recomendaciones automáticas** (`sincronizarRecomendaciones`, al finalizar la Parte B y al firmar): Mal → urgente, Regular → pronto, con `recomendaciones.peritaje_item_id` (único). Si el ítem cambia se actualiza la misma; si pasa a Bien/No aplica queda resuelta (no se borra).
- Puntaje: Bien = 1, Regular = 0,5, Mal = 0, sobre los ítems de la Parte B evaluados (No aplica y los vencimientos de GNC no cuentan). Próximo service = km + 10.000, editable.
- Firmado = congelado (UI y base). Desde la vista del peritaje firmado solo se ve, se abre el PDF y se reenvía. Si el PDF falló al firmar, hay botón "Generar PDF".
- PDF (`pdfPeritaje.js`, jsPDF cargado solo al usarlo): foja A4 con encabezado, auto y cliente, puntaje, fotos, estado de entrada, revisión en 3 columnas con colores, lo observado con fotos, observaciones, conformidad y firma con fecha y hora. Las fotos se bajan y achican antes de meterlas.
- "Enviar por WhatsApp": menú de compartir del sistema con el PDF adjunto (`navigator.share` con el archivo). **El PDF tiene que estar ya descargado al tocar** (iOS bloquea el menú si antes hay una espera); por eso la vista lo baja apenas abre. Si el celular no comparte archivos: wa.me al teléfono del cliente con mensaje + link al PDF.

## Link del cliente (`/c/:token`)

- El token es de una OT (`ordenes_trabajo.token_publico`), pero el link muestra el **auto entero con todas sus OTs** (estado, checkpoints y fotos de cada una) y el total a cobrar. Desde la ficha se comparte el token de la primera OT del auto.
- `api/c/[token].js` arma la respuesta con **lista blanca**, campo por campo. Nunca mandar: costo real de repuestos, tickets, tiempos/eventos, complicaciones, descripción interna, datos del cliente, ids ni tokens.
- Sección "Estado de ingreso" (solo con el peritaje firmado): puntaje, fotos, daños marcados y el botón al PDF firmado. Del peritaje no se manda nada más.

## Dinero

- **Todo campo de plata usa `<MontoInput>`** (`src/components/MontoInput.jsx`), nunca `<input type="number">`: el punto de miles se interpretaba como decimal y se guardaban montos absurdos. MontoInput muestra "250.000" y entrega 250000 (o null si está vacío).

## Reglas de trabajo

1. Hacé SOLO lo que se pide. No refactorices de paso.
2. Cambios chicos, un commit + push por cambio verificable.
3. Las tareas de SQL en Supabase (nuevas tablas, políticas) se guardan en `supabase/*.sql` y NO se corren desde Claude Code: las corre Agustín (o otro chat con el conector). El código que depende de ese SQL va en una rama aparte y se pasa a `main` (que publica) recién cuando Agustín confirma que el SQL corrió.
4. Al terminar, resumir en pocas líneas qué cambió y qué verificar.

## Idioma

Todo en español rioplatense: UI, commits, resúmenes.
