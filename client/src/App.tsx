import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Spin } from 'antd';
import { useAuth } from './auth';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Inicio } from './pages/Inicio';
import { Chequeo } from './pages/Chequeo';
import { NoCumpleEvidencia } from './pages/NoCumpleEvidencia';
import { DetalleInspeccion } from './pages/DetalleInspeccion';
import { NoConformidades } from './pages/NoConformidades';
import { DetalleNC } from './pages/DetalleNC';
import { Reportes } from './pages/Reportes';
import { AdminListas } from './pages/AdminListas';
import { AdminSedes } from './pages/AdminSedes';
import { AdminUsuarios } from './pages/AdminUsuarios';

function RequireAuth({ children, admin }: { children: React.ReactNode; admin?: boolean }) {
  const { usuario, cargando } = useAuth();
  const loc = useLocation();
  if (cargando)
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <Spin size="large" />
      </div>
    );
  if (!usuario) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (admin && usuario.rol !== 'admin') return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route index element={<Inicio />} />
        <Route path="/inspecciones/:id" element={<Chequeo />} />
        <Route path="/inspecciones/:id/no-cumple/:itemId" element={<NoCumpleEvidencia />} />
        <Route path="/inspecciones/:id/detalle" element={<DetalleInspeccion />} />
        <Route path="/no-conformidades" element={<NoConformidades />} />
        <Route path="/no-conformidades/:id" element={<DetalleNC />} />
        <Route path="/reportes" element={<Reportes />} />
        <Route
          path="/admin/listas"
          element={
            <RequireAuth admin>
              <AdminListas />
            </RequireAuth>
          }
        />
        <Route
          path="/admin/sedes"
          element={
            <RequireAuth admin>
              <AdminSedes />
            </RequireAuth>
          }
        />
        <Route
          path="/admin/usuarios"
          element={
            <RequireAuth admin>
              <AdminUsuarios />
            </RequireAuth>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
