import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register Service Worker for offline PWA shell caching in production builds
if (import.meta.env.PROD) {
  registerSW({
    immediate: true,
    onOfflineReady() {
      // App shell cached for offline use
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
