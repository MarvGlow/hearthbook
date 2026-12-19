import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './core/theme/fonts';
import './core/theme/global.css';
import './core/i18n';
import { applyTheme, DEFAULT_THEME } from './core/theme/tokens';
import { App } from './App';

applyTheme(DEFAULT_THEME);

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
