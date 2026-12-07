import { createRoot } from 'react-dom/client';
import { AppProvider } from './lib/app.tsx';
import { TourProvider, TourOverlay } from './lib/tour.tsx';
import { App } from './App.tsx';
import './styles.css';

/* The tour provider wraps the app rather than living inside it: every screen
   registers its commands on mount, and the overlay has to sit above all of
   them. */
createRoot(document.getElementById('root')!).render(
  <AppProvider>
    <TourProvider>
      <App />
      <TourOverlay />
    </TourProvider>
  </AppProvider>,
);
