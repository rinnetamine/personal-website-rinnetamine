import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import Desk from './desk/Desk';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Desk />
  </StrictMode>,
);
