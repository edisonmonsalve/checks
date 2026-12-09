-- Seed/actualización de datos reales (Cierre de sede / Servicios generales)
-- Ejecutar en la BD de CHECKS. Seguro para BD ya inicializada: crea sedes faltantes
-- y publica una NUEVA versión vigente de las listas (no borra historial).

SET NAMES utf8mb4;
START TRANSACTION;

-- Sedes (inserta si no existen por nombre)
INSERT INTO sedes (nombre, direccion)
SELECT 'Barranquilla (BAQ)', 'Sede Barranquilla' WHERE NOT EXISTS (SELECT 1 FROM sedes WHERE nombre='Barranquilla (BAQ)');
INSERT INTO sedes (nombre, direccion)
SELECT 'Cartagena (CTG)', 'Sede Cartagena' WHERE NOT EXISTS (SELECT 1 FROM sedes WHERE nombre='Cartagena (CTG)');
INSERT INTO sedes (nombre, direccion)
SELECT 'Santa Marta (STM)', 'Sede Santa Marta' WHERE NOT EXISTS (SELECT 1 FROM sedes WHERE nombre='Santa Marta (STM)');
INSERT INTO sedes (nombre, direccion)
SELECT 'Valledupar (VAL)', 'Sede Valledupar' WHERE NOT EXISTS (SELECT 1 FROM sedes WHERE nombre='Valledupar (VAL)');
INSERT INTO sedes (nombre, direccion)
SELECT 'Sincelejo (SIN)', 'Sede Sincelejo' WHERE NOT EXISTS (SELECT 1 FROM sedes WHERE nombre='Sincelejo (SIN)');
INSERT INTO sedes (nombre, direccion)
SELECT 'Montería (MON)', 'Sede Montería' WHERE NOT EXISTS (SELECT 1 FROM sedes WHERE nombre='Montería (MON)');

-- Pisos por sede
INSERT INTO sede_pisos (sede_id, nombre, orden)
SELECT s.id, p.nombre, p.orden
FROM sedes s
JOIN (SELECT 'Piso 1' nombre, 1 orden UNION ALL SELECT 'Piso 2',2 UNION ALL SELECT 'Piso 3',3 UNION ALL SELECT 'Piso 4',4 UNION ALL SELECT 'Salida (cierre de la sede)',5) p
WHERE s.nombre IN ('Barranquilla (BAQ)','Cartagena (CTG)','Santa Marta (STM)','Valledupar (VAL)','Sincelejo (SIN)','Montería (MON)')
  AND NOT EXISTS (SELECT 1 FROM sede_pisos sp WHERE sp.sede_id=s.id AND sp.nombre=p.nombre);

-- Listas
INSERT INTO listas (nombre, descripcion)
SELECT 'Cierre de sede', 'Verificación de cierre por piso: luces, aires, equipos, puertas, agua y condiciones de seguridad. Incluye confirmación de equipos críticos autorizados encendidos.'
WHERE NOT EXISTS (SELECT 1 FROM listas WHERE nombre='Cierre de sede');
INSERT INTO listas (nombre, descripcion)
SELECT 'Servicios generales', 'Rutina de aseo, inspección y cierre operativo del edificio con horarios y actividades definidas.'
WHERE NOT EXISTS (SELECT 1 FROM listas WHERE nombre='Servicios generales');

UPDATE listas SET descripcion='Verificación de cierre por piso: luces, aires, equipos, puertas, agua y condiciones de seguridad. Incluye confirmación de equipos críticos autorizados encendidos.' WHERE nombre='Cierre de sede';
UPDATE listas SET descripcion='Rutina de aseo, inspección y cierre operativo del edificio con horarios y actividades definidas.' WHERE nombre='Servicios generales';

-- Admin publicador (primer admin)
SET @admin_id := (SELECT id FROM users WHERE rol='admin' ORDER BY id LIMIT 1);

-- ===== Lista: Cierre de sede =====
SET @lista_cierre := (SELECT id FROM listas WHERE nombre='Cierre de sede' LIMIT 1);
UPDATE lista_versiones SET vigente=0 WHERE lista_id=@lista_cierre;
SET @v_cierre := (SELECT COALESCE(MAX(version),0)+1 FROM lista_versiones WHERE lista_id=@lista_cierre);
INSERT INTO lista_versiones (lista_id, version, vigente, publicada_por) VALUES (@lista_cierre, @v_cierre, 1, @admin_id);
SET @ver_cierre := LAST_INSERT_ID();

INSERT INTO lista_items (version_id, area, texto, descripcion, horario, critico, foto_requerida, orden)
SELECT @ver_cierre, p.area, p.texto, p.descripcion, NULL, p.critico, 0, p.orden FROM (
  SELECT 'Piso 1' area, 'Luces apagadas (oficinas, pasillos, baños, salas de reuniones)' texto, 'Recorrer el área y apagar todas las luminarias. Verificar baños, pasillos, salas de reuniones y oficinas. No dejar iluminación innecesaria encendida.' descripcion, 0 critico, 0 orden
  UNION ALL SELECT 'Piso 1','Aires acondicionados apagados','Apagar aires acondicionados y controles. Confirmar que no queden equipos enfriando sin ocupación.',0,1
  UNION ALL SELECT 'Piso 1','Electrodomésticos desconectados (cafetera, microondas, hervidor, ventiladores, cargadores)','Desconectar electrodomésticos y cargadores no esenciales. Dejar conectados únicamente los equipos autorizados para operación continua.',0,2
  UNION ALL SELECT 'Piso 1','Equipos de cómputo e impresoras apagados','Apagar computadores, monitores e impresoras. Salvo equipos críticos autorizados (servidores/rack) que deben quedar encendidos.',0,3
  UNION ALL SELECT 'Piso 1','Ventanas cerradas','Verificar que ventanas y ventanales estén cerrados y asegurados para evitar ingreso de agua o personas.',0,4
  UNION ALL SELECT 'Piso 1','Puertas de oficinas y áreas restringidas cerradas','Cerrar con llave/seguro puertas de oficinas, bodegas y áreas restringidas. Confirmar que no queden accesos abiertos.',1,5
  UNION ALL SELECT 'Piso 1','Grifos y llaves de agua cerradas','Revisar baños, cafetería y puntos de agua. Cerrar grifos y reportar fugas o goteos.',0,6
  UNION ALL SELECT 'Piso 1','Sin olores a quemado, humo ni filtraciones visibles','Inspección visual y olfativa. Si hay humo, olor a quemado o filtración, reportar de inmediato y dejar evidencia.',1,7
  UNION ALL SELECT 'Piso 1','Equipos críticos autorizados que deben permanecer encendidos verificados','Confirmar únicamente los equipos autorizados: nevera, servidores/rack, cámaras y alarma. Registrar novedad si algún equipo crítico quedó apagado o si quedó encendido un equipo no autorizado.',0,8
) p;

-- replicar plantilla Piso 1 a los demás pisos/área
INSERT INTO lista_items (version_id, area, texto, descripcion, horario, critico, foto_requerida, orden)
SELECT @ver_cierre, a.area, t.texto, t.descripcion, NULL, t.critico, 0, t.orden + a.offset_ord
FROM (SELECT texto, descripcion, critico, orden FROM lista_items WHERE version_id=@ver_cierre AND area='Piso 1') t
JOIN (
  SELECT 'Piso 2' area, 10 offset_ord UNION ALL SELECT 'Piso 3',20 UNION ALL SELECT 'Piso 4',30 UNION ALL SELECT 'Salida (cierre de la sede)',40
) a;

-- ===== Lista: Servicios generales =====
SET @lista_serv := (SELECT id FROM listas WHERE nombre='Servicios generales' LIMIT 1);
UPDATE lista_versiones SET vigente=0 WHERE lista_id=@lista_serv;
SET @v_serv := (SELECT COALESCE(MAX(version),0)+1 FROM lista_versiones WHERE lista_id=@lista_serv);
INSERT INTO lista_versiones (lista_id, version, vigente, publicada_por) VALUES (@lista_serv, @v_serv, 1, @admin_id);
SET @ver_serv := LAST_INSERT_ID();

INSERT INTO lista_items (version_id, area, texto, descripcion, horario, critico, foto_requerida, orden) VALUES
(@ver_serv,'Limpieza','Limpieza general de oficinas','Barrido y trapeado de pisos de oficinas, pasillos y áreas comunes. Retirar polvo superficial de escritorios desocupados y organizar mobiliario.','06:00 - 07:00',0,0,0),
(@ver_serv,'Limpieza','Primera limpieza de los baños','Lavar sanitarios, lavamanos y espejos. Reponer papel higiénico, toallas/jabón. Trapear piso y dejar señalización si hay humedad.','07:00 - 07:30',0,0,1),
(@ver_serv,'Limpieza','Limpieza de vidrios','Limpiar vidrios interiores y particiones de vidrio en áreas de atención y oficinas. Retirar marcas y huellas.','07:30 - 08:30',0,0,2),
(@ver_serv,'Limpieza','Limpieza de muebles, enseres y mobiliario','Limpiar y desinfectar superficies de mesas, sillas, mostradores y mobiliario de uso común. Revisar manchas o daños visibles.','08:30 - 09:30',0,0,3),
(@ver_serv,'Limpieza','Limpieza complementaria y atención de cafetería','Lavar poceta, limpiar mesones, microondas y cafetera por fuera. Recolectar residuos y dejar área de cafetería en orden.','09:30 - 10:00',0,0,4),
(@ver_serv,'Inspección','Inspección general','Recorrido de verificación por pisos: orden, iluminación, puertas/ventanas, estado de baños y puntos de agua. Reportar novedades.','10:00 - 10:30',0,0,5),
(@ver_serv,'Limpieza','Segundo barrido y trapeado de pisos','Refuerzo de aseo en zonas de mayor tránsito: recepción, pasillos y áreas comunes. Retirar residuos visibles.','14:00 - 15:00',0,0,6),
(@ver_serv,'Inspección','Revisión de oficinas y zonas de atención','Verificar orden de puestos de trabajo, apagado de equipos no usados y estado de salas de reuniones/zonas de atención.','15:00 - 15:30',0,0,7),
(@ver_serv,'Residuos','Recolección y clasificación de residuos','Vaciar canecas, clasificar residuos (ordinarios/reciclables) y disponer bolsas en punto de acopio. Reponer bolsas.','16:00 - 16:30',0,0,8),
(@ver_serv,'Cierre','Segunda limpieza de los baños e inspección final','Limpieza final de baños, reposición de insumos, revisión de grifos cerrados y recorrido final antes del cierre de sede.','16:30 - 17:00',0,0,9);

COMMIT;

-- Verificación
SELECT nombre, version, vigente FROM listas l JOIN lista_versiones v ON v.lista_id=l.id WHERE l.nombre IN ('Cierre de sede','Servicios generales') ORDER BY l.nombre, v.version;
