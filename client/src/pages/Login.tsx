import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Alert, Button, Card, Form, Input, Typography } from 'antd';
import { LockOutlined, MailOutlined } from '@ant-design/icons';
import { useAuth } from '../auth';
import { ApiError } from '../api';

export function Login() {
  const { usuario, login } = useAuth();
  const loc = useLocation();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (usuario) return <Navigate to={(loc.state as { from?: string })?.from ?? '/'} replace />;

  async function onFinish(values: { email: string; password: string }) {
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
      <Card className="login-card" bordered={false}>
        <div className="login-brand">
          <div className="login-brand-mark">
            <img src="/icon.svg" alt="" width={28} height={28} />
          </div>
          <div>
            <Typography.Title level={4} style={{ margin: 0, color: '#0A4F8F', letterSpacing: 0.5 }}>
              DISCOL
            </Typography.Title>
            <Typography.Text type="secondary">Auditorías y cierre de sede</Typography.Text>
          </div>
        </div>

        <Typography.Title level={2} className="login-hero-title" style={{ marginTop: 0, marginBottom: 6 }}>
          Bienvenido
        </Typography.Title>
        <Typography.Paragraph type="secondary" style={{ marginBottom: 20 }}>
          Ingresa con tu correo corporativo.
        </Typography.Paragraph>

        {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}

        <Form layout="vertical" onFinish={onFinish} requiredMark={false} size="large">
          <Form.Item
            label="Correo"
            name="email"
            rules={[
              { required: true, message: 'Ingresa tu correo' },
              { type: 'email', message: 'Ingresa un correo válido' },
            ]}
          >
            <Input prefix={<MailOutlined />} placeholder="nombre@discol.com" autoComplete="username" />
          </Form.Item>

          <Form.Item label="Contraseña" name="password" rules={[{ required: true, message: 'Ingresa tu contraseña' }]}>
            <Input.Password prefix={<LockOutlined />} placeholder="Tu contraseña" autoComplete="current-password" />
          </Form.Item>

          <Button type="primary" htmlType="submit" block loading={busy} size="large">
            Entrar
          </Button>
        </Form>

        <Typography.Paragraph type="secondary" style={{ marginTop: 20, marginBottom: 0, textAlign: 'center', fontSize: 13 }}>
          Acceso para personal autorizado de DISCOL. La información y evidencias se tratan conforme a la política interna y la Ley 1581 de
          protección de datos.
        </Typography.Paragraph>
      </Card>
    </div>
  );
}
