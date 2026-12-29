import { colors } from '@pace-yourself/design-system';

import { CATALOG_MAP_MAX_ZOOM, toScriptJson } from './catalogMap';

/** Credits required by the licences of the tiles, the towns and the positions abroad. */
export const CATALOG_MAP_CREDITS = [
  { label: '© OpenStreetMap', url: 'https://www.openstreetmap.org/copyright' },
  { label: 'geo.api.gouv.fr', url: 'https://geo.api.gouv.fr/' },
  { label: 'GeoNames (CC BY 4.0)', url: 'https://www.geonames.org/' },
] as const;

/** The credit a WebView navigation points at, if any: the only links the map can open. */
export function findCreditUrl(url: string) {
  return CATALOG_MAP_CREDITS.find((credit) => credit.url === url)?.url ?? null;
}

/**
 * Map page of the Courses screen. It only draws: grouping, selection and framing are decided in
 * React Native, which calls `window.paceMap.*` without ever reloading the page.
 */
export function buildCatalogMapHtml({ zoomIn, zoomOut }: { zoomIn: string; zoomOut: string }) {
  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <link
      rel="stylesheet"
      href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
      integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY="
      crossorigin=""
    />
    <style>
      html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: ${colors.brand.surface}; }
      .leaflet-container { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: ${colors.brand.surface}; }
      .leaflet-touch .leaflet-bar a { width: 40px; height: 40px; line-height: 40px; color: ${colors.brand.forest}; }
      .leaflet-top .leaflet-control-zoom { margin-top: 28px; }
      .marker { display: flex; align-items: center; justify-content: center; -webkit-tap-highlight-color: transparent; }
      .marker__dot {
        position: relative; box-sizing: border-box; display: flex; align-items: center; justify-content: center;
        min-width: 20px; height: 20px; border: 2px solid #ffffff; border-radius: 999px;
        background: ${colors.brand.forest}; color: #ffffff; font-size: 13px; font-weight: 700;
        box-shadow: 0 1px 4px rgba(31, 56, 16, .45);
      }
      .marker__dot--count { min-width: 32px; height: 32px; padding: 0 6px; }
      .marker__dot--selected { min-width: 38px; height: 38px; background: ${colors.accent.amber}; color: ${colors.text.primary}; font-size: 15px; }
      .marker__heart { position: absolute; top: -10px; right: -10px; display: flex; align-items: center; justify-content: center; width: 18px; height: 18px; border-radius: 9px; background: #ffffff; box-shadow: 0 1px 3px rgba(31, 56, 16, .45); }
    </style>
  </head>
  <body>
    <div id="map"></div>
    <script>
      const send = (message) => window.ReactNativeWebView.postMessage(JSON.stringify(message));
      const fail = () => send({ type: 'failed' });
    </script>
    <script
      src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
      integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo="
      crossorigin=""
      onerror="fail()"
    ></script>
    <script>
      if (window.L) {
        const credits = ${toScriptJson(CATALOG_MAP_CREDITS)};
        const map = L.map('map', { zoomControl: false, attributionControl: false, zoomSnap: 0.5, maxZoom: ${CATALOG_MAP_MAX_ZOOM}, minZoom: 2 });
        L.control.zoom({ position: 'topleft', zoomInTitle: ${toScriptJson(zoomIn)}, zoomOutTitle: ${toScriptJson(zoomOut)} }).addTo(map);
        L.control.attribution({ position: 'topright', prefix: false }).addTo(map);

        let tilesOk = null;
        const reportTiles = (ok) => {
          // One missing tile among loaded ones is not an outage.
          if (tilesOk === ok || (tilesOk === true && !ok)) return;
          tilesOk = ok;
          send({ type: 'tiles', ok });
        };
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: ${CATALOG_MAP_MAX_ZOOM},
          attribution: credits.map((credit) => '<a href="' + credit.url + '">' + credit.label + '</a>').join(' · '),
        }).on('tileload', () => reportTiles(true)).on('tileerror', () => reportTiles(false)).addTo(map);

        const markers = L.layerGroup().addTo(map);
        const area = L.layerGroup().addTo(map);
        const HEART = '<svg viewBox="0 0 24 24" width="12" height="12"><path d="M12 21s-7-4.5-9.5-9A5 5 0 0 1 12 6a5 5 0 0 1 9.5 6c-2.5 4.5-9.5 9-9.5 9z" fill="${colors.brand.forest}"/></svg>';

        const createIcon = (marker) => {
          const dot = document.createElement('div');
          dot.className = 'marker__dot' + (marker.count > 1 ? ' marker__dot--count' : '') + (marker.selected ? ' marker__dot--selected' : '');
          if (marker.count > 1 || marker.selected) dot.textContent = String(marker.count);
          if (marker.favorite) {
            const heart = document.createElement('div');
            heart.className = 'marker__heart';
            heart.innerHTML = HEART;
            dot.append(heart);
          }
          return L.divIcon({ className: 'marker', html: dot, iconSize: [44, 44] });
        };

        window.paceMap = {
          setMarkers(list) {
            markers.clearLayers();
            list.forEach((marker) => {
              const layer = L.marker([marker.lat, marker.lng], { icon: createIcon(marker), zIndexOffset: marker.selected ? 1000 : 0 });
              layer.on('click', () => send({ type: 'marker', key: marker.key }));
              markers.addLayer(layer);
              layer.getElement().setAttribute('aria-label', marker.label);
            });
          },
          setArea(place) {
            area.clearLayers();
            if (!place) return;
            const center = [place.lat, place.lng];
            area.addLayer(L.circle(center, { radius: place.radiusKm * 1000, color: '${colors.brand.forest}', weight: 2, fillColor: '${colors.brand.forest}', fillOpacity: 0.06, interactive: false }));
          },
          fit(bounds, bottom) {
            map.fitBounds(bounds, { paddingTopLeft: [16, 28], paddingBottomRight: [16, bottom], animate: false });
          },
          reveal(position, bottom) {
            map.panInside(position, { paddingTopLeft: [60, 60], paddingBottomRight: [40, bottom] });
          },
        };

        map.on('click', () => send({ type: 'background' }));
        map.on('zoomend', () => send({ type: 'zoom', zoom: map.getZoom() }));
        map.setView([46.6, 2.4], 5);
        send({ type: 'ready', zoom: map.getZoom() });
      }
    </script>
  </body>
</html>`;
}
