import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';

// The photoreal desk is a proof for now: only `?real` shows it.
const Desk = location.search.includes('real') ? lazy(() => import('./desk/real/RealDesk')) : lazy(() => import('./desk/Desk'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={null}><Desk /></Suspense>
  </StrictMode>,
);
