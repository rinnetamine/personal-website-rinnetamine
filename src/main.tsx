import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';

const Desk = lazy(() => import('./desk/real/RealDesk'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={null}><Desk /></Suspense>
  </StrictMode>,
);
