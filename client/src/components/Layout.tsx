import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BankOutlined,
  BarChartOutlined,
  ExclamationCircleOutlined,
  HomeOutlined,
  LogoutOutlined,
  SettingOutlined,
  TeamOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';
import { useAuth } from '../auth';

function iniciales(nombre?: string) {
  if (!nombre) return '?';
  return nombre
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

function rolLabel(rol?: string, cargo?: string | null) {
  if (rol === 'admin') return 'Administrador';
  if (rol === 'supervisor') return 'Supervisor';
  if (cargo === 'aseo') return 'Operador · Aseo';
  if (cargo === 'porteria') return 'Operador · Portería';
  return 'Operador';
}

export function Layout() {
  const { usuario, esSupervisor, esAdmin, logout } = useAuth();
  const location = useLocation();

  const operacion = [
    { to: '/', label: 'Inicio', icon: <HomeOutlined />, show: true, end: true },
    { to: '/no-conformidades', label: 'No conformidades', icon: <ExclamationCircleOutlined />, show: esSupervisor },
    { to: '/reportes', label: 'Reportes', icon: <BarChartOutlined />, show: esSupervisor },
  ].filter((l) => l.show);

  const administracion = [
    { to: '/admin/listas', label: 'Listas de chequeo', icon: <UnorderedListOutlined />, show: esAdmin },
    { to: '/admin/sedes', label: 'Sedes y pisos', icon: <BankOutlined />, show: esAdmin },
    { to: '/admin/usuarios', label: 'Usuarios y roles', icon: <TeamOutlined />, show: esAdmin },
  ].filter((l) => l.show);

  const movil = [
    { to: '/', label: 'Chequeos', icon: <HomeOutlined />, show: true, end: true },
    { to: '/no-conformidades', label: 'NC', icon: <ExclamationCircleOutlined />, show: esSupervisor },
    { to: '/reportes', label: 'Reportes', icon: <BarChartOutlined />, show: esSupervisor },
    { to: '/admin/sedes', label: 'Admin', icon: <SettingOutlined />, show: esAdmin, admin: true },
  ].filter((l) => l.show);

  const esRutaAdmin = location.pathname.startsWith('/admin');

  return (
    <div className="app-shell">
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>

      <aside className="app-sidebar" aria-label="Menú principal">
        <div className="sidebar-logo">
          <img src="/discol-logo.png" alt="DISCOL" />
        </div>

        <div className="sidebar-section">Operación</div>
        {operacion.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => (isActive ? 'sidebar-link activa' : 'sidebar-link')}>
            {l.icon}
            <span>{l.label}</span>
          </NavLink>
        ))}

        {administracion.length > 0 && (
          <>
            <div className="sidebar-section">Administración</div>
            {administracion.map((l) => (
              <NavLink key={l.to} to={l.to} className={({ isActive }) => (isActive ? 'sidebar-link activa' : 'sidebar-link')}>
                {l.icon}
                <span>{l.label}</span>
              </NavLink>
            ))}
          </>
        )}

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="avatar" aria-hidden="true">
              {iniciales(usuario?.nombre)}
            </div>
            <div className="sidebar-user-info">
              <div className="sidebar-user-name">{usuario?.nombre}</div>
              <div className="sidebar-user-role">{rolLabel(usuario?.rol, usuario?.cargo)}</div>
            </div>
            <button type="button" className="sidebar-logout" onClick={logout} title="Cerrar sesión" aria-label="Cerrar sesión">
              <LogoutOutlined />
            </button>
          </div>
        </div>
      </aside>

      <div className="app-main">
        <header className="mobile-header">
          <div className="mobile-logo">
            <img src="/discol-logo.png" alt="DISCOL" />
          </div>
          <div className="mobile-user">
            <span className="mobile-user-name">{usuario?.nombre}</span>
            <button type="button" className="icon-btn" onClick={logout} title="Cerrar sesión" aria-label="Cerrar sesión">
              <LogoutOutlined />
            </button>
          </div>
        </header>

        <main className="contenido" id="contenido" tabIndex={-1}>
          <Outlet />
        </main>

        <nav className="app-nav-mobile" aria-label="Navegación principal">
          {movil.map((l) => {
            const activa = l.admin ? esRutaAdmin : l.end ? location.pathname === l.to : location.pathname.startsWith(l.to);
            return (
              <NavLink key={l.to} to={l.to} end={l.end} className={activa ? 'nav-link activa' : 'nav-link'}>
                {l.icon}
                <span className="nav-label">{l.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
