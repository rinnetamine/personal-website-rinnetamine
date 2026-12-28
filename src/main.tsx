import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Terminal from './terminal/Terminal';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Terminal />
  </StrictMode>,
);
