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
- `src/lib/useBloquearScroll.js` — con un menú o modal abierto, el fondo no scrollea. `Modal` y `Lightbox` ya lo usan; **una capa nueva que no sea `Modal` tiene que llamar al hook y llevar `data-capa`**.
- `src/lib/altoPantalla.js` — en el iPhone (app del inicio) evita que la barra de abajo quede levantada: la página mide siempre por lo menos la pantalla entera (`--alto-pantalla`) y, si el teclado dejó la vista achicada, la hace medir de nuevo. Cada pantalla arranca desde arriba (`App.jsx`).
- `src/lib/estadoAuto.js` — estado general del auto a partir de sus OTs (`estadoAuto`), resumen de trabajos ("Enfriador de aceite + 4 más"), tiempo en el taller (`msEnTaller`), etiquetas de estado de cada OT (`ESTADO_OT`).
- `src/lib/formAuto.js` — valores del formulario del auto y armado de la fila (`camposAuto`, `limpiarPatente`). `src/lib/fotoAuto.js` sube la foto principal al bucket `autos-fotos`.
- `src/lib/cacheTaller.js` — última lista de autos (se borra al entregar o eliminar un auto).
- Peritaje (ver sección propia más abajo): `src/lib/checklistPeritaje.js` (lista fija de ítems, puntaje, textos), `peritaje.js` (crear/traer, subir archivos, recomendaciones automáticas, PDF), `useAutoguardado.js`, `validarPeritaje.js`, `opcionesPeritaje.js`, `pdfPeritaje.js`, `compartirPeritaje.js`; componentes en `src/components/peritaje/`.
- `src/components/` — piezas chicas reutilizables (`Header`, `AutoCard`, `FormAuto`, `OtFormModal`, ...).
- `src/screens/` — una pantalla por archivo:
  - `Taller` — tres pestañas: **En taller** / **Por ingresar** (los turnos pendientes, `TurnoCard lista`, y "+ Turno") / **Entregados**, con un buscador (patente, auto, color, cliente o trabajo). Tarjetas (`AutoCard`) con el diseño de la lista de Peritajes Titus (estilos `cardLista`, `fotoLista`, `patenteChip`, `pildoraLista`...): sin borde y con sombra suave, foto de 88px, auto + patente en chip naranja, estado con puntito · cliente, trabajos, etiquetas (Peritaje, Visita, ganancia) · tiempo · color, y compartir con el cliente arriba a la derecha.
  - `FichaAuto` — ficha del auto: card con foto chica (72px, se amplía al tocarla; sin foto, ícono de cámara para agregarla) al lado de los datos, e íconos de editar y compartir arriba a la derecha; fechas, lista de sus OTs, resumen total de plata, recomendaciones, compartir, entregar y eliminar.
  - `DetalleOt` — una OT: cronómetro, rentabilidad, botonera, checkpoints, repuestos (gastos asignados al trabajo), editar/eliminar la OT.
  - `Calendario` (pestaña: mes con ocupación, día con turnos y trabajos hechos), `NuevoTurno` (+ Turno), `Ajustes` (horario del taller, desde el engranaje de En taller). Ver "Turnos (etapa 12)" y "Etapa 13".
  - `Caja` (pestaña: cajas, Nos deben, Debemos, y también donde se cargan los gastos; piezas en `src/components/caja/`). Ya no hay pestaña Gastos.
  - `Clientes` (pestaña) — ver "Pestaña Clientes".
  - `Finanzas` — selector de mes y 4 secciones (Resumen, Trabajos, Gastos, Socios); piezas en `src/components/finanzas/`. Ver sección "Finanzas (etapa 11)".
  - `NuevoAuto` (ingreso en este orden: 1) cliente, 2) **trabajos o diagnóstico** (cada uno se elige: Trabajo o Diagnóstico; ver "Diagnóstico"), 3) auto + **foto del frente obligatoria**; sin foto no deja guardar), `EditarAuto`, `VistaCliente`, `Login`.
  - `Peritaje` — peritaje de entrada en 3 pantallas (se carga aparte, con `lazy`, porque trae el generador de PDF).
- `src/App.jsx` — navegación por estado (`useState`), sin react-router: Taller → FichaAuto → DetalleOt (y EditarAuto desde la ficha). Peritaje se abre desde la card o la ficha; cada pantalla del peritaje (`paso` 1, 2, 3) va al historial.

## Versión nueva (botón Actualizar)

- Cada build lleva su versión adentro (`__APP_VERSION__`, el commit de Vercel) y la publica en `/version.json` (ver `vite.config.js`; `vercel.json` le saca la caché). `src/lib/useVersionNueva.js` compara las dos al abrir la app, al volver a ella y cada 5 minutos.
- Si hay versión nueva, el `Header` muestra un renglón "Hay una versión nueva de la app" + "Actualizar" (recarga con la nueva). Lo decide `App.jsx`: solo en listas y fichas (nunca en ingreso, edición ni peritaje) y nunca con algo a medio cargar.
- "A medio cargar" = `src/lib/sinGuardar.js`. Todo `Modal` abierto cuenta solo. **Un formulario nuevo que no sea modal ni pantalla aparte tiene que marcarse con `useSinGuardar(hayDatosSinGuardar)`.**

## Diseño

- **Diseño claro** (desde dic 2026): fondo `#F4F4F2`, cards blancas `#FFFFFF` con borde `#E4E4E0`, texto `#1A1A1A`, acento naranja `#F97316`, tipografía Plus Jakarta Sans. Todos los colores salen de `COLORS` en `src/styles.js`: no escribir colores sueltos en los componentes. Lo único que sigue oscuro: la patente (estilo chapa; en las listas de En taller va en chip naranja claro) y el visor de fotos.
- Mobile-first, botones grandes (manos sucias de taller).
- **Regla dura: ningún renglón de lista se parte en dos líneas.** Usar `whiteSpace: nowrap` + `overflow: hidden` + `textOverflow: ellipsis` (ya está en `S.rowTitle`, `S.rowSub`, `S.rowMeta`, `S.badge`).

## Modelo de datos (Supabase)

**El AUTO es el centro; cada OT es un trabajo dentro del auto.** Un auto entra con varios trabajos (ej.: enfriador de aceite, óptica, service, taco de motor, diálisis de la caja), cada uno con su presupuesto, y cada uno se trabaja por separado (su propio cronómetro, checkpoints y repuestos).

- `autos`: datos del vehículo y del titular. `fecha_ingreso` (cuándo entró; default now()), `fecha_egreso` (cuándo se lo llevó el cliente; vacía mientras está en el taller), `color`, `foto_url` (foto principal, bucket `autos-fotos`). Con `fecha_egreso` el auto pasa a "Entregados"; solo se puede entregar con todas sus OTs terminadas.
- Estado general del auto (no se guarda, se calcula de sus OTs en `estadoAuto`): En espera / En trabajo / Pausado / Comprando repuestos / Listo para entregar / Entregado. Con varios trabajos abiertos se muestra el más "activo": En trabajo > Comprando repuestos > Pausado > En espera.
- `ordenes_trabajo`: varias por auto (`auto_id`). Se pueden cargar varias al ingresar y agregar más en cualquier momento. Se editan título, descripción y montos; se puede eliminar una OT solo si nunca arrancó (en espera y sin eventos). Borrar un auto borra en cascada sus OTs, eventos, checkpoints, fotos y recomendaciones (sus gastos quedan, sin auto).
- `ot_eventos`: bitácora de eventos (`iniciar`, `pausar`, `reanudar`, `ir_repuestos`, `volver_repuestos`, `complicacion`, `terminar`) con timestamp. De ahí se calcula el tiempo trabajado neto.

- **El origen del auto ya no se usa** (dic 2026): no se pide ni se muestra. Quedan en la base la tabla `origenes` y las columnas `autos.origen_id` / `autos.origen`, sin uso.
- **Diagnóstico** (`src/lib/diagnostico.js`, `components/ClaseTrabajo.jsx`): para cuando todavía no se sabe qué tiene el auto. Al cargar un trabajo (en el ingreso o con "+ Agregar orden de trabajo") se elige **Trabajo** o **Diagnóstico**; el diagnóstico pide solo los **síntomas** y se guarda como una OT más: `titulo` "Diagnóstico", síntomas en `descripcion`, tipo de trabajo "Diagnóstico" (se crea solo la primera vez), sin `mano_obra` ni `horas_estimadas` (se completan después, editando el trabajo). La tarjeta de En taller muestra "Diagnóstico: <síntomas>" y la ficha, los síntomas debajo del título. El ingreso ya no pide notas (`autos.notas_ingreso` solo se ve y se edita en autos que ya las tenían).
- `tipos_trabajo` (Service, Embrague, ...; editable con "+ Nuevo tipo"). `ordenes_trabajo.tipo_trabajo_id` es obligatorio al crear o editar un trabajo nuevo (los viejos pueden quedar sin tipo).
- `cajas` (Efectivo, Transferencia, Titus; se agregan desde el formulario de gasto) y `proveedores` ("+ Nuevo proveedor" en el gasto). Las listas editables (tipos, cajas, proveedores) se leen con `src/lib/catalogos.js` y se eligen con `SelectorCatalogo`.
- Dinero de una OT: se cobra `mano_obra` + sus repuestos que se cobran (ver `src/lib/dinero.js`: `totalOt`, `gananciaOt`, `totalAuto`). Las columnas `presupuesto` y `repuestos_cobrados` y la tabla `repuestos` son viejas: quedan como historial y **no se usan** (etapa10.sql migró `repuestos` a `gastos`).

## Peritaje de entrada (etapa 9)

Para qué: (A) dejar registrado cómo entró el auto, **firmado por el dueño**, para no tener reclamos por detalles que ya tenía; (B) revisar todo lo revisable y sugerir trabajos.

- Daños de carrocería (`DaniosCarroceria`): "+ Marcar daño" abre la cámara directo; después de cada foto, "¿Qué tiene?" (obligatorio) + "Sacar otra" / "Listo". Se suben por detrás. Los nuevos van sin zona (descripción en `nota`; ver `tituloDanio`).
- Tablas: `peritajes` (uno por auto, `auto_id` único; km, nafta, testigos, puntaje, próximo service, observaciones, estado `borrador`/`firmado`, firma, PDF), `peritaje_items` (un renglón por ítem: `seccion` + `item` únicos por peritaje, `valor`, `porcentaje`, `numero`, `nota`, `foto_url`), `peritaje_fotos` (`frente`/`atras`/`izquierda`/`derecha`/`tablero`/`danio`; en los daños, `zona` y el tipo de daño en `nota`). Archivos en el bucket público `peritajes`.
- **La lista de ítems vive en el código** (`src/lib/checklistPeritaje.js`), no en la base. En la base solo van los ids de sección/ítem: cambiar un label no rompe nada; cambiar un id deja huérfanos los peritajes viejos.
- La foto del frente es `autos.foto_url` (la del ingreso); al crear el peritaje se copia como foto `frente`.
- Pendiente = el auto en el taller no tiene peritaje firmado → etiqueta "Peritaje pendiente" + botón "Hacer peritaje" en la card y en la ficha. El peritaje se crea (borrador) al tocar ese botón.
- Pantallas: 1) estado de entrada (fotos obligatorias, km, nafta, testigos, daños, cristales, interior, radio, pertenencias); 2) revisión técnica (Bien/Regular/Mal/No aplica; Regular y Mal piden foto; barra "32 de 65"); 3) resumen + firma con el dedo + PDF.
- Formato compacto (como Peritajes Titus, piezas en `peritaje/Piezas.jsx`): cada ítem en UN renglón (`FilaItem`) con botones chicos a la derecha (`BotonesChicos`: B / R / M / N/A, Sí / No, Bien / Con detalle), % o número en un input chico antes, encabezado de columnas por sección en la Parte B. Con un problema, debajo va una línea en el color del estado ("📷 nota") que abre `DetalleItemModal` (foto + nota); al marcar R o M sin foto se abre solo.
- **Guardado automático** (`useAutoguardado`): cada toque va a una cola que se copia al localStorage del celular y se manda a la base agrupada; sin señal se reintenta solo. Para pasar de pantalla o firmar, primero `guardarYa()` tiene que dejar todo en la base.
- **Recomendaciones automáticas** (`sincronizarRecomendaciones`, al finalizar la Parte B y al firmar): Mal → urgente, Regular → pronto, con `recomendaciones.peritaje_item_id` (único). Si el ítem cambia se actualiza la misma; si pasa a Bien/No aplica queda resuelta (no se borra).
- Puntaje: Bien = 1, Regular = 0,5, Mal = 0, sobre los ítems de la Parte B evaluados (No aplica y los vencimientos de GNC no cuentan). Próximo service = km + 10.000, editable.
- Firmado = congelado (UI y base). Desde la vista del peritaje firmado solo se ve, se abre el PDF y se reenvía. Si el PDF falló al firmar, hay botón "Generar PDF".
- PDF (`pdfPeritaje.js`, jsPDF cargado solo al usarlo): foja A4 con encabezado, auto y cliente, puntaje, fotos, estado de entrada, revisión en 3 columnas con colores, lo observado con fotos, observaciones, conformidad y firma con fecha y hora. Las fotos se bajan y achican antes de meterlas.
- "Enviar por WhatsApp": menú de compartir del sistema con el PDF adjunto (`navigator.share` con el archivo). **El PDF tiene que estar ya descargado al tocar** (iOS bloquea el menú si antes hay una espera); por eso la vista lo baja apenas abre. Si el celular no comparte archivos: wa.me al teléfono del cliente con mensaje + link al PDF.

## Gastos y repuestos (etapa 10)

- Pestañas de abajo (`TabBar`, íconos SVG de línea fina): En taller / Calendario / Clientes / Caja / Finanzas (la pestaña Gastos se sacó: los gastos se cargan en Caja › "Nuevo movimiento"). Cambiar de pestaña no suma pasos al historial. En la compu (>= 900px, `useEsCompu`) el mismo menú va arriba (`<TabBar arriba>`) y la variable CSS `--tabbar-h` pasa a 0 para que el botón fijo de abajo no deje el hueco.
- `gastos` (fecha, `tipo` general|asignado, concepto, `auto_id`, `ot_id`, `proveedor_id`, `cobrar_al_cliente`, `es_herramienta`, `total`, `comprobante_url`) + `gasto_pagos` (una o más cajas con su monto). El total es la suma de los pagos. **Se guarda siempre con la función `guardar_gasto`** (gasto + pagos juntos, alta o edición). Comprobantes en el bucket público `comprobantes`, nombre único por foto.
- **Los repuestos de un auto SON sus gastos asignados.** Se le cobran al cliente al costo (`cobrar_al_cliente`) o los absorbe el taller. Total a cobrar del auto = mano de obra de sus trabajos + gastos asignados que se cobran (también los que no tienen trabajo). Ganancia de un trabajo = mano de obra − repuestos que absorbe el taller.
- Formulario único: `GastoForm` (Caja › "Nuevo movimiento", editar desde Caja › Movimientos, y "+ Agregar repuesto" en la ficha y en el trabajo con `preset` asignado). Si se borra un auto o un trabajo, sus gastos quedan (auto_id / ot_id pasan a null) para las finanzas.
- Link del cliente: ve cada repuesto que se le cobra (concepto y monto) y el total. Nunca proveedores, repuestos absorbidos ni comprobantes.

## Gastos extras de un auto (etapa 19)

SQL: `supabase/etapa19.sql` (`gastos.es_extra`; `guardar_gasto` lo guarda).

- Gasto de un auto que **no es un repuesto**: nafta, lavado, pulido, trabajos que hace otro... Va al auto, nunca a un trabajo en particular (`ot_id` null).
- La plata se calcula igual que con los repuestos (se le cobra al cliente / lo absorbe el taller / lo pagó el cliente directo): no cambia ninguna cuenta de `dinero.js`, `finanzas.js` ni el link del cliente.
- Ficha: sección "Gastos extras" debajo de "Repuestos" (el mismo componente `Repuestos` con `extras`) y su renglón en el resumen. `GastoForm`: "¿Qué es? Repuesto / Gasto extra" (no se pregunta si viene de una de las dos secciones); así también se pasa un repuesto viejo a gasto extra.

## Finanzas (etapa 11)

SQL: `supabase/etapa11.sql`. Lógica: `src/lib/finanzas.js` (cálculo del mes, reparto, alertas, cierres) y `src/lib/cajas.js` (saldos, cobros, movimientos, arqueo).

Reglas de cálculo:
- Un auto cuenta en el mes en que se **entrega** (`autos.fecha_egreso`, mes en hora argentina). Los que siguen en el taller no cuentan todavía.
- **Facturado** = mano de obra de los trabajos de los autos entregados + sus repuestos que se cobran (gastos asignados con `cobrar_al_cliente`). Los repuestos que se cobran van al costo: entran y salen por el mismo monto, no son ganancia.
- **Gastos del mes** = SOLO gastos generales con fecha del mes (alquiler, luz, agua, empleados, herramientas...). Lo asignado a un auto (repuestos absorbidos, comisiones, lo que sea de ese auto) NO va: está en la ficha del auto y baja la ganancia de ese auto.
- **Ganancia de un auto** = mano de obra − todo lo asignado a ese auto que absorbe el taller.
- **Ganancia neta** = suma de la ganancia de los autos entregados − gastos generales con fecha de ese mes.
- **Horas** de un trabajo = tiempo neto del cronómetro (`ot_eventos`). $/hora = mano de obra / horas.
- **Puntos de equilibrio** (`equilibrios`), contra la ganancia de los autos entregados (mano de obra − lo absorbido): Negocio = gastos generales + $2.000.000 (Hayden); Socios = gastos generales + $2.000.000 + $2.000.000 (Titus).
- **Reparto (acuerdo 50/50)**: parte = ganancia / 2. Si parte >= $2.000.000: pago_deuda = mín(deuda acumulada, parte − 2.000.000); Hayden retira parte − pago_deuda; la deuda baja en pago_deuda. Si parte < $2.000.000: Hayden retira igual $2.000.000 (garantía) y la deuda sube en 2.000.000 − parte. Titus recibe = ganancia − lo que retira Hayden (puede ser negativo: Titus pone). Ejemplos que dan exacto: 4M → H 2M, T 2M; 3M → H 2M, T 1M, deuda +500k; mes siguiente 5M → H 2M, T 3M, deuda 0; 1M → H 2M, T −1M, deuda +1,5M.
- **Alertas** (en rojo): deuda acumulada de Hayden > $6.000.000; 3 meses seguidos con ganancia neta negativa; desde el mes 6 de prueba, promedio de los meses 4 a 6 < $4.000.000. El período de prueba arranca en diciembre 2026 (`INICIO_PRUEBA`).
- **Caja "Titus"**: los gastos pagados con ella cuentan como gasto del taller igual que los demás, y además se muestran aparte como "Titus puso este mes $X" (para que Matías los compense). No se descuentan solos del reparto. Esa caja no muestra saldo.

Modelo:
- `cobros` (auto_id, fecha, caja_id, monto, nota, `comprobante_url`): lo que paga el cliente, en partes y con varias cajas. Ficha: "Cobrado $X de $Y · Falta $Z" + "Registrar cobro" (`CobroModal`); al tocar "Entregar auto" con saldo pendiente: aviso "Falta cobrar $X" con "Registrar cobro y entregar" (guarda el cobro y entrega) o "Entregar igual (queda en Nos deben)". **Por cobrar** = autos entregados desde diciembre 2026 con saldo pendiente (vista `saldos_autos`).
- `movimientos_caja` (tipo saldo_inicial | retiro_socio (+ `socio` hayden/titus) | transferencia (+ caja_destino_id) | ajuste (con signo)). `arqueos_caja`: cada arqueo (contado, saldo de la app, diferencia).
- **Saldo de una caja** = saldo inicial + cobros − pagos de gastos ± movimientos: función `saldo_caja()` y vista `saldos_cajas` (con el último arqueo). `hacer_arqueo()` registra el arqueo y, si no coincide, un ajuste por la diferencia.
- `cierres_mensuales` (mes = primer día del mes): foto del reparto + `detalle` (números del mes). Mientras un mes no se cierra es **provisorio**. Se cierra en orden (el primer mes sin cerrar del acuerdo) y se reabre solo el último cerrado (borra el cierre). La deuda arrastrada sale del último cierre (arranca en 0); los meses sin cerrar se encadenan con la ganancia provisoria. Un mes cerrado no cambia aunque se editen gastos viejos: `GastoForm` avisa si el gasto es de un mes cerrado.
- Consultas: el mes se calcula con 2 consultas (autos entregados con trabajos, eventos y repuestos; gastos con fecha del rango) + cierres, saldos de cajas y por cobrar. Nunca una consulta por auto.
- Pantalla: celular en una columna (tablas con scroll horizontal adentro de su caja, secciones como botones que se deslizan); compu en grilla, ancho máximo 1320px, tarjetas de a 4, "Reparto"/"Cajas" y "Ganancia por tipo"/"Gastos generales" lado a lado. Estilos en `F` (`src/styles.js`).

## Turnos y horas estimadas (etapa 12)

SQL: `supabase/etapa12.sql`. Lógica: `src/lib/capacidad.js`.

- `ordenes_trabajo.horas_estimadas`: obligatoria al crear o editar un trabajo nuevo (`HorasInput`, − / + de a 0,5 h); los viejos pueden quedar vacíos (misma regla que el tipo). En el trabajo, la ficha y Finanzas › Trabajos: "Estimado 6 h · Real 4 h 20 m" (rojo si el real pasó el estimado).
- `config_taller`: una sola fila (`id = true`): `dias_laborables` (1 = lunes … 7 = domingo), `hora_inicio`, `hora_fin`. Por defecto lunes a viernes de 9 a 19. Se edita en Ajustes; todos los cálculos la leen (`traerConfig`).
- `turnos` (fecha_hora, cliente, teléfono, patente, marca, modelo, descripción, horas_estimadas, sobreturno, estado pendiente | ingresado | cancelado, auto_id, nota). "Ingresar" abre el ingreso con todo precargado; al guardarlo el turno queda `ingresado` con su `auto_id`. "Cancelar" (con confirmación) lo deja `cancelado`. "Confirmar por WhatsApp" abre wa.me al cliente con el mensaje armado (`mensajeTurno`).

**Cálculo de capacidad** (simple: un solo mecánico, un trabajo detrás de otro):
1. Horas pendientes = por cada trabajo no terminado de los autos en el taller: horas estimadas − horas ya trabajadas (cronómetro; mínimo 0). Sin estimado no suma y se avisa "N trabajos sin estimar".
2. Después se suman las horas estimadas de los turnos pendientes (no sobreturnos), en el orden de sus fechas.
3. Todo eso se reparte desde ahora sobre el horario del taller (solo días y horas laborables, hora argentina) → **"Tenemos trabajo hasta"** (`finTrabajo`).
4. **Primer turno libre** = el primer momento laborable después de eso. Si al cliente le hacen falta X horas, terminaría en `avanzar(primerLibre, X)`.
5. Los **sobreturnos** no corren el cálculo de los demás: se muestran aparte (marcados en la agenda, sin ocupar la barra).
- Un horario es "ocupado" si es antes de `finTrabajo`; ahí (o fuera del horario) el turno solo se guarda como sobreturno.
- La ocupación de cada día de la agenda sale de los mismos bloques encadenados (`horasOcupadasDia`), sobre las horas del día.
- Dónde se ve: arriba del Calendario (`ResumenCapacidad`) y la pestaña "Por ingresar" de En taller (`TurnoCard` con Ingresar / WhatsApp / Cancelar).

## Etapa 13 (cajas especiales, Caja, Calendario)

SQL: `supabase/etapa13.sql`.

- `cajas.tipo`: `normal` | `titus` | `cliente` ("Pagó el cliente") | `a_pagar` ("A pagar (cuenta corriente)"). `esCajaTitus` usa el tipo.
- **¿Quién paga?** (gasto de un auto, `GastoForm`): "Se le cobra al cliente" / "Lo absorbe el taller" / "El cliente le pagó a la repuestera". La tercera usa sola la caja "Pagó el cliente" y pide solo el monto; esa caja ya no aparece en la lista de cajas (salvo en un gasto viejo que la tenga mezclada con otras).
- **Pagó el cliente**: solo para repuestos. No mueve plata del taller, no suma al total a cobrar (vista `saldos_autos`, `montoDelTaller`/`pagadoPorCliente` en `dinero.js`) y se muestra "Lo pagó el cliente" en la ficha y el link. Por eso toda consulta de gastos que calcule plata trae `gasto_pagos(monto, cajas(tipo))`.
- **A pagar**: la compra queda como deuda con su proveedor. `pagos_proveedor` (pago total o parcial desde una caja real, resta del saldo de esa caja). Vista `deudas_proveedores`. Cobros, movimientos y pagos solo ofrecen cajas `normal` (y Titus donde corresponde).
- Pestaña **Caja**: ver "Pestaña Caja (etapa 14)". Lista de cobros: tocar uno para editar caja, monto y fecha, o borrarlo (con confirmación).
- Pestaña **Calendario** (`src/lib/calendario.js`): ocupación del día = lo trabajado (tramos del cronómetro) + lo que viene (`horasOcupadasDia`). Tocar un día: turnos, "+ Turno" con ese día, trabajos hechos con su tiempo neto de ese día.
- Estadía = `fecha_ingreso` → `fecha_egreso` (o ahora): ficha, columna en autos entregados y promedio del mes.
- Card de En taller: etiqueta chica "Peritaje" (sin firmar) que abre el peritaje; en Entregados, ganancia en verde (mano de obra − repuestos absorbidos).
- Resumen de Finanzas: Facturado / Gastos se despliegan; "Esperado del mes" = facturado + mano de obra de los autos en el taller (solo mes actual) + `turnos.monto_estimado` de los turnos pendientes del mes.

## Pestaña Caja (etapa 14, como la Caja de Titus)

SQL: `supabase/etapa14.sql`. Pantalla `src/screens/Caja.jsx`; piezas en `src/components/caja/` (`GruposCajas`, `Herramientas`, `Modales`, `Arqueos`); datos en `src/lib/cajas.js`.

- `grupos_caja` (nombre, orden; precargada Disponible y Diferidos) + `cajas.grupo_id` / `cajas.orden`. Grupos: crear, renombrar, subir/bajar y borrar (solo vacíos; la base lo impide con `on delete restrict`).
- Cada caja es una tarjeta (nombre + saldo grande, negativo en rojo), en grilla de 7 por fila en la compu y 2 en el celular; cada grupo con su título y su total. "Pagó el cliente" no se muestra. Cajas sin grupo (p. ej. creadas desde un gasto) se ven en el primer grupo.
- Diferidos: "Nos deben (clientes)" (tarjeta calculada, punteada, no se arrastra; tocarla baja a la lista), "A pagar (cuenta corriente)" (muestra −lo que debemos a proveedores) y Titus (saldo de su caja: cobros que entraron a Titus = a favor del taller, se descuentan del alquiler; gastos que pagó Titus = en contra).
- Arriba: Tenemos (todos los grupos menos Diferidos) · Nos deben · Debemos. En la compu, pestañas Caja | Arqueos (globito = arqueos del mes; historial con contado, lo de la app y la diferencia).
- Arrastrar: mouse en la compu; en el celular mantener apretado ~0,5 s (si el dedo se mueve antes es scroll). Soltar sobre una tarjeta = queda antes; sobre el grupo = al final. Además "⋯" de cada caja: ver movimientos, arqueo, transferir, editar (nombre y si es efectivo), "Mover a…", archivar o borrar (`cajaUsada`: con movimientos se archiva = `activa` false; sin nada, se borra).
- Compu: barra con buscador, Movimientos, Transferir, Retiro de socio, Saldo inicial, Nueva caja, "⋯" (Nuevo grupo) y el botón naranja "+ Nuevo movimiento". Celular: sin barra, sin pestañas y sin buscador; todo va en el menú ☰ del encabezado (bottom sheet: Nuevo movimiento, Hacer arqueo (pregunta la caja), Transferir, Retiro de socio, Movimientos, Arqueos con su globito, Saldo inicial, Nueva caja, Nuevo grupo) y debajo de los 3 números van directo las cajas.
- **"Nuevo movimiento"** (`caja/NuevoMovimiento.jsx`) reemplaza a "Cargar gasto" y a "Nuevo movimiento manual". Arriba se elige qué es: Gasto general / Gasto de un auto (`GastoForm` con `preset.tipo`), Cobro de un auto (los que deben primero con lo que falta, después los del taller; `CobroModal embebido`) u Otro ingreso (`movimientos_caja` tipo `ajuste` positivo con "De qué es"; el ajuste del arqueo lleva nota "Arqueo"). "+ Agregar repuesto" de la ficha sigue abriendo directo el gasto del auto.
- **Movimientos**: una sola lista de todo lo que entra y sale (cada gasto en un renglón con sus cajas, cobros, pagos a proveedores, transferencias, retiros, saldos iniciales, ajustes), filtros por caja, tipo, auto y texto. Tocar uno: gasto → `GastoModal` (editar / eliminar), cobro → editar / borrar, movimiento de caja → monto, fecha, nota o borrar; pago a proveedor solo borrar (vuelve a la deuda); el ajuste por arqueo no se toca.
- Debajo: Nos deben (Registrar cobro), Debemos (Pagar) y la lista de cobros editables.

## Arqueos en todas las cajas (etapa 18)

SQL: `supabase/etapa18.sql`. `ArqueoModal` (`caja/Modales.jsx`).

- Caja real: se cuenta la plata y, si no coincide, se ajusta el saldo (`hacer_arqueo`).
- Titus: igual, eligiendo si la cuenta da "A favor del taller" o "A favor de Titus" (lo contado puede ser negativo).
- **Nos deben** y **A pagar**: arqueo de **control** (`registrar_arqueo_control`, `arqueos_caja.sin_ajuste`; el de Nos deben va sin caja, con `cuenta = 'nos_deben'`). Muestra el detalle (autos o proveedores), se escribe lo real y se anota la diferencia; no ajusta nada (se corrige en cada auto o proveedor).
- Desde: ⋯ de cada caja, ☰ › Hacer arqueo (lista todas) y el botón "Hacer arqueo" de las listas Nos deben y Debemos.

### Responsable, motivo y aprobación (etapa 20)

SQL: `supabase/etapa20.sql`. `caja/Arqueos.jsx` (historial + `ArqueoDetalleModal`), `ArqueoModal`.

- Cada arqueo guarda **quién lo hizo** (`hecho_por`, `hecho_por_nombre`: lo pone la base con el usuario de la sesión; el nombre sale de `perfiles.nombre` o, si no tiene, del mail).
- Si lo contado **no coincide**, el motivo es **obligatorio** (`motivo`) y el arqueo queda `pendiente`. **El saldo ya NO se ajusta al guardar**: se ajusta recién al aprobarlo (`resolver_arqueo`, movimiento `ajuste` con nota "Arqueo" por la diferencia de ese momento). Rechazado (pide nota) = no cambia nada. Si coincide queda `aprobado` solo.
- Aprueban o rechazan solo los usuarios con `perfiles.aprueba_arqueos` (se marca por SQL, fuera del repo). La pantalla lo consulta con `puedeAprobarArqueos()`.
- Los de control (Nos deben / A pagar) también quedan pendientes con su motivo; aprobarlos no ajusta nada.
- Aviso arriba de la Caja y globito de Arqueos = arqueos pendientes. Los arqueos anteriores a la etapa 20 quedan como aprobados (ya habían ajustado).

## Comprobante de los cobros (etapa 15)

SQL: `supabase/etapa15.sql` (`cobros.comprobante_url`, bucket `comprobantes`, carpeta `cobros/<auto_id>/`).

- `CobroModal` pide la foto si alguna caja con monto no es Efectivo (`esCajaEfectivo`: la caja está marcada `cajas.es_efectivo`, "Es efectivo, no pide comprobante"; se marca al crearla o en Caja › ⋯ › Editar; `supabase/etapa16.sql`); en modo prueba es opcional. Si la foto no se puede subir, el cobro no se guarda (se reintenta). Una foto por cobro: con varias cajas queda en todos sus renglones.
- Cobro ya guardado: `ComprobanteCobro` muestra la foto y deja agregarla o cambiarla (se guarda sola al elegirla, solo en ese renglón). Va en el modal de editar cobro (Movimientos y lista de Cobros) y en la ficha (🧾 o "+ Foto").
- Se ve con 🧾 en la ficha, en Movimientos y en la lista de Cobros. Nunca va en el link del cliente.

## Perfiles (etapa 17)

SQL: `supabase/etapa17.sql` (tabla `perfiles`: `user_id`, `nombre`, `rol`). Lógica: `src/lib/perfil.js` (`useRol`).

- `completo` (o sin fila en la tabla) = ve todo.
- `limitado` = **ayudante: no ve NADA de plata, pero la puede cargar**. Sin pestañas Caja ni Finanzas, y sin montos en ninguna pantalla: ni ganancia, ni mano de obra, ni resumen y cobros de la ficha, ni rentabilidad del trabajo, ni totales de las visitas. Lo que SÍ hace: **cargar el cobro al entregar** ("Cargar cobro y entregar"; no ve cuánto falta, escribe lo que le pagaron), **cargar repuestos y gastos extras** de un auto y **gastos generales** (botón "+ Gasto" al lado de "+ Ingresar auto"); de los ya cargados ve solo el nombre y la fecha y no los edita. Ingresa autos y carga trabajos y turnos sin precio (lo carga dirección). Comparte el link `/a/` (sin plata) en vez de `/c/`. **No elimina autos.**
- **Toda pantalla o componente nuevo que muestre, pida o consulte plata tiene que usar `usePlata()`** (`src/lib/plata.js`; el valor lo pone `App.jsx`): no mostrar el monto y tampoco pedirlo en la consulta. Al guardar sin plata, no mandar `mano_obra` (pisaría el monto cargado).
- Cada usuario solo lee su fila; los perfiles se cargan por SQL (el alta no va en el repo porque lleva el mail).
- Es una restricción de pantallas, no de la base: las políticas RLS siguen dejando leer todo a cualquier usuario con sesión.

## Dirección (Matías, Agustín y Hayden)

- Es la marca `perfiles.aprueba_arqueos` (etapa 20; no hay otra columna). `src/lib/perfil.js`: `esDireccion()` / `useDireccion()`.
- Qué puede hacer de más: aprobar o rechazar arqueos; **editar o borrar un cobro desde la ficha** ("Editar" en cada cobro; `components/EditarCobroModal.jsx`, el mismo de Caja); en "Ingresar auto", **guardar sin la foto del frente** y **con menos km que la visita anterior** (tildando "Los km de antes estaban mal").

## Autos que vuelven

- **La patente es el auto** (como un DNI) y cada fila de `autos` es UNA visita con su propia cuenta (trabajos, repuestos, cobros). No son autos duplicados: las tarjetas de En taller / Entregados dicen "Visita 2 de 3" y la ficha tiene "Ver todas las visitas de este auto" (abre el perfil).
- Un auto que **todavía está en el taller** no se puede ingresar de nuevo: "Ingresar auto" lo avisa y ofrece "Abrir ese ingreso" para agregarle el trabajo ahí.

- Cada ingreso es una fila nueva de `autos` (con su peritaje, trabajos, fechas y km). Se reconocen por la patente (índice `idx_autos_patente`; ver `src/lib/visitas.js`).
- "Ingresar auto": al escribir la patente avisa las visitas anteriores y completa los datos vacíos con los del último ingreso. Los km no pueden ser menores a los de visitas anteriores.
- Ficha: "Visitas anteriores" (fecha, km, trabajos y total). Abierta desde ahí y ya entregada, la ficha es de solo lectura.

## Sugerencias al cargar un auto o un turno

- **Sugerencias al cargar** ("Ingresar auto" y "+ Turno"; `components/SugerenciasIngreso.jsx`, datos con `lib/useClientesYAutos.js`): al escribir la patente (desde 2 letras) aparecen los autos que ya vinieron; al escribir el nombre, los clientes que ya tenemos y, elegido uno, sus autos ("¿cuál trae?"). "Usar" completa los datos (se pueden corregir).

## Datacar (etapa 21)

SQL: `supabase/etapa21.sql` (tabla `consultas_datacar`). Función `api/datacar/[patente].js`, cliente `src/lib/datacar.js`, botón `components/BotonDatacar.jsx`.

- Botón **"Buscar en Datacar"** debajo de la patente en "Ingresar auto" y "+ Turno": aparece con la patente completa y mientras falte la marca o el modelo; completa marca, modelo y año.
- **Cada consulta nueva gasta un crédito** (el plan es compartido con la agencia): **nunca se busca solo**, siempre con el botón. La función controla la sesión del usuario antes de gastar, y lo ya consultado queda en `consultas_datacar` (la misma patente no se paga dos veces; escribe solo el servidor).
- La clave va en Vercel como secreto `DATACAR_API_KEY`, **sin** el prefijo `VITE_` (igual que la service_role key). Nunca en el repo ni en un chat. Sin la clave, el botón avisa que falta configurarlo.

## Pestaña Clientes

- Pantalla `src/screens/Clientes.jsx`, lógica en `src/lib/clientes.js`. Sin SQL: no hay tabla de clientes, se arma de `autos` (una consulta).
- Pestañas Clientes / Autos + buscador (nombre, teléfono, patente, marca, modelo).
- **Autos**: una entrada por patente (todas sus visitas juntas; datos del ingreso más nuevo). Cada renglón (`FilaAuto`, también dentro de la tarjeta del cliente): foto del frente a la izquierda, y la patente en chip naranja al lado del auto.
- **Clientes**: los ingresos con el mismo nombre (sin mayúsculas, tildes ni espacios de más) o el mismo teléfono real (8 dígitos o más y no de relleno como 0000000) son la misma persona; sus autos van juntos en una tarjeta (borde naranja y "N autos" si tiene más de uno). Orden alfabético.
- Tocar un auto abre su **perfil** (`src/screens/PerfilAuto.jsx`, `lib/perfilAuto.js`): datos del auto (km del último ingreso, origen) y cada visita con ingreso, egreso, tiempo, km, trabajos y total; tocar una visita abre su ficha. Sin patente (o patente de relleno como 000000) abre la ficha.
- **Perfil para el cliente** (`/a/:token`, `api/a/[token].js`, `screens/PerfilAutoCliente.jsx`): el token es el de cualquier trabajo del auto. Muestra el auto y todas sus visitas (fechas, km, trabajos, checkpoints y fotos). Lista blanca: **nunca plata, origen, datos del cliente ni tiempos** (el auto pudo ser de otro dueño). Se comparte con el ícono del perfil y hay un link desde `/c/:token`.

## Link del cliente (`/c/:token`)

- El token es de una OT (`ordenes_trabajo.token_publico`), pero el link muestra el **auto entero con todas sus OTs** (estado, checkpoints y fotos de cada una) y el total a cobrar. Desde la ficha se comparte el token de la primera OT del auto.
- `api/c/[token].js` arma la respuesta con **lista blanca**, campo por campo. Nunca mandar: repuestos que absorbe el taller, proveedores, comprobantes, tickets, tiempos/eventos, complicaciones, descripción interna, datos del cliente, ids ni tokens.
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
