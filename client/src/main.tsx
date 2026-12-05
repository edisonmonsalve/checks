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
          colorBgLayout: '#F3F6FA',
          colorBgContainer: '#FFFFFF',
          colorBorder: '#D7DFE8',
          colorBorderSecondary: '#E6EBF1',
          borderRadius: 10,
          fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
          fontSize: 15,
          controlHeight: 42,
          boxShadowSecondary: '0 6px 18px rgba(15, 23, 42, 0.06)',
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
