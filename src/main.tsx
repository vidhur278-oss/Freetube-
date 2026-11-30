import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

// Immediate signal to Android native wrapper (FreeTubeAndroid) to dismiss the native splash screen
const dismissSplash = () => {
  try {
    (window as any).Android?.hideSplashScreen?.();
  } catch (err) {
    console.warn('Android bridge not available:', err);
  }
};

if (typeof window !== 'undefined') {
  dismissSplash();
  window.addEventListener('DOMContentLoaded', dismissSplash);
  window.addEventListener('load', dismissSplash);
  setTimeout(dismissSplash, 500);
  setTimeout(dismissSplash, 1500);
}

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  );
}
