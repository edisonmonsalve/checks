import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Layout as AntLayout, Button, Space, Typography } from 'antd';
import {
  LogoutOutlined,
  HomeOutlined,
  ExclamationCircleOutlined,
  BarChartOutlined,
  UnorderedListOutlined,
  BankOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { useAuth } from '../auth';

const { Header, Content } = AntLayout;

export function Layout() {
  const { usuario, esSupervisor, esAdmin, logout } = useAuth();
  const location = useLocation();

  const links = [
    { to: '/', label: 'Inicio', icon: <HomeOutlined />, show: true, end: true },
    { to: '/no-conformidades', label: 'NC', icon: <ExclamationCircleOutlined />, show: esSupervisor },
    { to: '/reportes', label: 'Reportes', icon: <BarChartOutlined />, show: esSupervisor },
    { to: '/admin/listas', label: 'Listas', icon: <UnorderedListOutlined />, show: esAdmin },
    { to: '/admin/sedes', label: 'Sedes', icon: <BankOutlined />, show: esAdmin },
    { to: '/admin/usuarios', label: 'Usuarios', icon: <TeamOutlined />, show: esAdmin },
  ].filter((l) => l.show);

  const isActive = (to: string, end?: boolean) => (end ? location.pathname === to : location.pathname.startsWith(to));

  return (
    <AntLayout className="app-shell">
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>
      <Header className="app-header">
        <div className="brand">
          <div className="brand-icon-wrap">
            <img src="/icon.svg" alt="" width={24} height={24} />
          </div>
          <div className="brand-text">
            <span className="brand-name">DISCOL</span>
            <span className="brand-sub">Auditorías y cierre de sede</span>
          </div>
        </div>
        <Space size={12} className="topbar-right">
          <Typography.Text className="usuario" ellipsis>
            {usuario?.nombre}
          </Typography.Text>
          <Button type="text" icon={<LogoutOutlined />} onClick={logout} className="btn-salir">
            Salir
          </Button>
        </Space>
      </Header>

      <nav className="app-nav" aria-label="Navegación principal">
        {links.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.end} className={() => (isActive(l.to, l.end) ? 'nav-link activa' : 'nav-link')}>
            <span className="nav-icon">{l.icon}</span>
            <span className="nav-label">{l.label}</span>
          </NavLink>
        ))}
      </nav>

      <Content className="contenido" id="contenido" tabIndex={-1}>
        <Outlet />
      </Content>
    </AntLayout>
  );
}
