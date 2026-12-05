import { useCallback, useEffect, useState } from 'react';
import { get, ApiError } from '../api';

interface Grupo {
  grupo: string;
  cumplen: number;
  no_cumplen: number;
  pct: number | null;
}
interface Cumplimiento {
  promedio_pct: number;
  grupos: Grupo[];
}
interface RepNC {
  total: number;
  abiertas: number;
  vencidas: number;
  dias_promedio_cierre: number | null;
}
interface Reincidencia {
  area: string;
  texto: string;
  nc_total: number;
}

export function Reportes() {
  const [agrupar, setAgrupar] = useState('sede');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [cumpl, setCumpl] = useState<Cumplimiento | null>(null);
  const [nc, setNC] = useState<RepNC | null>(null);
  const [reinc, setReinc] = useState<Reincidencia[]>([]);
  const [error, setError] = useState('');

  const cargar = useCallback(async () => {
    setError('');
    try {
      const p = new URLSearchParams();
      if (desde) p.set('desde', desde);
      if (hasta) p.set('hasta', hasta);
      const qs = p.toString();
      const c = await get<Cumplimiento>(`/reportes/cumplimiento?agrupar=${agrupar}${qs ? '&' + qs : ''}`); // RF-38
      setCumpl(c);
      setNC(await get<RepNC>(`/reportes/no-conformidades${qs ? '?' + qs : ''}`)); // RF-39
      setReinc(await get<Reincidencia[]>(`/reportes/reincidencias${qs ? '?' + qs : ''}`)); // RF-40
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron cargar los reportes');
    }
  }, [agrupar, desde, hasta]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  return (
    <div>
      <h1>Reportes</h1>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      <section className="card">
        <div className="grid cols-2">
          <div>
            <label>Agrupar por</label>
            <select value={agrupar} onChange={(e) => setAgrupar(e.target.value)}>
              <option value="sede">Sede</option>
              <option value="piso">Piso</option>
              <option value="responsable">Responsable</option>
              <option value="lista">Lista</option>
            </select>
          </div>
          <div>
            <label>Desde</label>
            <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
          </div>
          <div>
            <label>Hasta</label>
            <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
          </div>
        </div>
        <p className="muted">Periodo por defecto: últimos 30 días. Umbral de cumplimiento aceptable: 90 %.</p>
      </section>

      {cumpl && (
        <section className="card">
          <h2>Cumplimiento</h2>
          <p>
            <strong>{cumpl.promedio_pct} %</strong> promedio ·{' '}
            <span className={cumpl.promedio_pct >= 90 ? 'badge ok' : 'badge nc'}>
              {cumpl.promedio_pct >= 90 ? 'aceptable' : 'bajo umbral'}
            </span>
          </p>
          <table className="tabla">
            <thead>
              <tr>
                <th>Grupo</th>
                <th>Cumple</th>
                <th>No cumple</th>
                <th>%</th>
              </tr>
            </thead>
            <tbody>
              {cumpl.grupos.map((g) => (
                <tr key={g.grupo}>
                  <td>{g.grupo}</td>
                  <td>{g.cumplen}</td>
                  <td>{g.no_cumplen}</td>
                  <td>{g.pct ?? 100}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {nc && (
        <section className="card">
          <h2>No conformidades</h2>
          <p>
            {nc.abiertas} abiertas · {nc.vencidas} vencidas · total {nc.total} · tiempo promedio de cierre {nc.dias_promedio_cierre ?? '—'}{' '}
            días
          </p>
        </section>
      )}

      <section className="card">
        <h2>Reincidencias (3+ NC)</h2>
        {reinc.length === 0 ? (
          <p className="muted">Sin reincidencias.</p>
        ) : (
          <table className="tabla">
            <thead>
              <tr>
                <th>Área</th>
                <th>Ítem</th>
                <th>NC</th>
              </tr>
            </thead>
            <tbody>
              {reinc.map((r, i) => (
                <tr key={i}>
                  <td>{r.area}</td>
                  <td>{r.texto}</td>
                  <td>{r.nc_total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
