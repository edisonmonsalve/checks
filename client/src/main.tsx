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
          colorSuccess: '#1E7B45',
          colorError: '#B83227',
          colorWarning: '#B7791F',
          colorTextBase: '#080E1E',
          colorText: '#080E1E',
          colorTextSecondary: '#5D6B82',
          colorBgLayout: '#F4F4F4',
          colorBgContainer: '#FFFFFF',
          colorBorder: '#B8C2D3',
          colorBorderSecondary: '#D5DCE8',
          borderRadius: 10,
          borderRadiusLG: 14,
          fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
          fontSize: 15,
          controlHeight: 44,
          boxShadowSecondary: '0 12px 32px rgba(8, 14, 30, 0.12)',
        },
        components: {
          Layout: {
            headerBg: '#FFFFFF',
            bodyBg: '#F4F4F4',
            siderBg: '#080E1E',
          },
          Button: {
            fontWeight: 600,
            borderRadius: 10,
            controlHeight: 44,
            primaryShadow: 'none',
            defaultShadow: 'none',
            dangerShadow: 'none',
          },
          Input: {
            controlHeight: 44,
            borderRadius: 10,
            activeShadow: '0 0 0 3px rgba(21, 101, 160, 0.12)',
          },
          Select: {
            controlHeight: 44,
            borderRadius: 10,
          },
          Card: {
            borderRadiusLG: 14,
            paddingLG: 20,
            headerFontSize: 16,
          },
          Table: {
            headerBg: '#F7F9FC',
            headerColor: '#5D6B82',
            rowHoverBg: '#F7FAFD',
            borderColor: '#E6EAF2',
            cellPaddingBlock: 12,
          },
          Modal: {
            borderRadiusLG: 16,
            titleFontSize: 18,
          },
          Tag: {
            borderRadiusSM: 99,
          },
          Tabs: {
            itemSelectedColor: '#1565A0',
            inkBarColor: '#1565A0',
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
