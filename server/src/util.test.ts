import { describe, expect, it } from 'vitest';
import { calcularCumplimiento } from './util.js';

describe('calcularCumplimiento', () => {
  it('calcula el porcentaje sin contar N/A', () => {
    expect(calcularCumplimiento(18, 2)).toBe(90);
  });
  it('devuelve 100 cuando no hay C ni NC', () => {
    expect(calcularCumplimiento(0, 0)).toBe(100);
  });
  it('redondea a dos decimales', () => {
    expect(calcularCumplimiento(2, 1)).toBe(66.67);
  });
});
