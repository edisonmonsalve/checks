/** Porcentaje de cumplimiento: C / (C + NC). Si no hay C ni NC, 100. */
export function calcularCumplimiento(cumplen: number, noCumplen: number): number {
  const total = cumplen + noCumplen;
  return total ? Math.round((10000 * cumplen) / total) / 100 : 100;
}
