import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { Intro, type Destination } from './intro/Intro';
import { AsciiReveal } from './intro/AsciiReveal';
import './styles.css';

// No hash shows the intro; #about / #projects open the site on that tab.
const readHash = (): Destination | null => {
  const h = window.location.hash.slice(1);
  return h === 'about' || h === 'projects' ? h : null;
};

function Root() {
  const [dest, setDest] = useState(readHash);
  const [reveal, setReveal] = useState(false);
  useEffect(() => {
    const on = () => setDest(readHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  if (!dest) {
    return (
      <Intro
        onEnter={(to) => {
          setReveal(true);
          window.location.hash = to;
        }}
      />
    );
  }
  return (
    <>
      <App initialTab={dest} />
      {reveal && <AsciiReveal onDone={() => setReveal(false)} />}
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
