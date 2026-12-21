import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@/design/tokens.css';
import { App } from '@/app/App';
import { loadSettings } from '@/lib/settings';
import { loadWorkspace } from '@/app/wsStore';

Promise.all([loadSettings(), loadWorkspace()]).finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
