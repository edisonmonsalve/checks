import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Alert, Button, Form, Input } from 'antd';
import { LockOutlined, MailOutlined } from '@ant-design/icons';
import { useAuth } from '../auth';
import { ApiError } from '../api';

interface DatosLogin {
  email: string;
  password: string;
}

export function Login() {
  const { usuario, login } = useAuth();
  const loc = useLocation();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (usuario) return <Navigate to={(loc.state as { from?: string })?.from ?? '/'} replace />;

  async function onFinish(values: DatosLogin) {
    setError('');
    setBusy(true);
    try {
      await login(values.email.trim(), values.password);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Credenciales inválidas');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <div className="login-card">
        <img className="login-logo" src="/discol-logo.png" alt="DISCOL" />
        <h1 className="login-title">Chequeo de cierre de sede</h1>
        <p className="login-sub">Ingresa con tu usuario para llenar chequeos o gestionar no conformidades.</p>

        {error && <Alert type="error" showIcon title={error} style={{ marginBottom: 16 }} />}

        <Form<DatosLogin> layout="vertical" onFinish={onFinish} requiredMark={false} autoComplete="on">
          <Form.Item
            label="Correo"
            name="email"
            rules={[
              { required: true, message: 'Escribe tu correo' },
              { type: 'email', message: 'Correo no válido' },
            ]}
          >
            <Input prefix={<MailOutlined />} placeholder="usuario@discol.com" autoComplete="username" inputMode="email" />
          </Form.Item>

          <Form.Item label="Contraseña" name="password" rules={[{ required: true, message: 'Escribe tu contraseña' }]}>
            <Input.Password prefix={<LockOutlined />} placeholder="Tu contraseña" autoComplete="current-password" />
          </Form.Item>

          <Button type="primary" htmlType="submit" size="large" block loading={busy}>
            Ingresar
          </Button>
        </Form>

        <div className="login-roles">Aseo · Portería · Supervisor · Administrador</div>
        <p className="login-legal">
          Tratamos tus datos personales conforme a la Ley 1581 de 2012 y a la política de privacidad de DISCOL. Accede solo con las
          credenciales asignadas.
        </p>
      </div>
    </div>
  );
}
