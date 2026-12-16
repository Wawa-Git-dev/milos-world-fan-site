import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Self-hosted fonts: no render-blocking third-party stylesheet, cached with the build's hashed files.
import '@fontsource-variable/bricolage-grotesque/opsz.css';
import '@fontsource-variable/manrope/index.css';
import '@fontsource/gochi-hand/latin-400.css';
import './index.css';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';

// The splash loader plays on every visit, so always start at the top (or at a #section link).
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
