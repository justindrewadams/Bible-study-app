import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import './styles.css';
import App from './App';
import './lib/mapTiles';

// A small map taken off the page in the middle of a zoom (a lesson step closed or moved) still finishes the zoom a
// moment later, and Leaflet then fails on the missing map. Skip that last step for a map that is gone.
type ZoomEnd = { _onZoomTransitionEnd: (this: L.Map) => void; _mapPane?: HTMLElement };
const proto = L.Map.prototype as unknown as ZoomEnd;
const zoomEnd = proto._onZoomTransitionEnd;
proto._onZoomTransitionEnd = function (this: L.Map) {
  if (!(this as unknown as ZoomEnd)._mapPane) return;
  zoomEnd.call(this);
};

// the audience window for a projector (lib/audience.ts) shows only the lesson being presented
const AudienceScreen = lazy(() => import('./components/AudienceScreen'));
const audience = /^#audience(-view)?$/.test(window.location.hash);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {audience ? (
      <Suspense fallback={null}>
        <AudienceScreen />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);
