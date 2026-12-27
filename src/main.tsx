import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import WizardSite from './wizard/WizardSite';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WizardSite />
  </StrictMode>,
);
