import { NavLink } from 'react-router-dom';

const tabs = [
  { to: '/admin/sedes', label: 'Sedes y pisos' },
  { to: '/admin/listas', label: 'Listas de chequeo' },
  { to: '/admin/usuarios', label: 'Usuarios y roles' },
];

/** Navegación secundaria de administración, visible en móvil. */
export function AdminTabs() {
  return (
    <nav className="admin-tabs" aria-label="Administración">
      {tabs.map((t) => (
        <NavLink key={t.to} to={t.to} className={({ isActive }) => (isActive ? 'filter-pill activo' : 'filter-pill')}>
          {t.label}
        </NavLink>
      ))}
    </nav>
  );
}
