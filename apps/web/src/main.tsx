import '@cocotta/tokens/tokens.css';
import './shared/styles/fonts.css';
import './shared/styles/base.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './app/app';
import { createApiClient } from './shared/api/client';

const container = document.getElementById('root');
if (container === null) throw new Error('index.html has no element with the id "root".');

createRoot(container).render(
  <StrictMode>
    <App apiClient={createApiClient(import.meta.env.VITE_API_BASE_URL)} />
  </StrictMode>,
);
