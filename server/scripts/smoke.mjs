// Prueba de humo del flujo completo. Uso: BASE=http://localhost:3100 ADMIN=admin@discol.com PASS=... node scripts/smoke.mjs
const BASE = process.env.BASE ?? 'http://localhost:3000';
const ADMIN = process.env.ADMIN ?? 'admin@discol.com';
const PASS = process.env.PASS ?? 'Admin-de-prueba-1';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
let fallos = 0;

async function api(method, path, token, body, form) {
  const headers = {};
  if (token) headers.authorization = `Bearer ${token}`;
  if (body) headers['content-type'] = 'application/json';
  const r = await fetch(BASE + '/api' + path, { method, headers, body: form ?? (body ? JSON.stringify(body) : undefined) });
  const ct = r.headers.get('content-type') ?? '';
  return { status: r.status, data: ct.includes('json') ? await r.json() : await r.arrayBuffer() };
}
function ok(nombre, cond, extra = '') {
  console.log(`${cond ? '✔' : '✘'} ${nombre}${cond ? '' : '  → ' + extra}`);
  if (!cond) fallos++;
}
const login = async (email, password) => (await api('POST', '/auth/login', null, { email, password })).data.token;

const sufijo = Date.now().toString(36);
const admin = await login(ADMIN, PASS);
const [sede] = (await api('GET', '/sedes', admin)).data;
const sup = await api('POST', '/usuarios', admin, {
  nombre: 'Diana Castro',
  email: `diana.${sufijo}@discol.com`,
  password: 'Clave-segura-1',
  rol: 'supervisor',
  sedes: [sede.id],
});
const op = await api('POST', '/usuarios', admin, {
  nombre: 'Carlos Rojas',
  email: `carlos.${sufijo}@discol.com`,
  password: 'Clave-segura-1',
  rol: 'operador',
  cargo: 'aseo',
  sedes: [sede.id],
});
ok('admin crea supervisor y operador', sup.status === 201 && op.status === 201, JSON.stringify([sup.data, op.data]));
const tSup = await login(`diana.${sufijo}@discol.com`, 'Clave-segura-1');
const tOp = await login(`carlos.${sufijo}@discol.com`, 'Clave-segura-1');

const listas = (await api('GET', '/listas', tOp)).data;
const aseo = listas.find((l) => l.nombre === 'Aseo por piso');
ok('el operador ve las listas', !!aseo);
ok('el operador no puede crear usuarios', (await api('POST', '/usuarios', tOp, {})).status === 403);

const ini = await api('POST', '/inspecciones', tOp, { sede_id: sede.id, lista_id: aseo.id });
ok('inicia inspección', ini.status === 201, JSON.stringify(ini.data));
const insp = ini.data.id;
ok('retomar devuelve la misma', (await api('POST', '/inspecciones', tOp, { sede_id: sede.id, lista_id: aseo.id })).data.id === insp);

let det = (await api('GET', `/inspecciones/${insp}`, tOp)).data;
ok('la inspección trae 15 ítems', det.items.length === 15, String(det.items.length));
ok('finalizar sin responder → 422', (await api('POST', `/inspecciones/${insp}/finalizar`, tOp)).status === 422);

let nc;
for (const it of det.items) {
  const esNC = it.texto.startsWith('Sillas') && it.area === 'Piso 2';
  const r = await api(
    'PUT',
    `/inspecciones/${insp}/respuestas/${it.item_id}`,
    tOp,
    esNC ? { resultado: 'NC', observacion: 'Silla pegada a la pared; hay roce en la pintura.' } : { resultado: 'C' },
  );
  if (esNC) nc = r.data.respuesta_id;
}
ok('finalizar NC sin foto → 422', (await api('POST', `/inspecciones/${insp}/finalizar`, tOp)).status === 422);
const form = new FormData();
form.append('archivo', new Blob([PNG], { type: 'image/png' }), 'foto.png');
const sub = await api('POST', `/respuestas/${nc}/evidencias`, tOp, null, form);
ok('sube evidencia PNG', sub.status === 201, JSON.stringify(sub.data));
const malo = new FormData();
malo.append('archivo', new Blob([Buffer.from('no soy una imagen')], { type: 'image/png' }), 'x.png');
ok('rechaza archivo que no es imagen', (await api('POST', `/respuestas/${nc}/evidencias`, tOp, null, malo)).status === 415);

const fin = await api('POST', `/inspecciones/${insp}/finalizar`, tOp);
ok(
  'finaliza con 1 NC y 93.33 %',
  fin.status === 200 && fin.data.no_conformidades === 1 && fin.data.cumplimiento_pct === 93.33,
  JSON.stringify(fin.data),
);
ok(
  'no se puede editar después',
  (await api('PUT', `/inspecciones/${insp}/respuestas/${det.items[0].item_id}`, tOp, { resultado: 'NC', observacion: 'x' })).status === 409,
);

const res = (await api('GET', '/no-conformidades/resumen', tSup)).data;
ok('resumen: 1 abierta', res.abiertas >= 1, JSON.stringify(res));
const lista = (await api('GET', '/no-conformidades?estado=abierta', tSup)).data;
const ncId = lista[0].id;
ok('supervisor ve la NC con área Piso 2', lista[0].area === 'Piso 2', JSON.stringify(lista[0]));
const ev = await api('GET', `/evidencias/${sub.data.id}`, tSup);
ok('supervisor descarga la evidencia', ev.status === 200 && ev.data.byteLength === PNG.length);

const opId = (await api('GET', '/auth/me', tOp)).data.id;
const acp = await api('POST', `/no-conformidades/${ncId}/acpm`, tSup, {
  tipo: 'correctiva',
  causa_raiz: 'Muebles movidos al limpiar',
  accion: 'Separar sillas 5 cm de la pared',
  responsable_id: opId,
  fecha_limite: '2030-01-01',
});
ok('supervisor crea ACPM', acp.status === 201, JSON.stringify(acp.data));
ok(
  'verificar antes de ejecutar → 409',
  (await api('POST', `/acpm/${acp.data.id}/verificar`, tSup, { verificacion_eficacia: 'Revisado en sitio' })).status === 409,
);
ok('operador pasa la acción a en ejecución', (await api('PATCH', `/acpm/${acp.data.id}`, tOp, { estado: 'en_ejecucion' })).status === 200);
ok('ejecutada sin evidencia → 422', (await api('PATCH', `/acpm/${acp.data.id}`, tOp, { estado: 'ejecutada' })).status === 422);
const evAcp = new FormData();
evAcp.append('archivo', new Blob([PNG], { type: 'image/png' }), 'cierre.png');
ok('sube evidencia de la acción', (await api('POST', `/acpm/${acp.data.id}/evidencias`, tOp, null, evAcp)).status === 201);
ok('operador la marca ejecutada', (await api('PATCH', `/acpm/${acp.data.id}`, tOp, { estado: 'ejecutada' })).status === 200);
ok(
  'un no-responsable no puede marcar ejecutada',
  (await api('PATCH', `/acpm/${acp.data.id}`, tSup, { estado: 'ejecutada' })).status >= 400,
);
ok(
  'operador no puede verificar',
  (await api('POST', `/acpm/${acp.data.id}/verificar`, tOp, { verificacion_eficacia: 'Yo mismo' })).status === 403,
);
ok(
  'supervisor verifica',
  (await api('POST', `/acpm/${acp.data.id}/verificar`, tSup, { verificacion_eficacia: 'Sillas separadas, pintura sin roce nuevo' }))
    .status === 200,
);
const det2 = (await api('GET', `/no-conformidades/${ncId}`, tSup)).data;
ok('la NC queda cerrada', det2.estado === 'cerrada' && det2.acciones[0].estado === 'verificada', det2.estado);

const rep = (await api('GET', '/reportes/cumplimiento?agrupar=piso', tSup)).data;
ok('reporte por piso', rep.grupos.length === 3 && rep.promedio_pct === 93.33, JSON.stringify(rep));
ok('reporte NC', (await api('GET', '/reportes/no-conformidades', tSup)).status === 200);
ok('reincidencias responde', (await api('GET', '/reportes/reincidencias?minimo=2', tSup)).status === 200);
ok('operador no ve reportes', (await api('GET', '/reportes/cumplimiento', tOp)).status === 403);
ok('anular exige supervisor', (await api('POST', `/inspecciones/${insp}/anular`, tOp, { motivo: 'prueba de permisos' })).status === 403);

console.log(fallos ? `\n${fallos} comprobaciones fallaron` : '\nTodo en orden');
process.exit(fallos ? 1 : 0);
