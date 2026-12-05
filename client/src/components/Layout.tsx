import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth';

export function Layout() {
  const { usuario, esSupervisor, esAdmin, logout } = useAuth();
  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <img src="/icon.svg" alt="" width={28} height={28} />
          <span>Auditorías</span>
        </div>
        <div className="topbar-right">
          <span className="usuario">{usuario?.nombre}</span>
          <button className="btn ghost sm" onClick={logout}>
            Salir
          </button>
        </div>
      </header>

      <main className="contenido">
        <Outlet />
      </main>

      <nav className="tabs" aria-label="Navegación">
        <NavLink to="/" end className={({ isActive }) => (isActive ? 'tab activa' : 'tab')}>
          Inicio
        </NavLink>
        {esSupervisor && (
          <NavLink to="/no-conformidades" className={({ isActive }) => (isActive ? 'tab activa' : 'tab')}>
            No conformidades
          </NavLink>
        )}
        {esSupervisor && (
          <NavLink to="/reportes" className={({ isActive }) => (isActive ? 'tab activa' : 'tab')}>
            Reportes
          </NavLink>
        )}
        {esAdmin && (
          <NavLink to="/admin/listas" className={({ isActive }) => (isActive ? 'tab activa' : 'tab')}>
            Listas
          </NavLink>
        )}
        {esAdmin && (
          <NavLink to="/admin/sedes" className={({ isActive }) => (isActive ? 'tab activa' : 'tab')}>
            Sedes
          </NavLink>
        )}
        {esAdmin && (
          <NavLink to="/admin/usuarios" className={({ isActive }) => (isActive ? 'tab activa' : 'tab')}>
            Usuarios
          </NavLink>
        )}
      </nav>
    </div>
  );
}
