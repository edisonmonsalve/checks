import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App as AntApp, ConfigProvider } from 'antd';
import esES from 'antd/locale/es_ES';
import { AuthProvider } from './auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import App from './App';
import 'antd/dist/reset.css';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ConfigProvider
      locale={esES}
      theme={{
        token: {
          colorPrimary: '#1565A0',
          colorInfo: '#1565A0',
          colorSuccess: '#1B7F3B',
          colorError: '#C0352B',
          colorWarning: '#D48806',
          colorTextBase: '#1F1E1D',
          colorBgLayout: '#F4F4F4',
          colorBorder: '#D9DEE3',
          borderRadius: 10,
          fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
          fontSize: 15,
          controlHeight: 44,
        },
        components: {
          Layout: {
            headerBg: '#1565A0',
            bodyBg: '#F4F4F4',
            siderBg: '#FFFFFF',
          },
          Button: {
            fontWeight: 600,
            borderRadius: 10,
          },
          Card: {
            borderRadiusLG: 12,
          },
          Table: {
            headerBg: '#F8FAFC',
          },
          Typography: {
            fontFamilyCode: "'Inter', system-ui, sans-serif",
          },
        },
      }}
    >
      <AntApp>
        <ErrorBoundary>
          <BrowserRouter>
            <AuthProvider>
              <App />
            </AuthProvider>
          </BrowserRouter>
        </ErrorBoundary>
      </AntApp>
    </ConfigProvider>
  </React.StrictMode>,
);
