import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { SessionProvider } from './lib';
import './install';
import { loadFonts } from './fonts';

try { loadFonts(localStorage.getItem('dsa-theme') || 'sakura'); } catch { /* storage unavailable */ }
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SessionProvider><App /></SessionProvider>
  </StrictMode>,
);

// pause every CSS animation while the tab is hidden
document.addEventListener('visibilitychange', () => document.documentElement.classList.toggle('is-hidden', document.hidden));
