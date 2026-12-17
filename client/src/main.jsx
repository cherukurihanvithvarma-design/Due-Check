import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, HashRouter } from 'react-router-dom';
import App from './App.jsx';
import './styles.css';

if (import.meta.env.VITE_DEMO) {
  const [{ startClock }, { default: snapshot }] = await Promise.all([
    import('./demo/clock.js'),
    import('./demo/snapshot.json'),
  ]);
  startClock(snapshot.takenAt);
}

// GitHub Pages cannot open a deep link such as /mails/1 on reload, so the demo keeps the page after a #.
const Router = import.meta.env.VITE_DEMO ? HashRouter : BrowserRouter;

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Router>
      <App />
    </Router>
  </StrictMode>,
);
