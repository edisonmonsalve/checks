# Especificación de requisitos de software (ERS)

**Módulo de auditorías e inspecciones · Chequeo de cierre de sede**

Versión 0.1, borrador para validar · 4 de diciembre de 2026 · Cliente: DISCOL · Base metodológica: ISO/IEC/IEEE 29148 e IEEE 830, adaptados a un proyecto pequeño.

## 1. Introducción

### 1.1 Propósito

Este documento define qué debe hacer el sistema, de forma que cada requisito se pueda verificar. Sirve de acuerdo entre quienes lo usan, quienes lo construyen y quienes lo aprueban, y de base para el diseño, las pruebas y el mantenimiento.

### 1.2 Alcance

**Dentro de la versión 1.0:** aplicación web instalable (PWA) y API para ejecutar listas de chequeo digitales con evidencias fotográficas, registrar no conformidades (NC), gestionar planes de acción correctiva y preventiva (ACPM), administrar sedes, pisos, listas y usuarios, y consultar reportes. Los procesos iniciales son el aseo por piso y la portería y cierre de la sede.

**Fuera de la versión 1.0:** aplicación nativa, trabajo sin conexión, notificaciones automáticas, exportación a PDF o Excel, firma digital e integración con sistemas externos (por ejemplo, el de partes de trabajo de mantenimiento).

### 1.3 Origen y estado de los requisitos

Los requisitos salen de: (a) el diagrama de partes de trabajo de mantenimiento (correctivo y preventivo) que dio origen al proyecto; (b) la descripción del módulo: listas de chequeo configurables, seguimiento a no conformidades y planes ACPM, en web y móvil; (c) los ejemplos del proceso «Chequeo de cierre de la sede»: la persona de aseo reporta por piso (por ejemplo, una silla pegada a la pared que afecta la pintura) y la persona de portería registra la entrada de vehículos y verifica, piso por piso, que computadores e instalaciones queden apagados; (d) el prototipo de 11 pantallas con la identidad visual de DISCOL.

**Todos los requisitos están en estado «propuesto» hasta validarlos con usuarios reales de DISCOL** (sección 11). Las metas numéricas son propuestas de partida, no compromisos acordados.

### 1.4 Convenciones

- Identificadores: RF (funcional), RNF (no funcional), RN (regla de negocio), CU (caso de uso), R (riesgo).
- Prioridad (MoSCoW): **Debe**, **Debería**, **Podría**.
- Estado: **Hecho** = API y pantalla implementadas y verificadas; **Parcial** = una parte existe y otra sigue pendiente; **Pendiente** = sin construir ni diseñar. El avance real se revisa en la matriz de trazabilidad (§9) y en el informe de revisión.

## 2. Descripción general

### 2.1 Perspectiva del producto

Sistema nuevo e independiente. Se compone de un frontend web móvil primero (React), una API REST (Express 5, TypeScript, Zod), una base de datos MariaDB y un almacén de archivos para las fotos. El administrador trabaja principalmente en escritorio; los operadores y supervisores, en el celular.

### 2.2 Partes interesadas y usuarios

| Rol | Qué necesita | Acceso |
| --- | --- | --- |
| Operador de aseo | Reportar por piso y dejar evidencia rápido, de pie y con una mano | Sus propios chequeos y sus NC |
| Operador de portería | Registrar vehículos y verificar el cierre piso por piso | Sus propios chequeos y sus NC |
| Supervisor | Revisar chequeos, asignar y verificar acciones, ver reportes | Las sedes que se le asignen |
| Administrador | Configurar sedes, pisos, listas y usuarios; anular chequeos | Todo |
| Gerencia o jefe de sede | Ver cumplimiento y tendencias | Reportes (vía supervisor o administrador) |
| Área de TI | Desplegar, respaldar y mantener | Infraestructura |
| Área jurídica | Validar el tratamiento de fotos y datos personales | Consulta |

### 2.3 Entorno operativo

Navegadores móviles y de escritorio modernos (Chrome y Safari en sus dos últimas versiones). Servidor con Node.js 20.19 o superior (recomendado 22 LTS) y MariaDB 10.5 o superior. Cámara del dispositivo para las evidencias. Despliegue reproducible con Docker y `docker-compose`.

### 2.4 Restricciones

- Identidad visual DISCOL: azul #1565A0, gris #F4F4F4, azul oscuro #080E1E; títulos en Archivo y texto en Inter.
- Pila tecnológica alineada con la plantilla fullstack del equipo (React, Express 5, Zod, mysql2, MariaDB).
- Interfaz en español.

### 2.5 Supuestos y dependencias

- Los operadores disponen de un celular con cámara y conexión de datos o wifi en la sede (por validar).
- Cada sede tiene pisos o áreas definibles por el administrador.
- La hora y la fecha se manejan en la zona horaria de la sede (por defecto la de Colombia).

## 3. Proceso de ingeniería de requisitos

| Actividad | Qué se hizo o se hará | Resultado |
| --- | --- | --- |
| Elicitación | Análisis de documentos (diagrama de partes de trabajo, descripción del módulo), escenarios de aseo y portería, prototipado | Lista inicial de requisitos |
| Análisis | Clasificación en funcionales, no funcionales y reglas de negocio; detección de conflictos y vacíos | Secciones 4 a 6 |
| Especificación | Requisitos atómicos, con identificador y criterio verificable | Este documento |
| Validación | Revisión del prototipo con operadores, supervisor y administrador de DISCOL; piloto de 1 o 2 semanas en una sede | Requisitos aprobados o ajustados |
| Gestión del cambio | Todo cambio se registra con fecha, motivo y efecto sobre diseño, código y pruebas; las versiones del documento se numeran | Historial de cambios (sección 13) |
| Trazabilidad | Matriz requisito, pantalla, endpoint y prueba | Sección 9 |

**Criterios de calidad de un requisito:** necesario, no ambiguo, verificable, atómico, consistente con los demás y viable.

## 4. Requisitos funcionales

### 4.1 Acceso y roles

| ID | Requisito y criterio de aceptación | Prioridad | Estado |
| --- | --- | --- | --- |
| RF-01 | El usuario inicia sesión con correo y contraseña. Con credenciales válidas obtiene una sesión de 12 horas; con inválidas ve un mensaje genérico que no revela cuál dato falló. | Debe | Hecho |
| RF-02 | El acceso a cada función y dato depende del rol (operador, supervisor, administrador) y de las sedes asignadas. Un operador no ve chequeos ajenos; un supervisor no ve sedes no asignadas. | Debe | Backend |
| RF-03 | El usuario puede cerrar sesión y la sesión vencida lo lleva al inicio de sesión sin perder lo guardado. | Debería | Hecho |

### 4.2 Administración

| ID | Requisito y criterio de aceptación | Prioridad | Estado |
| --- | --- | --- | --- |
| RF-04 | El administrador crea, edita y activa o desactiva sedes. | Debe | Hecho |
| RF-05 | El administrador define los pisos y áreas de cada sede (por ejemplo, «Entrada de vehículos» y «Piso 2») y su orden. | Debe | Hecho |
| RF-06 | El administrador crea y edita usuarios, asigna rol, cargo y sedes, activa o desactiva y restablece contraseñas. | Debe | Hecho |

### 4.3 Listas de chequeo configurables

| ID | Requisito y criterio de aceptación | Prioridad | Estado |
| --- | --- | --- | --- |
| RF-07 | El administrador crea listas con ítems agrupados por área o piso. | Debe | Hecho |
| RF-08 | Cada ítem puede marcarse como crítico y como de foto requerida. | Debe | Hecho |
| RF-09 | Al publicar cambios se crea una versión nueva y vigente. Los chequeos ya hechos conservan la versión con la que se hicieron. | Debe | Hecho |
| RF-10 | El sistema incluye tres listas iniciales: Aseo por piso, Portería y cierre, y Cierre general. | Debería | Hecho |
| RF-11 | Al agregar un ítem, el administrador puede replicarlo en varios pisos de una vez. | Podría | Hecho |

### 4.4 Inspecciones (chequeos)

| ID | Requisito y criterio de aceptación | Prioridad | Estado |
| --- | --- | --- | --- |
| RF-12 | El usuario inicia un chequeo eligiendo sede y lista. Si ya tiene uno del día con esa lista, se le devuelve el mismo borrador. | Debe | Hecho |
| RF-13 | Cada ítem se responde como Cumple, No cumple o N/A, con observación opcional. | Debe | Hecho |
| RF-14 | La pantalla muestra el avance (respondidos de total) y permite moverse por piso. | Debe | Hecho |
| RF-15 | Cada respuesta se guarda al instante; cerrar la aplicación no pierde lo respondido. | Debe | Backend |
| RF-16 | Solo se finaliza si todos los ítems están respondidos. Cada «No cumple» exige observación y al menos una foto; los ítems de foto requerida exigen foto salvo que sean N/A. | Debe | Hecho |
| RF-17 | Al finalizar se calcula el cumplimiento como C ÷ (C + NC), sin contar N/A. Ejemplo: 18 cumplen y 2 no cumplen dan 90 %. | Debe | Hecho |
| RF-18 | Un chequeo finalizado no se edita. Solo el supervisor o el administrador lo anulan, con motivo obligatorio. | Debe | Backend |
| RF-19 | El usuario consulta el historial y el detalle de un chequeo con respuestas y evidencias, con filtros por sede, lista, estado y fechas. | Debe | Hecho |
| RF-20 | Cada chequeo guarda responsable, hora de inicio y hora de fin. | Debe | Backend |
| RF-21 | El chequeo puede llenarse sin conexión y se sincroniza al recuperarla. | Debería | Pendiente |

### 4.5 Evidencias

| ID | Requisito y criterio de aceptación | Prioridad | Estado |
| --- | --- | --- | --- |
| RF-22 | Se adjuntan fotos a una respuesta desde la cámara o la galería. | Debe | Hecho |
| RF-23 | Solo se aceptan JPG y PNG, de máximo 5 MB, validados por su contenido y no por la extensión. | Debe | Backend |
| RF-24 | La imagen se reduce en el dispositivo antes de enviarla. | Debería | Hecho |
| RF-25 | Una evidencia solo se descarga con sesión y permiso sobre la sede. | Debe | Backend |
| RF-26 | Las evidencias solo se eliminan mientras el chequeo es borrador. | Debe | Backend |

### 4.6 No conformidades

| ID | Requisito y criterio de aceptación | Prioridad | Estado |
| --- | --- | --- | --- |
| RF-27 | Al finalizar, cada «No cumple» genera una no conformidad enlazada a su respuesta y evidencias. | Debe | Backend |
| RF-28 | La NC es crítica si el ítem de origen es crítico. | Debe | Backend |
| RF-29 | El supervisor lista y filtra NC por estado, sede, criticidad y vencidas, y ve un resumen de abiertas, vencidas y cerradas. | Debe | Hecho |
| RF-30 | El detalle de una NC muestra el ítem, la observación, las fotos de origen y sus acciones. | Debe | Backend |
| RF-31 | Estados de la NC: abierta, en ejecución y cerrada. Cambian automáticamente según sus acciones. | Debe | Backend |

### 4.7 Planes de acción (ACPM)

| ID | Requisito y criterio de aceptación | Prioridad | Estado |
| --- | --- | --- | --- |
| RF-32 | El supervisor crea una acción (correctiva o preventiva) con causa raíz, acción, responsable y fecha límite. | Debe | Hecho |
| RF-33 | Una NC puede tener varias acciones. | Debe | Backend |
| RF-34 | El responsable marca la acción como en ejecución y ejecutada, y adjunta evidencia de lo hecho. | Debe | Backend |
| RF-35 | El supervisor verifica la eficacia con una nota. Quien verifica debe ser distinto de quien ejecutó. | Debe | Backend |
| RF-36 | Al verificar todas las acciones de una NC, esta se cierra. | Debe | Backend |
| RF-37 | Una acción se marca como vencida si su fecha límite pasó y no está verificada. | Debe | Hecho |

### 4.8 Reportes y control

| ID | Requisito y criterio de aceptación | Prioridad | Estado |
| --- | --- | --- | --- |
| RF-38 | Reporte de cumplimiento por sede, piso, responsable o lista, para un periodo (por defecto, los últimos 30 días). | Debe | Hecho |
| RF-39 | Reporte de NC: abiertas, vencidas y tiempo promedio de cierre. | Debería | Hecho |
| RF-40 | Reporte de reincidencias: ítems con 3 o más NC en el periodo (umbral configurable). | Debería | Hecho |
| RF-41 | Exportación de reportes a PDF y Excel. | Debería | Parcial (CSV compatible con Excel e impresión a PDF del detalle) |
| RF-42 | Aviso por correo o mensajería cuando se abre una NC crítica o vence una acción. | Podría | Parcial (webhook configurable) |
| RF-43 | Registro de auditoría de crear, finalizar, anular y verificar, con usuario y fecha. | Debe | Backend |

## 5. Requisitos no funcionales

| ID | Categoría | Requisito (metas propuestas) |
| --- | --- | --- |
| RNF-01 | Rendimiento | Una lista de 20 ítems carga en menos de 2 s con conexión móvil 4G. Las consultas de la API responden en menos de 500 ms en el percentil 95, sin contar la subida de fotos. |
| RNF-02 | Capacidad | Soporta 50 usuarios simultáneos y el crecimiento de fotos sin degradarse (cifra por validar con DISCOL). |
| RNF-03 | Seguridad | Contraseñas con hash bcrypt; sesión con token de 12 horas; HTTPS obligatorio; validación de toda entrada; privilegio mínimo por rol y sede; límite de intentos de ingreso. |
| RNF-04 | Privacidad | Las fotos pueden mostrar personas. Se define retención y aviso al personal, y se revisa con el área jurídica lo que exige la Ley 1581 de 2012 sobre datos personales. |
| RNF-05 | Usabilidad | Se usa de pie y con una mano. Máximo 2 toques para responder un ítem. Botones táctiles de al menos 44 px. Mensajes de error que dicen qué falta. |
| RNF-06 | Accesibilidad | Contraste de texto de al menos 4,5:1; el resultado nunca se comunica solo por color; meta WCAG 2.1 nivel AA. |
| RNF-07 | Compatibilidad | Funciona en Chrome y Safari móviles y de escritorio (dos últimas versiones) y se instala como PWA. |
| RNF-08 | Disponibilidad | 99 % en horario laboral y de cierre; respaldo diario de base de datos y fotos, con restauración probada. |
| RNF-09 | Mantenibilidad | TypeScript estricto, módulos por dominio, pruebas automáticas e integración continua. |
| RNF-10 | Integridad | Transacciones en finalizar, verificar y publicar versiones; restricciones en la base de datos para las reglas críticas. |
| RNF-11 | Trazabilidad | Nada se borra en silencio: se anula con motivo y queda registro. |
| RNF-12 | Portabilidad | Configuración por variables de entorno; despliegue repetible (por ejemplo, en contenedores). |
| RNF-13 | Localización | Interfaz en español; fechas y números con formato colombiano. |

## 6. Reglas de negocio

| ID | Regla |
| --- | --- |
| RN-01 | Hay un solo chequeo por sede, lista, fecha y responsable. |
| RN-02 | Cumplimiento = C ÷ (C + NC); los N/A no cuentan. Si no hay C ni NC, es 100 %. |
| RN-03 | Todo «No cumple» lleva observación y al menos una foto. |
| RN-04 | Un chequeo finalizado es inmutable; solo se anula, con motivo. |
| RN-05 | Una NC hereda la criticidad de su ítem. |
| RN-06 | Quien verifica una acción es distinto de su responsable. |
| RN-07 | Una NC se cierra cuando todas sus acciones están verificadas. |
| RN-08 | Una acción está vencida si su fecha límite pasó y no está verificada. |
| RN-09 | Las listas son versionadas; un chequeo conserva la versión con la que se hizo. |
| RN-10 | Al anular un chequeo, sus NC abiertas se cierran. |
| RN-11 | El operador ve sus chequeos; el supervisor, los de sus sedes; el administrador, todos. |
| RN-12 | Se considera cumplimiento aceptable 90 % o más (umbral propuesto, por validar). |

## 7. Casos de uso principales

**CU-01 · Ejecutar el chequeo de aseo (operador de aseo)**

- Precondición: sesión iniciada y sede asignada.
- Flujo principal: elige la lista «Aseo por piso»; recorre cada piso; responde los ítems; en un «No cumple» (por ejemplo, silla pegada a la pared que roza la pintura) escribe la observación y toma la foto; finaliza.
- Alternos: si falta un ítem o una foto, el sistema lo indica y no deja finalizar; si cierra la aplicación a la mitad, retoma el borrador.
- Postcondición: chequeo finalizado, cumplimiento calculado y una NC por cada «No cumple».

**CU-02 · Ejecutar el chequeo de portería y cierre (operador de portería)**

- Flujo principal: registra los ingresos de vehículos; recorre cada piso verificando equipos apagados, luces, puertas y ventanas y que no quede nadie; completa el cierre final (alarma, llaves, libro de novedades); finaliza.
- Alternos: un ítem crítico en «No cumple» genera una NC crítica.

**CU-03 · Gestionar una no conformidad (supervisor)**

- Flujo principal: abre la NC; revisa observación y fotos; crea la acción con causa raíz, responsable y fecha límite; el responsable la ejecuta y adjunta evidencia; el supervisor verifica la eficacia; la NC se cierra.
- Alternos: si el supervisor es el responsable de la acción, otra persona debe verificarla; si la fecha pasa, la acción aparece como vencida.

**CU-04 · Configurar una lista de chequeo (administrador)**

- Flujo principal: edita ítems, marca los críticos y los de foto requerida; publica la versión nueva.
- Postcondición: los próximos chequeos usan la versión nueva; los anteriores no cambian.

**CU-05 · Consultar reportes (supervisor o administrador)**

- Flujo principal: elige sede y periodo; ve cumplimiento promedio, cumplimiento por piso y reincidencias.

## 8. Datos e interfaces

### 8.1 Entidades principales

Usuarios, sedes, pisos de sede, asignación usuario-sede, listas, versiones de lista, ítems, inspecciones, respuestas, evidencias, no conformidades, acciones ACPM y registro de auditoría. Una lista tiene muchas versiones; una versión, muchos ítems; una inspección usa una versión y tiene muchas respuestas; una respuesta «No cumple» genera una NC; una NC tiene muchas acciones; las evidencias pertenecen a una respuesta o a una acción.

### 8.2 Interfaces de usuario

Prototipo de 11 pantallas: 8 de celular (inicio de sesión, inicio, chequeo por piso, no cumple y evidencia, plan de acción, no conformidades, reportes, detalle de chequeo) y 3 de escritorio para el administrador (listas, sedes y pisos, usuarios y roles).

### 8.3 Interfaz de software (API)

API REST en JSON bajo `/api`, con autenticación por token JWT. Módulos: auth, usuarios, sedes, listas, inspecciones, evidencias, no conformidades y ACPM, reportes. El contrato resumido está en [`openapi.yaml`](openapi.yaml) y las notas de operación en [`../server/README.md`](../server/README.md).

## 9. Matriz de trazabilidad (resumen)

| Requisitos | Pantalla del prototipo | Módulo de la API | Verificación |
| --- | --- | --- | --- |
| RF-01 a RF-03 | 5 · Inicio de sesión | auth | Prueba de humo: ingreso y permisos |
| RF-04 a RF-06 | 10 y 11 · Sedes, usuarios | sedes, usuarios | Prueba de humo: creación de usuarios |
| RF-07 a RF-11 | 9 · Listas de chequeo | listas | Prueba manual de versiones |
| RF-12 a RF-20 | 1, 2, 8 · Inicio, chequeo, detalle | inspecciones | Prueba de humo: iniciar, responder y finalizar |
| RF-22 a RF-26 | 3 · No cumple y evidencia | evidencias | Prueba de humo: subir y rechazar archivo inválido |
| RF-27 a RF-31 | 6 · No conformidades | no conformidades | Prueba de humo: NC creada y cerrada |
| RF-32 a RF-37 | 4 · Plan de acción | ACPM | Prueba de humo: ejecutar y verificar |
| RF-38 a RF-40 | 7 · Reportes | reportes | Prueba de humo: reporte por piso; prueba unitaria del cálculo |
| RN-02 | 2 · Chequeo | inspecciones | Prueba unitaria del cálculo (`calcularCumplimiento`) |
| RN-06/RN-08 | 4 · Plan de acción | ACPM | `CHECK` de verificador distinto de responsable y ejecutada_por + pruebas de integración |
| RN-12 | 7 · Reportes | reportes | Umbral de cumplimiento del 90 % en reportes |
| RNF-09 | — | server + client | ESLint, Prettier, TypeScript estricto, Vitest, cobertura y CI |
| RNF-10 | — | `server/db` | Transacciones, `UNIQUE`, `CHECK`, FK y una sola versión vigente por lista |
| RNF-12 | — | despliegue | `.env.example`, `Dockerfile`, `docker-compose.yml` y runner de migraciones |

## 10. Alcance por versiones

| Versión | Contenido |
| --- | --- |
| 1.0 (mínimo viable) | Todos los requisitos «Debe». Piloto en una sede con aseo y portería. |
| 1.1 | Compresión de imágenes en el dispositivo, exportación CSV compatible con Excel, cierre de sesión y replicar ítems por piso (hecho). Queda pendiente el trabajo sin conexión y la exportación nativa a PDF. |
| 2.0 | Notificaciones, firma del responsable, integración con partes de trabajo de mantenimiento, reportes comparativos entre sedes. |

## 11. Validación pendiente con DISCOL

Preguntas abiertas que pueden cambiar requisitos:

1. ¿Cuántas sedes, pisos y usuarios habrá al inicio y en un año?
2. ¿Cómo son los turnos y a qué hora se hace el cierre?
3. ¿Los operadores usan un celular de la empresa o el propio? ¿Hay buena señal en todos los pisos?
4. ¿Qué plazos estándar tienen las acciones y quién los define?
5. ¿El 90 % es el umbral correcto de cumplimiento?
6. ¿Qué canal usar para avisos: correo, mensajería u otro?
7. ¿Cuánto tiempo se guardan las fotos y qué aviso se da al personal?
8. ¿Se necesita firma del responsable al finalizar?
9. ¿Una NC debe vincularse con un parte de trabajo de mantenimiento?
10. ¿Hay otros procesos que usarán el módulo además del aseo y la portería?

## 12. Riesgos

| ID | Riesgo | Mitigación |
| --- | --- | --- |
| R-01 | Poca adopción del personal operativo | Interfaz mínima, capacitación breve y piloto con retroalimentación |
| R-02 | Mala conectividad en las sedes | Trabajo sin conexión (v1.1); guardado inmediato por ítem |
| R-03 | Respuestas «Cumple» por rutina, sin revisar | Ítems críticos, fotos requeridas en puntos clave y revisión de reincidencias |
| R-04 | Crecimiento del almacenamiento de fotos | Compresión, límite de tamaño y política de retención |
| R-05 | Fotos con personas o datos sensibles | Aviso al personal, restricción de acceso y revisión jurídica |
| R-06 | Requisitos no validados con usuarios reales | Piloto y revisión de este documento antes de ampliar |
| R-07 | Integración con la plantilla base más costosa de lo previsto | Módulos por dominio y base de datos desacoplada |

## 13. Control del documento

| Versión | Fecha | Cambio |
| --- | --- | --- |
| 0.1 | 4 de diciembre de 2026 | Primer borrador a partir del diagrama inicial, las conversaciones de diseño, el prototipo y el backend probado |
| 0.2 | 5 de diciembre de 2026 | Estado de requisitos actualizado; OpenAPI, Docker, migraciones y pruebas de integración enlazados desde la trazabilidad |

## 14. Glosario

- **ACPM:** acción correctiva y preventiva.
- **Evidencia:** foto que respalda una respuesta o la ejecución de una acción.
- **Lista versionada:** lista de chequeo cuyos cambios generan una versión nueva sin alterar los chequeos ya hechos.
- **MoSCoW:** técnica de priorización (Debe, Debería, Podría, No por ahora).
- **NC:** no conformidad, incumplimiento detectado en un chequeo.
- **PWA:** aplicación web que se instala en el celular y se abre como una app.
- **RF, RNF, RN:** requisito funcional, no funcional y regla de negocio.
