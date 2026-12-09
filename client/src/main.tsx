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
          colorPrimary: '#0F6CBD',
          colorInfo: '#0F6CBD',
          colorSuccess: '#1F8F4E',
          colorError: '#D64545',
          colorWarning: '#E09B2D',
          colorTextBase: '#17212B',
          colorBgLayout: '#F2F6FB',
          colorBgContainer: '#FFFFFF',
          colorBorder: '#D8E2EE',
          colorBorderSecondary: '#E7EDF4',
          borderRadius: 12,
          fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
          fontSize: 15,
          controlHeight: 44,
          boxShadowSecondary: '0 10px 30px rgba(15, 23, 42, 0.08)',
        },
        components: {
          Layout: {
            headerBg: '#0F5C94',
            bodyBg: '#F3F6FA',
            siderBg: '#FFFFFF',
          },
          Button: {
            fontWeight: 600,
            borderRadius: 10,
            controlHeight: 42,
          },
          Input: {
            controlHeight: 42,
            borderRadius: 10,
          },
          Select: {
            controlHeight: 42,
            borderRadius: 10,
          },
          Card: {
            borderRadiusLG: 14,
            paddingLG: 20,
          },
          Table: {
            headerBg: '#F7F9FC',
            headerColor: '#344054',
          },
          Tabs: {
            itemSelectedColor: '#1565A0',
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
