import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {SnowfallOverlay} from './components/SnowfallOverlay';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SnowfallOverlay />
    <App />
  </StrictMode>,
);
