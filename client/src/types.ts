export interface Sede {
  id: number;
  nombre: string;
  direccion?: string | null;
  activa?: number;
  pisos?: number;
  usuarios?: number;
}
export interface Piso {
  id: number;
  nombre: string;
  orden: number;
}
export interface Lista {
  id: number;
  nombre: string;
  descripcion?: string | null;
  version?: number;
  items?: number;
  activa?: number;
}
export interface ItemLista {
  id: number;
  area: string;
  texto: string;
  descripcion?: string | null;
  horario?: string | null;
  critico: number;
  foto_requerida: number;
  orden: number;
}

export type Resultado = 'C' | 'NC' | 'NA';
export type AccionTomada = 'apague' | 'desconecte' | 'cerre' | 'reporte' | 'no_aplica';
export interface ItemInspeccion {
  item_id: number;
  area: string;
  texto: string;
  descripcion?: string | null;
  horario?: string | null;
  critico: number;
  foto_requerida: number;
  respuesta_id: number | null;
  resultado: Resultado | null;
  observacion: string | null;
  accion_tomada: AccionTomada | null;
  responsable_area: string | null;
  area_oficina: string | null;
  evidencias: number[];
}
export interface Inspeccion {
  id: number;
  sede_id: number;
  lista_id: number;
  version_id: number;
  responsable_id: number;
  fecha: string;
  inicio_at: string;
  fin_at: string | null;
  estado: 'borrador' | 'finalizada' | 'anulada';
  cumplimiento_pct: number | null;
  confirmacion?: number;
  firma_nombre?: string | null;
  sede?: string;
  lista?: string;
  responsable?: string;
  no_conformidades?: number;
  items?: ItemInspeccion[];
  anulada_motivo?: string | null;
}
export interface InspeccionResumen {
  id: number;
  fecha: string;
  estado: string;
  cumplimiento_pct: number | null;
  sede: string;
  lista: string;
  responsable: string;
  no_conformidades: number;
}

export type EstadoNC = 'abierta' | 'en_ejecucion' | 'cerrada';
export type EstadoAccion = 'abierta' | 'en_ejecucion' | 'ejecutada' | 'verificada';
export interface NCResumen {
  id: number;
  estado: EstadoNC;
  critica: number;
  creada_at: string;
  sede: string;
  area: string;
  texto: string;
  observacion: string | null;
  inspeccion_id: number;
  fecha: string;
  vencida: number;
  responsable: string | null;
  fecha_limite: string | null;
}
export interface Accion {
  id: number;
  nc_id: number;
  tipo: 'correctiva' | 'preventiva';
  causa_raiz: string;
  accion: string;
  responsable_id: number;
  responsable: string;
  fecha_limite: string;
  estado: EstadoAccion;
  ejecutada_at: string | null;
  ejecutada_por: number | null;
  verificada_por: number | null;
  verificacion_eficacia: string | null;
  verificada_at: string | null;
  vencida: number;
  evidencias: number[];
}
export interface NCDetalle extends NCResumen {
  respuesta_id: number;
  evidencias_origen: number[];
  acciones: Accion[];
  sede_id?: number;
}
export interface ResumenNC {
  abiertas: number;
  en_ejecucion: number;
  cerradas: number;
  vencidas: number;
}

export interface UsuarioAdmin {
  id: number;
  nombre: string;
  email: string;
  rol: string;
  cargo: string | null;
  activo: number;
  sedes: string | null;
}
