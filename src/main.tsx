import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {SnowfallOverlay} from './components/SnowfallOverlay';
import {initTheme} from './utils/theme';
import './index.css';

initTheme();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SnowfallOverlay />
    <App />
  </StrictMode>,
);
