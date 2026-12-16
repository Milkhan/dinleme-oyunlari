import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from '@/App';
import { initPwa } from '@/state/pwa';
import '@/styles/app.css';

initPwa();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
